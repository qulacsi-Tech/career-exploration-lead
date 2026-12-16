"use client";

import { useRef, useState, useTransition } from "react";
import { FileText } from "lucide-react";
import { uploadBrochure } from "@/lib/admin-actions";
import { mediaUrl } from "@/lib/media";

const MAX_MB = 4;

/** Upload a college's brochure PDF. The saved path goes live when the college is saved. */
export function BrochureUploadField({ value, onChange }: { value: string; onChange: (path: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState<{ error: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const uploaded = value.startsWith("/api/uploads/");

  const choose = (file: File | undefined) => {
    if (!file) return;
    setNote(null);
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) return setNote({ error: true, text: "Upload the brochure as a PDF." });
    if (file.size > MAX_MB * 1024 * 1024) return setNote({ error: true, text: `That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is ${MAX_MB} MB. Compress the PDF and try again.` });
    const form = new FormData();
    form.append("file", file);
    startTransition(async () => {
      const result = await uploadBrochure(form);
      if ("error" in result) return setNote({ error: true, text: result.error });
      onChange(result.url);
      setNote({ error: false, text: `Uploaded (${(result.size / 1024 / 1024).toFixed(1)} MB). It goes live when you click Save.` });
    });
  };

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-ink">Brochure PDF</p>
      <div className="flex flex-wrap items-center gap-2">
        <input ref={input} type="file" accept="application/pdf,.pdf" className="sr-only" aria-label="Choose brochure PDF" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
        <button type="button" disabled={pending} onClick={() => input.current?.click()} className="rounded-lg border border-brand px-3 py-2 text-sm font-semibold text-brand transition hover:bg-brand hover:text-white disabled:opacity-50">
          {pending ? "Uploading…" : uploaded ? "Replace PDF" : "Upload PDF"}
        </button>
        {uploaded && (
          <>
            <a href={mediaUrl(value)} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">
              <FileText className="h-4 w-4" /> View the uploaded PDF
            </a>
            <button type="button" disabled={pending} onClick={() => { onChange(""); setNote({ error: false, text: "Removed. It goes live when you click Save." }); }} className="rounded-lg border border-line px-3 py-2 text-sm text-ink-soft hover:border-red-700 hover:text-red-700 disabled:opacity-50">
              Remove
            </button>
          </>
        )}
      </div>
      <p className="text-xs text-ink-faint">PDF, up to {MAX_MB} MB. Visitors sign in, then the download starts from the college page.</p>
      {note && <p className={`rounded-lg border px-3 py-2 text-xs ${note.error ? "border-red-200 bg-red-50 text-red-700" : "border-line bg-bg-alt text-ink-soft"}`}>{note.text}</p>}
    </div>
  );
}
