const BASE = "/api";

async function req<T>(path: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...opts?.headers },
    ...opts,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Request failed");
  }
  return res.json();
}

export interface Bookmark {
  id: string;
  tweet_id: string | null;
  text: string;
  author: string | null;
  author_handle: string | null;
  url: string | null;
  created_at: string | null;
  bookmarked_at: string | null;
  summary: string | null;
  tags: string[];
  category: string | null;
  cluster_id: string | null;
  is_processed: boolean;
  enriched_articles: { title: string; url: string; snippet: string; source: string }[] | null;
  next_review: string | null;
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  last_reviewed: string | null;
}

export interface Topic {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
  bookmark_count: number;
}

export interface Digest {
  id: string;
  date: string;
  content: string;
  bookmark_ids: string[];
  created_at: string;
}

export interface Stats {
  total_bookmarks: number;
  processed: number;
  topics: number;
  due_for_review: number;
  digests: number;
}

export const api = {
  stats: () => req<Stats>("/stats"),

  upload: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return req<{ added: number; skipped: number; processing: number }>("/upload", {
      method: "POST",
      body: fd,
      headers: {},
    });
  },

  bookmarks: (params?: {
    q?: string;
    tag?: string;
    cluster_id?: string;
    category?: string;
    limit?: number;
    offset?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set("q", params.q);
    if (params?.tag) qs.set("tag", params.tag);
    if (params?.cluster_id) qs.set("cluster_id", params.cluster_id);
    if (params?.category) qs.set("category", params.category);
    if (params?.limit) qs.set("limit", String(params.limit));
    if (params?.offset) qs.set("offset", String(params.offset));
    return req<Bookmark[]>(`/bookmarks${qs.size ? `?${qs}` : ""}`);
  },

  deleteBookmark: (id: string) =>
    req<{ deleted: boolean }>(`/bookmarks/${id}`, { method: "DELETE" }),

  enrichBookmark: (id: string) =>
    req<{ status: string }>(`/bookmarks/${id}/enrich`, { method: "POST" }),

  cluster: () => req<{ status: string; bookmarks: number }>("/cluster", { method: "POST" }),

  topics: () => req<Topic[]>("/topics"),

  topicBookmarks: (id: string) => req<Bookmark[]>(`/topics/${id}/bookmarks`),

  todayDigest: () => req<Digest | null>("/digest/today"),

  generateDigest: () => req<Digest>("/digest/generate", { method: "POST" }),

  digests: () => req<Digest[]>("/digests"),

  nextReview: () => req<Bookmark | null>("/review/next"),

  submitReview: (id: string, quality: number) =>
    req<Bookmark>(`/review/${id}`, {
      method: "POST",
      body: JSON.stringify({ quality }),
    }),
};
