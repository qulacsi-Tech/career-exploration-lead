"use client";

import { useState, useTransition } from "react";
import type { Exam, ExamPaper } from "@/lib/api";
import { uploadPaper } from "@/lib/admin-actions";
import { mediaUrl } from "@/lib/media";

const MAX_MB = 4;
const field = "mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none";

function PdfField({ label, value, onChange }: { label: string; value: string; onChange: (url: string) => void }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const choose = (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (file.size > MAX_MB * 1024 * 1024) return setError(`That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is ${MAX_MB} MB.`);
    const form = new FormData();
    form.append("file", file);
    startTransition(async () => {
      const result = await uploadPaper(form);
      if ("error" in result) setError(result.error);
      else onChange(result.url);
    });
  };
  return (
    <div>
      <p className="text-xs font-semibold text-ink">{label}</p>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <label className="cursor-pointer rounded-lg border border-brand px-3 py-2 text-xs font-semibold text-brand hover:bg-brand hover:text-white focus-within:ring-2 focus-within:ring-brand">
          {pending ? "Uploading…" : value ? "Replace PDF" : "Upload PDF"}
          <input type="file" accept="application/pdf,.pdf" className="sr-only" disabled={pending} onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {value && (
          <>
            <a href={mediaUrl(value)} target="_blank" rel="noopener" className="text-xs font-semibold text-brand hover:underline">View</a>
            <button type="button" onClick={() => onChange("")} className="text-xs text-ink-soft hover:text-red-700">Remove</button>
          </>
        )}
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}

/** The "Previous papers" tab of an exam's Edit form. Saved with the form's Save button, as one hidden field. */
export function ExamPapersTab({ exam }: { exam: Exam }) {
  const [papers, setPapers] = useState<ExamPaper[]>(() =>
    (exam.papers ?? []).map((p) => ({ id: p.id, year: p.year, slot: p.slot, paperUrl: p.paperUrl ?? "", answerUrl: p.answerUrl ?? "" })),
  );
  const patch = (id: string, change: Partial<ExamPaper>) => setPapers((all) => all.map((p) => (p.id === id ? { ...p, ...change } : p)));
  const add = () =>
    setPapers((all) => [{ id: Math.random().toString(36).slice(2, 12).padEnd(10, "0"), year: new Date().getFullYear() - 1, slot: "", paperUrl: "", answerUrl: "" }, ...all]);

  return (
    <div className="space-y-3" onKeyDown={(e) => { if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") e.preventDefault(); }}>
      <p className="max-w-3xl text-sm text-ink-soft">
        Previous years&rsquo; question papers and answer sheets, by year and slot. PDF, up to {MAX_MB} MB each. They show on the exam page; students sign in to download. Uploads go live when you click Save.
      </p>
      <input type="hidden" name="papers" value={JSON.stringify(papers)} />
      <button type="button" onClick={add} className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark">Add a paper</button>
      {papers.length === 0 && <p className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-ink-soft">No papers yet.</p>}
      <ul className="space-y-3">
        {papers.map((p) => (
          <li key={p.id} className="grid gap-3 rounded-xl border border-line bg-surface p-3 md:grid-cols-[7rem_10rem_1fr_1fr_auto] md:items-start">
            <label className="text-xs font-semibold text-ink">
              Year
              <input type="number" min={1990} max={2100} value={p.year || ""} onChange={(e) => patch(p.id, { year: Number(e.target.value) })} className={field} />
            </label>
            <label className="text-xs font-semibold text-ink">
              Slot
              <input maxLength={40} value={p.slot} placeholder="e.g. Slot 1" onChange={(e) => patch(p.id, { slot: e.target.value })} className={field} />
            </label>
            <PdfField label="Question paper" value={p.paperUrl ?? ""} onChange={(url) => patch(p.id, { paperUrl: url })} />
            <PdfField label="Answer sheet" value={p.answerUrl ?? ""} onChange={(url) => patch(p.id, { answerUrl: url })} />
            <button type="button" onClick={() => setPapers((all) => all.filter((x) => x.id !== p.id))} className="self-center rounded-lg border border-line px-2 py-1 text-xs text-ink-soft hover:border-red-700 hover:text-red-700">Delete</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
