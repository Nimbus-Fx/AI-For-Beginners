import json
import csv
import io
import re
from datetime import datetime
from typing import Any


def parse_export(content: bytes, filename: str) -> list[dict[str, Any]]:
    text = content.decode("utf-8", errors="replace")
    fname = filename.lower()

    if fname.endswith(".js") or "window.ytd" in text[:100]:
        return _parse_js_export(text)
    if fname.endswith(".json"):
        return _parse_json_export(text)
    if fname.endswith(".csv"):
        return _parse_csv_export(text)

    # Auto-detect
    try:
        return _parse_json_export(text)
    except Exception:
        try:
            return _parse_csv_export(text)
        except Exception:
            return _parse_js_export(text)


def _parse_js_export(text: str) -> list[dict]:
    match = re.search(r"=\s*(\[.*\])", text, re.DOTALL)
    if not match:
        return []
    data = json.loads(match.group(1))
    return _normalize_tweet_array(data)


def _parse_json_export(text: str) -> list[dict]:
    data = json.loads(text)
    if isinstance(data, list):
        return _normalize_tweet_array(data)
    if isinstance(data, dict):
        for key in ("bookmarks", "tweets", "data"):
            if key in data and isinstance(data[key], list):
                return _normalize_tweet_array(data[key])
    return []


def _parse_csv_export(text: str) -> list[dict]:
    reader = csv.DictReader(io.StringIO(text))
    results = []
    for row in reader:
        results.append({
            "tweet_id": row.get("id") or row.get("tweet_id") or "",
            "text": row.get("text") or row.get("full_text") or "",
            "author": row.get("author") or row.get("name") or "",
            "author_handle": row.get("handle") or row.get("screen_name") or "",
            "url": row.get("url") or "",
            "created_at": _parse_date(row.get("created_at") or ""),
        })
    return [r for r in results if r["text"]]


def _normalize_tweet_array(data: list) -> list[dict]:
    results = []
    for item in data:
        tweet = item.get("tweet", item) if isinstance(item, dict) else {}
        if not isinstance(tweet, dict):
            continue

        text = tweet.get("full_text") or tweet.get("text") or ""
        if not text:
            continue

        tweet_id = str(tweet.get("id_str") or tweet.get("id") or "")
        user = tweet.get("user") or {}

        results.append({
            "tweet_id": tweet_id or None,
            "text": text,
            "author": user.get("name") or tweet.get("author_name") or "",
            "author_handle": user.get("screen_name") or tweet.get("author_handle") or "",
            "url": f"https://x.com/i/web/status/{tweet_id}" if tweet_id else "",
            "created_at": _parse_date(tweet.get("created_at") or ""),
        })
    return results


def _parse_date(raw: str) -> datetime | None:
    if not raw:
        return None
    formats = [
        "%a %b %d %H:%M:%S +0000 %Y",
        "%Y-%m-%dT%H:%M:%S%z",
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%d",
    ]
    for fmt in formats:
        try:
            return datetime.strptime(raw.strip(), fmt).replace(tzinfo=None)
        except ValueError:
            continue
    return None
