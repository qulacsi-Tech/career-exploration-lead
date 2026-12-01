"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Check, Plus, X } from "lucide-react";
import { addEligibilityLines, loadEligibilityPool } from "@/lib/admin-actions";
import type { EligibilityLine } from "@/lib/api";
import { eligibilityLines, joinEligibility } from "@/lib/eligibility";

// The pool, read once per page for the forms that are not handed it (several cards share one request).
let poolRequest: Promise<EligibilityLine[]> | null = null;

/**
 * Eligibility as ticks instead of a text box: the common lines (Catalogue > Eligibility) for the course's categories,
 * plus the general ones, as checkboxes. A line the pool does not have can be typed and added; with `canAddToPool`
 * it also goes into the common list, so it is there to tick next time. Lines already on the course that are not in
 * the pool are shown ticked, so nothing saved before is lost.
 *
 * The value stays a string, one line per requirement (lib/eligibility), so the record and the API are unchanged.
 */
export function EligibilityPicker({
  id,
  value,
  onChange,
  pool: given,
  categories = [],
  canAddToPool = false,
}: {
  id: string;
  value: string;
  onChange: (next: string) => void;
  /** The pool, when the form already has it (the college editor's pools). Absent: read once here. */
  pool?: EligibilityLine[];
  /** The course's categories: lines limited to other categories are left out. Empty: every line. */
  categories?: string[];
  /** The platform team can add a typed line to the common list too; a college admin's stays on the course. */
  canAddToPool?: boolean;
}) {
  const [loaded, setLoaded] = useState<EligibilityLine[] | null>(given ?? null);
  const [added, setAdded] = useState<EligibilityLine[]>([]);
  const [typed, setTyped] = useState("");
  const [toPool, setToPool] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    if (given) return;
    let alive = true;
    (poolRequest ??= loadEligibilityPool()).then((lines) => alive && setLoaded(lines));
    return () => {
      alive = false;
    };
  }, [given]);

  const chosen = eligibilityLines(value);
  const isChosen = (text: string) => chosen.some((c) => c.toLowerCase() === text.toLowerCase());
  const all = useMemo(() => {
    const seen = new Map<string, EligibilityLine>();
    for (const line of [...(given ?? loaded ?? []), ...added]) seen.set(line.text.toLowerCase(), line);
    return [...seen.values()];
  }, [given, loaded, added]);
  const fits = (line: EligibilityLine) => line.categories.length === 0 || categories.length === 0 || line.categories.some((c) => categories.includes(c));
  const offered = all.filter((line) => showAll || fits(line) || isChosen(line.text));
  const hidden = all.length - offered.length;
  // Lines on the course that the pool does not have: kept, ticked, and removable.
  const own = chosen.filter((c) => !all.some((line) => line.text.toLowerCase() === c.toLowerCase()));

  const toggle = (text: string) => onChange(joinEligibility(isChosen(text) ? chosen.filter((c) => c.toLowerCase() !== text.toLowerCase()) : [...chosen, text]));

  const add = () => {
    const text = typed.split(/\s+/).filter(Boolean).join(" ");
    setError("");
    if (text.length < 2) return setError("Write the eligibility line first.");
    if (text.length > 200) return setError("Keep a line to 200 characters.");
    if (!isChosen(text)) onChange(joinEligibility([...chosen, text]));
    setTyped("");
    if (canAddToPool && toPool && !all.some((line) => line.text.toLowerCase() === text.toLowerCase())) {
      start(async () => {
        const result = await addEligibilityLines([text], []);
        if ("error" in result) return setError(`Added to this course, but not to the common list: ${result.error}`);
        setAdded((prev) => [...prev, { text, categories: [] }]);
        poolRequest = null;
      });
    }
  };

  return (
    <fieldset className="min-w-0">
      <legend className="block text-xs font-semibold text-ink">
        Eligibility <span className="font-normal text-ink-faint">({chosen.length} ticked)</span>
      </legend>
      {loaded === null && !given ? (
        <p className="mt-1.5 text-xs text-ink-faint">Loading the eligibility list…</p>
      ) : (
        <div className="mt-1.5 max-h-56 space-y-1 overflow-y-auto rounded-lg border border-line bg-bg p-2">
          {offered.length === 0 && own.length === 0 && (
            <p className="px-1 py-1 text-xs text-ink-faint">Nothing in the common list for this course yet. Type one below.</p>
          )}
          {offered.map((line) => {
            const on = isChosen(line.text);
            return (
              <label key={line.text} className={`flex cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 text-sm transition ${on ? "bg-brand-soft text-brand-ink" : "text-ink hover:bg-bg-alt"}`}>
                <input type="checkbox" checked={on} onChange={() => toggle(line.text)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-brand)]" />
                <span className="min-w-0 flex-1">{line.text}</span>
                {line.categories.length > 0 && <span className="shrink-0 text-[10px] text-ink-faint">{line.categories.join(", ")}</span>}
              </label>
            );
          })}
          {own.map((text) => (
            <label key={`own-${text}`} className="flex cursor-pointer items-start gap-2 rounded-md bg-brand-soft px-2 py-1.5 text-sm text-brand-ink">
              <input type="checkbox" checked onChange={() => toggle(text)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-brand)]" />
              <span className="min-w-0 flex-1">{text}</span>
              <span className="shrink-0 text-[10px] text-ink-faint">this course only</span>
            </label>
          ))}
        </div>
      )}
      {hidden > 0 && (
        <button type="button" onClick={() => setShowAll(true)} className="mt-1 text-xs font-semibold text-brand hover:underline">
          Show {hidden} more from other categories
        </button>
      )}

      <div className="mt-2 flex gap-2">
        <input
          id={id}
          value={typed}
          maxLength={200}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="Not in the list? Type it, e.g. 10+2 with PCM, 50%"
          aria-label="Add an eligibility line"
          className="min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-brand focus:outline-none"
        />
        <button type="button" onClick={add} disabled={pending || typed.trim().length < 2} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-brand px-3 py-2 text-sm font-semibold text-brand transition hover:bg-brand-soft disabled:opacity-40">
          {pending ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          Add
        </button>
      </div>
      {canAddToPool && (
        <label className="mt-1.5 flex items-center gap-1.5 text-xs text-ink-soft">
          <input type="checkbox" checked={toPool} onChange={(e) => setToPool(e.target.checked)} className="h-3.5 w-3.5 accent-[var(--color-brand)]" />
          Also add it to the common list, to tick on other courses
        </label>
      )}
      {error && (
        <p role="alert" className="mt-1 flex items-center gap-1 text-xs text-red-700">
          <X className="h-3.5 w-3.5" /> {error}
        </p>
      )}
    </fieldset>
  );
}
