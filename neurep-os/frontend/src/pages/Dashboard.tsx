import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BookMarked, FolderOpen, BrainCircuit, Newspaper, Zap } from "lucide-react";
import { api } from "../api/client";
import UploadZone from "../components/UploadZone";
import BookmarkCard from "../components/BookmarkCard";

function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="card flex items-center gap-4">
      <div
        className="w-10 h-10 rounded-lg flex items-center justify-center"
        style={{ backgroundColor: color + "22", color }}
      >
        <Icon size={18} />
      </div>
      <div>
        <p className="text-2xl font-semibold text-text-primary">{value}</p>
        <p className="text-xs text-muted">{label}</p>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const qc = useQueryClient();

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["stats"],
    queryFn: api.stats,
    refetchInterval: 8000,
  });

  const { data: recent } = useQuery({
    queryKey: ["bookmarks", "recent"],
    queryFn: () => api.bookmarks({ limit: 6 }),
    refetchInterval: 10000,
  });

  const handleUploadSuccess = () => {
    setTimeout(() => qc.invalidateQueries(), 2000);
  };

  const handleCluster = async () => {
    try {
      await api.cluster();
      setTimeout(() => qc.invalidateQueries(), 5000);
    } catch (e: any) {
      alert(e.message);
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-text-primary">Dashboard</h1>
        <p className="text-sm text-muted mt-1">Your personal knowledge base at a glance</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <StatCard icon={BookMarked} label="Bookmarks" value={stats?.total_bookmarks ?? 0} color="#7c6af7" />
        <StatCard icon={FolderOpen} label="Topics" value={stats?.topics ?? 0} color="#3b82f6" />
        <StatCard icon={BrainCircuit} label="Due for Review" value={stats?.due_for_review ?? 0} color="#f59e0b" />
        <StatCard icon={Newspaper} label="Digests" value={stats?.digests ?? 0} color="#10b981" />
      </div>

      {/* Upload + Actions */}
      <div className="grid lg:grid-cols-2 gap-4 mb-6">
        <div>
          <h2 className="text-sm font-medium text-text-primary mb-2">Import Bookmarks</h2>
          <UploadZone onSuccess={handleUploadSuccess} />
        </div>

        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-text-primary">Quick Actions</h2>

          <div className="card flex flex-col gap-3">
            <div>
              <p className="text-sm font-medium text-text-primary">Re-cluster Topics</p>
              <p className="text-xs text-muted mt-0.5">
                Runs AI clustering on all processed bookmarks and updates topic groups.
              </p>
              <button
                onClick={handleCluster}
                disabled={!stats || stats.processed < 2}
                className="btn-primary mt-3 flex items-center gap-2"
              >
                <Zap size={14} />
                Run Clustering
              </button>
            </div>

            <div className="border-t border-surface-2 pt-3">
              <p className="text-sm font-medium text-text-primary">Processing</p>
              <div className="mt-2 h-1.5 bg-surface-2 rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent rounded-full transition-all"
                  style={{
                    width:
                      stats && stats.total_bookmarks > 0
                        ? `${Math.round((stats.processed / stats.total_bookmarks) * 100)}%`
                        : "0%",
                  }}
                />
              </div>
              <p className="text-xs text-muted mt-1">
                {stats?.processed ?? 0} / {stats?.total_bookmarks ?? 0} bookmarks tagged by AI
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent bookmarks */}
      {recent && recent.length > 0 && (
        <div>
          <h2 className="text-sm font-medium text-text-primary mb-3">Recently Added</h2>
          <div className="grid md:grid-cols-2 gap-3">
            {recent.map((bm) => (
              <BookmarkCard key={bm.id} bookmark={bm} compact />
            ))}
          </div>
        </div>
      )}

      {!statsLoading && stats?.total_bookmarks === 0 && (
        <div className="text-center py-16 text-muted">
          <BookMarked size={40} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">Import your first X bookmarks to get started.</p>
        </div>
      )}
    </div>
  );
}
