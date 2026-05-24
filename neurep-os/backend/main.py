import os
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, date
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session

load_dotenv()

from database import Base, engine, get_db, get_settings
from models import Bookmark, Topic, Digest
from services.ingestion import parse_export
from services.ai_service import tag_bookmark, cluster_bookmarks, name_cluster, generate_digest
from services.enrichment import search_related, build_search_query
from services.spaced_rep import sm2_update


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="Neurep OS API", lifespan=lifespan)

settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins.split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Pydantic schemas ──────────────────────────────────────────────────────────

class BookmarkOut(BaseModel):
    id: str
    tweet_id: str | None
    text: str
    author: str | None
    author_handle: str | None
    url: str | None
    created_at: datetime | None
    bookmarked_at: datetime | None
    summary: str | None
    tags: list[str]
    category: str | None
    cluster_id: str | None
    is_processed: bool
    enriched_articles: list[dict] | None
    next_review: datetime | None
    ease_factor: float
    interval_days: int
    repetitions: int
    last_reviewed: datetime | None

    class Config:
        from_attributes = True


class TopicOut(BaseModel):
    id: str
    name: str
    description: str | None
    color: str | None
    bookmark_count: int

    class Config:
        from_attributes = True


class DigestOut(BaseModel):
    id: str
    date: str
    content: str
    bookmark_ids: list[str]
    created_at: datetime

    class Config:
        from_attributes = True


class ReviewSubmit(BaseModel):
    quality: int  # 0–5


class StatsOut(BaseModel):
    total_bookmarks: int
    processed: int
    topics: int
    due_for_review: int
    digests: int


# ── Background tasks ──────────────────────────────────────────────────────────

def _process_bookmark(bookmark_id: str):
    db = next(get_db())
    try:
        bm = db.query(Bookmark).filter(Bookmark.id == bookmark_id).first()
        if not bm or bm.is_processed:
            return

        result = tag_bookmark(bm.text)
        bm.summary = result.get("summary")
        bm.tags = result.get("tags", [])
        bm.category = result.get("category")
        bm.is_processed = True
        db.commit()
    finally:
        db.close()


def _enrich_bookmark(bookmark_id: str):
    db = next(get_db())
    try:
        import asyncio
        bm = db.query(Bookmark).filter(Bookmark.id == bookmark_id).first()
        if not bm:
            return

        query = build_search_query(bm.text, bm.tags or [])
        articles = asyncio.run(search_related(query))
        bm.enriched_articles = articles
        bm.enriched_at = datetime.utcnow()
        db.commit()
    finally:
        db.close()


def _recluster_all(db: Session):
    bookmarks = db.query(Bookmark).filter(Bookmark.is_processed == True).all()
    if len(bookmarks) < 2:
        return

    ids = [b.id for b in bookmarks]
    texts = [f"{b.summary or ''} {' '.join(b.tags or [])} {b.text[:300]}" for b in bookmarks]
    label_map = cluster_bookmarks(ids, texts)

    # Group by cluster label
    clusters: dict[int, list] = {}
    for bm in bookmarks:
        lbl = label_map.get(bm.id, 0)
        clusters.setdefault(lbl, []).append(bm)

    # Delete old topics and rebuild
    db.query(Topic).delete()

    for lbl, members in clusters.items():
        sample_texts = [m.text for m in members[:6]]
        info = name_cluster(sample_texts)

        topic = Topic(
            id=str(uuid.uuid4()),
            name=info.get("name", f"Cluster {lbl}"),
            description=info.get("description"),
            color=info.get("color", "#6366f1"),
            bookmark_count=len(members),
        )
        db.add(topic)
        db.flush()

        for bm in members:
            bm.cluster_id = topic.id

    db.commit()


# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/api/stats", response_model=StatsOut)
def get_stats(db: Session = Depends(get_db)):
    total = db.query(Bookmark).count()
    processed = db.query(Bookmark).filter(Bookmark.is_processed == True).count()
    topics = db.query(Topic).count()
    due = db.query(Bookmark).filter(Bookmark.next_review <= datetime.utcnow()).count()
    digests = db.query(Digest).count()
    return StatsOut(
        total_bookmarks=total,
        processed=processed,
        topics=topics,
        due_for_review=due,
        digests=digests,
    )


@app.post("/api/upload")
async def upload_bookmarks(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    content = await file.read()
    raw_items = parse_export(content, file.filename or "upload.json")

    added = 0
    skipped = 0
    new_ids = []

    for item in raw_items:
        tweet_id = item.get("tweet_id")
        text = (item.get("text") or "").strip()
        if not text:
            continue

        # Deduplicate by tweet_id or text prefix
        existing = None
        if tweet_id:
            existing = db.query(Bookmark).filter(Bookmark.tweet_id == tweet_id).first()
        if existing:
            skipped += 1
            continue

        bm = Bookmark(
            id=str(uuid.uuid4()),
            tweet_id=tweet_id or None,
            text=text,
            author=item.get("author") or "",
            author_handle=item.get("author_handle") or "",
            url=item.get("url") or "",
            created_at=item.get("created_at"),
        )
        db.add(bm)
        db.flush()
        new_ids.append(bm.id)
        added += 1

    db.commit()

    for bid in new_ids:
        background_tasks.add_task(_process_bookmark, bid)

    return {"added": added, "skipped": skipped, "processing": len(new_ids)}


@app.get("/api/bookmarks", response_model=list[BookmarkOut])
def list_bookmarks(
    q: str | None = None,
    tag: str | None = None,
    cluster_id: str | None = None,
    category: str | None = None,
    limit: int = 50,
    offset: int = 0,
    db: Session = Depends(get_db),
):
    query = db.query(Bookmark)
    if q:
        query = query.filter(Bookmark.text.contains(q) | Bookmark.summary.contains(q))
    if tag:
        query = query.filter(Bookmark.tags.contains(f'"{tag}"'))
    if cluster_id:
        query = query.filter(Bookmark.cluster_id == cluster_id)
    if category:
        query = query.filter(Bookmark.category == category)
    return query.order_by(Bookmark.bookmarked_at.desc()).offset(offset).limit(limit).all()


@app.get("/api/bookmarks/{bookmark_id}", response_model=BookmarkOut)
def get_bookmark(bookmark_id: str, db: Session = Depends(get_db)):
    bm = db.query(Bookmark).filter(Bookmark.id == bookmark_id).first()
    if not bm:
        raise HTTPException(status_code=404, detail="Bookmark not found")
    return bm


@app.delete("/api/bookmarks/{bookmark_id}")
def delete_bookmark(bookmark_id: str, db: Session = Depends(get_db)):
    bm = db.query(Bookmark).filter(Bookmark.id == bookmark_id).first()
    if not bm:
        raise HTTPException(status_code=404, detail="Bookmark not found")
    db.delete(bm)
    db.commit()
    return {"deleted": True}


@app.post("/api/bookmarks/{bookmark_id}/enrich")
def enrich_bookmark(
    bookmark_id: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    bm = db.query(Bookmark).filter(Bookmark.id == bookmark_id).first()
    if not bm:
        raise HTTPException(status_code=404, detail="Bookmark not found")
    background_tasks.add_task(_enrich_bookmark, bookmark_id)
    return {"status": "enriching"}


@app.post("/api/cluster")
def trigger_clustering(background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    processed_count = db.query(Bookmark).filter(Bookmark.is_processed == True).count()
    if processed_count < 2:
        raise HTTPException(status_code=400, detail="Need at least 2 processed bookmarks to cluster")
    background_tasks.add_task(_recluster_all, db)
    return {"status": "clustering", "bookmarks": processed_count}


@app.get("/api/topics", response_model=list[TopicOut])
def list_topics(db: Session = Depends(get_db)):
    return db.query(Topic).order_by(Topic.bookmark_count.desc()).all()


@app.get("/api/topics/{topic_id}/bookmarks", response_model=list[BookmarkOut])
def topic_bookmarks(topic_id: str, limit: int = 50, db: Session = Depends(get_db)):
    return (
        db.query(Bookmark)
        .filter(Bookmark.cluster_id == topic_id)
        .order_by(Bookmark.bookmarked_at.desc())
        .limit(limit)
        .all()
    )


# ── Digest ────────────────────────────────────────────────────────────────────

@app.get("/api/digest/today", response_model=DigestOut | None)
def get_today_digest(db: Session = Depends(get_db)):
    today = date.today().isoformat()
    return db.query(Digest).filter(Digest.date == today).first()


@app.post("/api/digest/generate", response_model=DigestOut)
def create_digest(db: Session = Depends(get_db)):
    today = date.today().isoformat()

    existing = db.query(Digest).filter(Digest.date == today).first()
    if existing:
        db.delete(existing)
        db.commit()

    bookmarks = (
        db.query(Bookmark)
        .filter(Bookmark.is_processed == True)
        .order_by(Bookmark.bookmarked_at.desc())
        .limit(30)
        .all()
    )

    if not bookmarks:
        raise HTTPException(status_code=400, detail="No processed bookmarks to digest")

    bm_dicts = [
        {
            "author_handle": b.author_handle,
            "summary": b.summary,
            "text": b.text,
            "tags": b.tags or [],
        }
        for b in bookmarks
    ]

    content = generate_digest(bm_dicts, today)
    bm_ids = [b.id for b in bookmarks]

    digest = Digest(id=str(uuid.uuid4()), date=today, content=content, bookmark_ids=bm_ids)
    db.add(digest)
    db.commit()
    db.refresh(digest)
    return digest


@app.get("/api/digests", response_model=list[DigestOut])
def list_digests(db: Session = Depends(get_db)):
    return db.query(Digest).order_by(Digest.created_at.desc()).limit(30).all()


# ── Spaced repetition ─────────────────────────────────────────────────────────

@app.get("/api/review/next", response_model=BookmarkOut | None)
def next_review_item(db: Session = Depends(get_db)):
    return (
        db.query(Bookmark)
        .filter(Bookmark.next_review <= datetime.utcnow(), Bookmark.is_processed == True)
        .order_by(Bookmark.next_review.asc())
        .first()
    )


@app.post("/api/review/{bookmark_id}", response_model=BookmarkOut)
def submit_review(
    bookmark_id: str,
    body: ReviewSubmit,
    db: Session = Depends(get_db),
):
    bm = db.query(Bookmark).filter(Bookmark.id == bookmark_id).first()
    if not bm:
        raise HTTPException(status_code=404, detail="Bookmark not found")

    quality = max(0, min(5, body.quality))
    ef, interval, reps, next_rev = sm2_update(
        bm.ease_factor, bm.interval_days, bm.repetitions, quality
    )
    bm.ease_factor = ef
    bm.interval_days = interval
    bm.repetitions = reps
    bm.next_review = next_rev
    bm.last_reviewed = datetime.utcnow()
    db.commit()
    db.refresh(bm)
    return bm
