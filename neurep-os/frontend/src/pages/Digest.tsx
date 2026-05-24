import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Newspaper, RefreshCw, Calendar } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { api, Digest } from "../api/client";

function DigestView({ digest }: { digest: Digest }) {
  return (
    <div className="card">
      <div className="flex items-center gap-2 mb-4">
        <Calendar size={14} className="text-muted" />
        <span className="text-xs text-muted">{digest.date}</span>
        <span className="badge bg-accent/20 text-accent ml-auto">
          {digest.bookmark_ids.length} sources
        </span>
      </div>
      <div className="prose-dark">
        <ReactMarkdown>{digest.content}</ReactMarkdown>
      </div>
    </div>
  );
}

export default function DigestPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<"today" | "history">("today");

  const { data: today, isLoading: loadingToday } = useQuery({
    queryKey: ["digest-today"],
    queryFn: api.todayDigest,
  });

  const { data: history } = useQuery({
    queryKey: ["digests"],
    queryFn: api.digests,
    enabled: tab === "history",
  });

  const generateMutation = useMutation({
    mutationFn: api.generateDigest,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["digest-today"] });
      qc.invalidateQueries({ queryKey: ["digests"] });
    },
  });

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">Daily Digest</h1>
          <p className="text-sm text-muted mt-1">
            AI-curated summary of your knowledge base
          </p>
        </div>
        <button
          onClick={() => generateMutation.mutate()}
          disabled={generateMutation.isPending}
          className="btn-primary flex items-center gap-2"
        >
          <RefreshCw size={14} className={generateMutation.isPending ? "animate-spin" : ""} />
          {generateMutation.isPending ? "Generating…" : "Generate"}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-4 bg-surface-1 p-1 rounded-lg w-fit">
        {(["today", "history"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-1.5 rounded-md text-sm transition-colors ${
              tab === t
                ? "bg-surface-2 text-text-primary font-medium"
                : "text-muted hover:text-text-primary"
            }`}
          >
            {t === "today" ? "Today" : "History"}
          </button>
        ))}
      </div>

      {tab === "today" && (
        <div>
          {generateMutation.error && (
            <div className="card border-red-500/30 mb-4">
              <p className="text-sm text-red-400">{(generateMutation.error as Error).message}</p>
            </div>
          )}
          {loadingToday ? (
            <div className="card h-64 animate-pulse" />
          ) : today ? (
            <DigestView digest={today} />
          ) : (
            <div className="text-center py-20 text-muted">
              <Newspaper size={40} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm">No digest for today yet.</p>
              <p className="text-xs mt-1">Click Generate to create one from your bookmarks.</p>
            </div>
          )}
        </div>
      )}

      {tab === "history" && (
        <div className="space-y-4">
          {history && history.length > 0 ? (
            history.map((d) => <DigestView key={d.id} digest={d} />)
          ) : (
            <div className="text-center py-20 text-muted">
              <p className="text-sm">No digest history yet.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
