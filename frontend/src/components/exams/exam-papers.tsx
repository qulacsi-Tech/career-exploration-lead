"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Download } from "lucide-react";
import type { ExamPaper } from "@/lib/api";
import { openExamPaper } from "@/lib/paper-actions";
import { mediaUrl } from "@/lib/media";

/** Previous years' papers on the exam page. Anyone sees the list; downloading asks the visitor to sign in. */
export function ExamPapers({ examSlug, papers }: { examSlug: string; papers: ExamPaper[] }) {
  const router = useRouter();
  const path = usePathname();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const open = (id: string, kind: "paper" | "answers") => {
    setError(null);
    startTransition(async () => {
      const result = await openExamPaper(examSlug, id, kind);
      if ("signIn" in result) router.push(`/login?next=${encodeURIComponent(path)}`);
      else if ("error" in result) setError(result.error);
      else window.location.assign(mediaUrl(result.url));
    });
  };
  const button = "inline-flex items-center gap-1.5 rounded-lg border border-brand px-3 py-1.5 text-xs font-bold text-brand transition hover:bg-brand hover:text-white disabled:opacity-50";

  return (
    <div className="mt-5 max-w-3xl">
      <ul className="divide-y divide-line border-y border-line">
        {papers.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <p className="font-semibold text-ink">
              {p.year}
              {p.slot && <span className="font-normal text-ink-soft"> · {p.slot}</span>}
            </p>
            <div className="flex flex-wrap gap-2">
              {p.hasPaper && (
                <button type="button" disabled={pending} onClick={() => open(p.id, "paper")} className={button}>
                  <Download className="h-3.5 w-3.5" aria-hidden="true" /> Question paper
                </button>
              )}
              {p.hasAnswer && (
                <button type="button" disabled={pending} onClick={() => open(p.id, "answers")} className={button}>
                  <Download className="h-3.5 w-3.5" aria-hidden="true" /> Answer sheet
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-ink-faint">Sign in to download.</p>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}
