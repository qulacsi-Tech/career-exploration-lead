import { CheckCircle2 } from "lucide-react";
import { eligibilityLines } from "@/lib/eligibility";

/**
 * A course's eligibility as a checklist: one tick per requirement (the lines picked from the common pool in the admin,
 * and any typed). An older record with one sentence shows as a single line. Nothing to show: nothing rendered.
 *
 * `compact`: small, for a card (the first `limit` lines and "+N more"); otherwise a full list, for a page section.
 */
export function EligibilityList({ value, compact = false, limit = 3, className = "" }: { value: string | null | undefined; compact?: boolean; limit?: number; className?: string }) {
  const lines = eligibilityLines(value);
  if (lines.length === 0) return null;
  const shown = compact ? lines.slice(0, limit) : lines;
  const more = lines.length - shown.length;
  return (
    <ul className={`${compact ? "space-y-0.5 text-sm" : "space-y-2 text-sm"} ${className}`}>
      {shown.map((line) => (
        <li key={line} className="flex items-start gap-1.5 text-ink-soft">
          <CheckCircle2 className={`${compact ? "mt-0.5 h-3.5 w-3.5" : "mt-0.5 h-4 w-4"} shrink-0 text-emerald-600`} aria-hidden="true" />
          <span className="min-w-0">{line}</span>
        </li>
      ))}
      {more > 0 && <li className="pl-5 text-xs font-semibold text-brand">+{more} more</li>}
    </ul>
  );
}
