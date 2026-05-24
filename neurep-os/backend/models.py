import uuid
from datetime import datetime
from sqlalchemy import Column, String, Text, DateTime, Float, Integer, Boolean, JSON
from database import Base


def _uuid():
    return str(uuid.uuid4())


class Bookmark(Base):
    __tablename__ = "bookmarks"

    id = Column(String, primary_key=True, default=_uuid)
    tweet_id = Column(String, unique=True, nullable=True, index=True)
    text = Column(Text, nullable=False)
    author = Column(String, nullable=True)
    author_handle = Column(String, nullable=True)
    url = Column(String, nullable=True)
    created_at = Column(DateTime, nullable=True)
    bookmarked_at = Column(DateTime, default=datetime.utcnow)

    # AI fields
    summary = Column(Text, nullable=True)
    tags = Column(JSON, default=list)
    category = Column(String, nullable=True)
    cluster_id = Column(String, nullable=True, index=True)
    embedding = Column(JSON, nullable=True)
    is_processed = Column(Boolean, default=False)

    # Enrichment
    enriched_articles = Column(JSON, nullable=True)
    enriched_at = Column(DateTime, nullable=True)

    # SM-2 spaced repetition
    next_review = Column(DateTime, default=datetime.utcnow)
    ease_factor = Column(Float, default=2.5)
    interval_days = Column(Integer, default=1)
    repetitions = Column(Integer, default=0)
    last_reviewed = Column(DateTime, nullable=True)


class Topic(Base):
    __tablename__ = "topics"

    id = Column(String, primary_key=True, default=_uuid)
    name = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    color = Column(String, nullable=True)
    bookmark_count = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow)


class Digest(Base):
    __tablename__ = "digests"

    id = Column(String, primary_key=True, default=_uuid)
    date = Column(String, nullable=False, unique=True, index=True)
    content = Column(Text, nullable=False)
    bookmark_ids = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.utcnow)
