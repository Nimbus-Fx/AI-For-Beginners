import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { BrainCircuit, CheckCheck, ExternalLink } from "lucide-react";
import { api, Bookmark } from "../api/client";

const QUALITY_OPTIONS = [
  { q: 0, label: "Blackout", color: "bg-red-500/20 text-red-400 border-red-500/30", desc: "Complete blank" },
  { q: 2, label: "Hard", color: "bg-orange-500/20 text-orange-400 border-orange-500/30", desc: "Struggled to recall" },
  { q: 3, label: "Good", color: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30", desc: "Recalled with effort" },
  { q: 4, label: "Easy", color: "bg-green-500/20 text-green-400 border-green-500/30", desc: "Recalled quickly" },
  { q: 5, label: "Perfect", color: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30", desc: "Instant recall" },
];

function ReviewCard({ bookmark, onRate }: { bookmark: Bookmark; onRate: (q: number) => void }) {
  const [revealed, setRevealed] = useState(false);

  const nextReviewDate = bookmark.next_review
    ? new Date(bookmark.next_review).toLocaleDateString()
    : "—";

  return (
    <div className="max-w-xl mx-auto">
      <div className="card mb-4">
        {/* Tweet context */}
        <div className="flex items-center gap-2 mb-3">
          {bookmark.author_handle && (
            <span className="text-xs font-mono text-accent">@{bookmark.author_handle}</span>
          )}
          {bookmark.url && (
            <a
              href={bookmark.url}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto text-muted hover:text-text-primary"
            >
              <ExternalLink size={13} />
            </a>
          )}
        </div>

        {/* Original text */}
        <p className="text-sm text-text-secondary leading-relaxed">{bookmark.text}</p>

        {/* Tags */}
        {bookmark.tags && bookmark.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {bookmark.tags.map((t) => (
              <span key={t} className="badge bg-surface-2 text-muted">
                #{t}
              </span>
            ))}
          </div>
        )}

        {/* Reveal button */}
        {!revealed ? (
          <button
            onClick={() => setRevealed(true)}
            className="btn-primary w-full mt-4"
          >
            Show Summary
          </button>
        ) : (
          <div className="mt-4 pt-4 border-t border-surface-2">
            <p className="text-xs text-muted mb-1">AI Summary</p>
            <p className="text-sm text-text-primary leading-relaxed">
              {bookmark.summary || "No summary available."}
            </p>
          </div>
        )}
      </div>

      {/* Rating */}
      {revealed && (
        <div>
          <p className="text-xs text-muted text-center mb-3">How well did you recall this?</p>
          <div className="grid grid-cols-5 gap-2">
            {QUALITY_OPTIONS.map(({ q, label, color, desc }) => (
              <button
                key={q}
                onClick={() => onRate(q)}
                className={`border rounded-lg p-2 text-center transition-all hover:scale-105 ${color}`}
                title={desc}
              >
                <p className="text-xs font-medium">{label}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* SM-2 stats */}
      <div className="flex items-center justify-center gap-4 mt-4 text-xs text-muted">
        <span>Reps: {bookmark.repetitions}</span>
        <span>Interval: {bookmark.interval_days}d</span>
        <span>EF: {bookmark.ease_factor.toFixed(2)}</span>
      </div>
    </div>
  );
}

export default function Review() {
  const qc = useQueryClient();
  const [sessionCount, setSessionCount] = useState(0);

  const { data: item, isLoading, refetch } = useQuery({
    queryKey: ["review-next"],
    queryFn: api.nextReview,
  });

  const rateMutation = useMutation({
    mutationFn: ({ id, quality }: { id: string; quality: number }) =>
      api.submitReview(id, quality),
    onSuccess: () => {
      setSessionCount((c) => c + 1);
      qc.invalidateQueries({ queryKey: ["review-next"] });
      qc.invalidateQueries({ queryKey: ["stats"] });
    },
  });

  return (
    <div className="p-6">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-semibold text-text-primary">Review Session</h1>
        <p className="text-sm text-muted mt-1">
          Spaced repetition · {sessionCount} reviewed this session
        </p>
      </div>

      {isLoading ? (
        <div className="max-w-xl mx-auto card h-48 animate-pulse" />
      ) : item ? (
        <ReviewCard
          key={item.id}
          bookmark={item}
          onRate={(q) => rateMutation.mutate({ id: item.id, quality: q })}
        />
      ) : (
        <div className="text-center py-24 text-muted">
          <div className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center mx-auto mb-4">
            <CheckCheck size={28} className="text-green-400" />
          </div>
          <p className="text-lg font-medium text-text-primary">All caught up!</p>
          <p className="text-sm mt-1">
            {sessionCount > 0
              ? `You reviewed ${sessionCount} items this session.`
              : "Nothing due for review right now."}
          </p>
          {sessionCount === 0 && (
            <p className="text-xs mt-2">
              Import and process some bookmarks to start building review cards.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
