import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { api } from "../api/client";
import clsx from "clsx";

interface Props {
  onSuccess?: (result: { added: number; skipped: number }) => void;
}

type State = "idle" | "uploading" | "success" | "error";

export default function UploadZone({ onSuccess }: Props) {
  const [state, setState] = useState<State>("idle");
  const [result, setResult] = useState<{ added: number; skipped: number } | null>(null);
  const [error, setError] = useState<string>("");

  const onDrop = useCallback(async (accepted: File[]) => {
    const file = accepted[0];
    if (!file) return;

    setState("uploading");
    try {
      const res = await api.upload(file);
      setResult({ added: res.added, skipped: res.skipped });
      setState("success");
      onSuccess?.({ added: res.added, skipped: res.skipped });
    } catch (e: any) {
      setError(e.message || "Upload failed");
      setState("error");
    }
  }, [onSuccess]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "application/json": [".json"],
      "text/csv": [".csv"],
      "text/javascript": [".js"],
      "application/javascript": [".js"],
    },
    multiple: false,
    disabled: state === "uploading",
  });

  return (
    <div
      {...getRootProps()}
      className={clsx(
        "border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all",
        isDragActive
          ? "border-accent bg-accent/10"
          : state === "success"
          ? "border-green-500/40 bg-green-500/5"
          : state === "error"
          ? "border-red-500/40 bg-red-500/5"
          : "border-surface-3 hover:border-accent/50 hover:bg-accent/5"
      )}
    >
      <input {...getInputProps()} />

      {state === "uploading" && (
        <div className="flex flex-col items-center gap-3">
          <Loader2 size={32} className="text-accent animate-spin" />
          <p className="text-sm text-text-secondary">Uploading and parsing…</p>
        </div>
      )}

      {state === "success" && result && (
        <div className="flex flex-col items-center gap-3">
          <CheckCircle size={32} className="text-green-400" />
          <div>
            <p className="text-sm font-medium text-green-400">
              {result.added} bookmarks imported
            </p>
            {result.skipped > 0 && (
              <p className="text-xs text-muted mt-0.5">{result.skipped} duplicates skipped</p>
            )}
            <p className="text-xs text-muted mt-1">AI processing in background…</p>
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); setState("idle"); }}
            className="text-xs text-accent hover:underline"
          >
            Upload more
          </button>
        </div>
      )}

      {state === "error" && (
        <div className="flex flex-col items-center gap-3">
          <AlertCircle size={32} className="text-red-400" />
          <p className="text-sm text-red-400">{error}</p>
          <button
            onClick={(e) => { e.stopPropagation(); setState("idle"); }}
            className="text-xs text-accent hover:underline"
          >
            Try again
          </button>
        </div>
      )}

      {state === "idle" && (
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center">
            <Upload size={20} className="text-accent" />
          </div>
          <div>
            <p className="text-sm font-medium text-text-primary">
              {isDragActive ? "Drop your export here" : "Import X Bookmarks"}
            </p>
            <p className="text-xs text-muted mt-1">
              Drop your bookmarks.js, .json, or .csv file here
            </p>
          </div>
          <div className="flex gap-2">
            {[".js", ".json", ".csv"].map((ext) => (
              <span key={ext} className="badge bg-surface-2 text-muted font-mono">
                {ext}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
