import asyncio
from typing import Any


async def search_related(query: str, max_results: int = 5) -> list[dict[str, Any]]:
    """Fetch related articles via DuckDuckGo (no API key needed)."""
    try:
        from duckduckgo_search import DDGS

        def _sync_search():
            results = []
            with DDGS() as ddgs:
                for r in ddgs.text(query, max_results=max_results):
                    results.append({
                        "title": r.get("title", ""),
                        "url": r.get("href", ""),
                        "snippet": r.get("body", ""),
                        "source": "DuckDuckGo",
                    })
            return results

        return await asyncio.get_event_loop().run_in_executor(None, _sync_search)
    except Exception:
        return []


def build_search_query(text: str, tags: list[str]) -> str:
    """Derive a compact search query from bookmark text and tags."""
    if tags:
        core_tags = " ".join(tags[:3])
        first_sentence = text.split(".")[0][:80]
        return f"{first_sentence} {core_tags}"
    return text[:120]
