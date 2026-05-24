import json
import os
from typing import Any
import anthropic

_client: anthropic.Anthropic | None = None


def _get_client() -> anthropic.Anthropic:
    global _client
    if _client is None:
        _client = anthropic.Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY", ""))
    return _client


def tag_bookmark(text: str) -> dict[str, Any]:
    """Return summary, tags list, and category for a piece of text."""
    client = _get_client()
    truncated = text[:1500]

    response = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=400,
        system="You are a knowledge curator. Return only valid JSON, no markdown fences.",
        messages=[{
            "role": "user",
            "content": (
                f"Analyze this saved post and return JSON with:\n"
                f'- "summary": 1-2 sentence distillation of the core idea\n'
                f'- "tags": 3-5 lowercase topic tags (e.g. ["ai", "llm", "product"])\n'
                f'- "category": one of [ai_ml, technology, business, science, finance, design, productivity, culture, other]\n\n'
                f"Post:\n{truncated}"
            ),
        }],
    )

    try:
        return json.loads(response.content[0].text)
    except (json.JSONDecodeError, IndexError, KeyError):
        return {"summary": truncated[:200], "tags": [], "category": "other"}


def get_tfidf_embedding(text: str, vocab_size: int = 256) -> list[float]:
    """Lightweight bag-of-words embedding (no external model download needed)."""
    import hashlib
    import math

    words = text.lower().split()
    tf: dict[int, float] = {}
    for word in words:
        idx = int(hashlib.md5(word.encode()).hexdigest(), 16) % vocab_size
        tf[idx] = tf.get(idx, 0) + 1

    mag = math.sqrt(sum(v * v for v in tf.values())) or 1.0
    vec = [0.0] * vocab_size
    for idx, count in tf.items():
        vec[idx] = count / mag
    return vec


def cluster_bookmarks(
    bookmark_ids: list[str],
    texts: list[str],
    n_clusters: int | None = None,
) -> dict[str, int]:
    """Return {bookmark_id: cluster_label} mapping."""
    if len(texts) < 2:
        return {bid: 0 for bid in bookmark_ids}

    from sklearn.cluster import KMeans
    import numpy as np

    n = n_clusters or max(2, min(12, len(texts) // 4))
    n = min(n, len(texts))

    X = np.array([get_tfidf_embedding(t) for t in texts])
    km = KMeans(n_clusters=n, random_state=42, n_init=10)
    labels = km.fit_predict(X)
    return {bid: int(lbl) for bid, lbl in zip(bookmark_ids, labels)}


def name_cluster(texts: list[str]) -> dict[str, str]:
    """Ask Claude to name a cluster given sample texts."""
    client = _get_client()
    sample = "\n---\n".join(t[:300] for t in texts[:6])

    response = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=150,
        system="Return only valid JSON, no markdown fences.",
        messages=[{
            "role": "user",
            "content": (
                "These posts share a common theme. Name the cluster.\n"
                'Return JSON: {"name": "2-4 word title", "description": "one sentence", "color": "#hexcode"}\n\n'
                f"Posts:\n{sample}"
            ),
        }],
    )

    try:
        result = json.loads(response.content[0].text)
        if "color" not in result:
            result["color"] = "#6366f1"
        return result
    except (json.JSONDecodeError, IndexError, KeyError):
        return {"name": "Miscellaneous", "description": "Mixed topics", "color": "#6366f1"}


def generate_digest(bookmarks: list[dict], date: str) -> str:
    """Generate a markdown daily digest from a list of bookmark dicts."""
    client = _get_client()

    lines = []
    for b in bookmarks[:25]:
        handle = b.get("author_handle") or "unknown"
        summary = b.get("summary") or b.get("text", "")[:200]
        tags = ", ".join(b.get("tags") or [])
        lines.append(f"- @{handle}: {summary}" + (f" [{tags}]" if tags else ""))

    content = "\n".join(lines)

    response = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=1200,
        messages=[{
            "role": "user",
            "content": (
                f"Create a personal knowledge digest for {date} from my saved posts below.\n\n"
                "Format in markdown with these sections:\n"
                "## Key Themes\n(2-3 recurring ideas)\n\n"
                "## Top Insights\n(4-6 bullet points, each one actionable or memorable)\n\n"
                "## Rabbit Holes Worth Exploring\n(2-3 topics to dive deeper into)\n\n"
                "## Quote of the Day\n(pick the single most insightful line)\n\n"
                f"Saved posts:\n{content}"
            ),
        }],
    )
    return response.content[0].text
