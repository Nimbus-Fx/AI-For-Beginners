import { ExternalLink, Trash2, Sparkles, Clock } from "lucide-react";
import { Bookmark } from "../api/client";
import clsx from "clsx";

const CATEGORY_COLORS: Record<string, string> = {
  ai_ml: "#7c6af7",
  technology: "#3b82f6",
  business: "#f59e0b",
  science: "#10b981",
  finance: "#f97316",
  design: "#ec4899",
  productivity: "#06b6d4",
  culture: "#8b5cf6",
  other: "#6b7280",
};

interface Props {
  bookmark: Bookmark;
  onDelete?: (id: string) => void;
  onEnrich?: (id: string) => void;
  compact?: boolean;
}

export default function BookmarkCard({ bookmark, onDelete, onEnrich, compact }: Props) {
  const categoryColor = CATEGORY_COLORS[bookmark.category || "other"] || "#6b7280";
  const dueForReview =
    bookmark.next_review && new Date(bookmark.next_review) <= new Date();

  return (
    <div
      className={clsx(
        "card group relative hover:border-surface-3 transition-colors",
        compact ? "p-3" : "p-4"
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          {bookmark.author_handle && (
            <span className="text-xs font-mono text-accent shrink-0">
              @{bookmark.author_handle}
            </span>
          )}
          {bookmark.category && (
            <span
              className="badge text-white shrink-0"
              style={{ backgroundColor: categoryColor + "33", color: categoryColor }}
            >
              {bookmark.category.replace("_", " ")}
            </span>
          )}
          {dueForReview && (
            <span className="badge bg-amber-500/20 text-amber-400 shrink-0">
              <Clock size={10} className="mr-1" />
              due
            </span>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
          {onEnrich && !bookmark.enriched_articles && (
            <button
              onClick={() => onEnrich(bookmark.id)}
              className="p-1.5 rounded-md hover:bg-surface-2 text-muted hover:text-accent transition-colors"
              title="Enrich with related content"
            >
              <Sparkles size={14} />
            </button>
          )}
          {bookmark.url && (
            <a
              href={bookmark.url}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 rounded-md hover:bg-surface-2 text-muted hover:text-text-primary transition-colors"
            >
              <ExternalLink size={14} />
            </a>
          )}
          {onDelete && (
            <button
              onClick={() => onDelete(bookmark.id)}
              className="p-1.5 rounded-md hover:bg-red-500/10 text-muted hover:text-red-400 transition-colors"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Summary or text */}
      <p className={clsx("text-text-secondary leading-relaxed", compact ? "text-xs" : "text-sm")}>
        {bookmark.summary || bookmark.text.slice(0, 240)}
      </p>

      {/* Tags */}
      {bookmark.tags && bookmark.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2.5">
          {bookmark.tags.map((tag) => (
            <span key={tag} className="badge bg-surface-2 text-muted">
              #{tag}
            </span>
          ))}
        </div>
      )}

      {/* Processing indicator */}
      {!bookmark.is_processed && (
        <div className="mt-2 flex items-center gap-1.5 text-xs text-muted">
          <div className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
          Processing…
        </div>
      )}

      {/* Enriched articles */}
      {bookmark.enriched_articles && bookmark.enriched_articles.length > 0 && !compact && (
        <div className="mt-3 pt-3 border-t border-surface-2">
          <p className="text-xs text-muted mb-2">Related reading</p>
          <div className="space-y-1">
            {bookmark.enriched_articles.slice(0, 3).map((art, i) => (
              <a
                key={i}
                href={art.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-1.5 text-xs text-text-secondary hover:text-accent transition-colors group/link"
              >
                <ExternalLink
                  size={10}
                  className="mt-0.5 shrink-0 text-muted group-hover/link:text-accent"
                />
                <span className="line-clamp-1">{art.title}</span>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
