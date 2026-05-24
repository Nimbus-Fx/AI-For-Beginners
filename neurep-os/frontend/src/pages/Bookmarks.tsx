import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Search, Filter, BookMarked } from "lucide-react";
import { api } from "../api/client";
import BookmarkCard from "../components/BookmarkCard";

const CATEGORIES = [
  "all", "ai_ml", "technology", "business", "science",
  "finance", "design", "productivity", "culture", "other",
];

export default function Bookmarks() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [debouncedQ, setDebouncedQ] = useState("");

  const { data: bookmarks, isLoading } = useQuery({
    queryKey: ["bookmarks", debouncedQ, category],
    queryFn: () =>
      api.bookmarks({
        q: debouncedQ || undefined,
        category: category === "all" ? undefined : category,
        limit: 60,
      }),
    refetchInterval: 12000,
  });

  const deleteMutation = useMutation({
    mutationFn: api.deleteBookmark,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["bookmarks"] }),
  });

  const enrichMutation = useMutation({
    mutationFn: api.enrichBookmark,
    onSuccess: () => setTimeout(() => qc.invalidateQueries({ queryKey: ["bookmarks"] }), 5000),
  });

  const handleSearch = (val: string) => {
    setQ(val);
    clearTimeout((handleSearch as any)._t);
    (handleSearch as any)._t = setTimeout(() => setDebouncedQ(val), 400);
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-text-primary">Bookmarks</h1>
        <p className="text-sm text-muted mt-1">
          {bookmarks?.length ?? 0} items
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            className="input w-full pl-8"
            placeholder="Search bookmarks…"
            value={q}
            onChange={(e) => handleSearch(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Filter size={14} className="text-muted" />
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={
                category === cat
                  ? "badge bg-accent/20 text-accent border border-accent/30"
                  : "badge bg-surface-2 text-muted hover:text-text-primary transition-colors"
              }
            >
              {cat.replace("_", "/")}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {isLoading ? (
        <div className="grid md:grid-cols-2 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card h-32 animate-pulse bg-surface-1" />
          ))}
        </div>
      ) : bookmarks && bookmarks.length > 0 ? (
        <div className="grid md:grid-cols-2 gap-3">
          {bookmarks.map((bm) => (
            <BookmarkCard
              key={bm.id}
              bookmark={bm}
              onDelete={(id) => deleteMutation.mutate(id)}
              onEnrich={(id) => enrichMutation.mutate(id)}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-20 text-muted">
          <BookMarked size={40} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">
            {q || category !== "all" ? "No bookmarks match your filter." : "No bookmarks yet."}
          </p>
        </div>
      )}
    </div>
  );
}
