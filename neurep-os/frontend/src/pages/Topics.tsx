import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FolderOpen, ChevronRight } from "lucide-react";
import { api, Topic } from "../api/client";
import BookmarkCard from "../components/BookmarkCard";

function TopicPanel({ topic }: { topic: Topic }) {
  const [open, setOpen] = useState(false);
  const { data: bookmarks } = useQuery({
    queryKey: ["topic-bookmarks", topic.id],
    queryFn: () => api.topicBookmarks(topic.id),
    enabled: open,
  });

  return (
    <div className="card overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-3 text-left"
      >
        <div
          className="w-3 h-3 rounded-full shrink-0"
          style={{ backgroundColor: topic.color || "#6366f1" }}
        />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-text-primary">{topic.name}</p>
          {topic.description && (
            <p className="text-xs text-muted mt-0.5 truncate">{topic.description}</p>
          )}
        </div>
        <span className="text-xs text-muted shrink-0">{topic.bookmark_count} items</span>
        <ChevronRight
          size={14}
          className={`text-muted shrink-0 transition-transform ${open ? "rotate-90" : ""}`}
        />
      </button>

      {open && (
        <div className="mt-4 pt-4 border-t border-surface-2 space-y-3">
          {bookmarks ? (
            bookmarks.map((bm) => <BookmarkCard key={bm.id} bookmark={bm} compact />)
          ) : (
            <div className="h-20 animate-pulse bg-surface-2 rounded-lg" />
          )}
        </div>
      )}
    </div>
  );
}

export default function Topics() {
  const { data: topics, isLoading } = useQuery({
    queryKey: ["topics"],
    queryFn: api.topics,
    refetchInterval: 15000,
  });

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-text-primary">Topics</h1>
        <p className="text-sm text-muted mt-1">
          AI-generated clusters from your knowledge base
          {topics && ` · ${topics.length} topics`}
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="card h-14 animate-pulse" />
          ))}
        </div>
      ) : topics && topics.length > 0 ? (
        <div className="space-y-2">
          {topics.map((t) => (
            <TopicPanel key={t.id} topic={t} />
          ))}
        </div>
      ) : (
        <div className="text-center py-20 text-muted">
          <FolderOpen size={40} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">
            No topics yet. Import bookmarks, wait for AI processing, then run clustering.
          </p>
        </div>
      )}
    </div>
  );
}
