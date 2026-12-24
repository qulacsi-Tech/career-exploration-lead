"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";

/**
 * The listing's filter column, folded away on phones and tablets.
 *
 * Below `lg` the filters sit above the results in one column, so a dozen open-able groups pushed the first
 * college a full screen down. There the column starts closed behind a single "Filters" button, and a tap
 * opens or closes it. From `lg` up it sits beside the results and is always shown, as before.
 *
 * `children` are rendered once and only hidden with CSS, so the server-rendered filter links stay in the page
 * (and work before hydration) on every screen size.
 */
export function FilterPanel({
  children,
  applied = 0,
  intro = true,
}: {
  children: ReactNode;
  /** How many filters are on, shown on the closed button so a visitor knows the list is narrowed. */
  applied?: number;
  /** The "Filters / Narrow it down" card above the groups on wide screens. */
  intro?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="listing-filter-panel"
        className="flex w-full items-center gap-3 rounded-2xl bg-gradient-to-br from-brand-soft to-bg-alt px-4 py-3 text-left lg:hidden"
      >
        <SlidersHorizontal className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-lg font-extrabold text-brand-ink">
            Filters
            {applied > 0 && <span className="ml-2 rounded-full bg-brand px-2 py-0.5 align-middle text-xs font-bold text-white">{applied}</span>}
          </span>
          <span className="block text-sm text-ink-soft">{open ? "Tap to close" : "Tap to sort and narrow the list"}</span>
        </span>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-surface">
          <ChevronDown className={`h-4 w-4 text-ink-soft transition ${open ? "rotate-180" : ""}`} aria-hidden="true" />
        </span>
      </button>

      <div id="listing-filter-panel" className={`${open ? "mt-3 block" : "hidden"} lg:mt-0 lg:block`}>
        {intro && (
          <div className="mb-3 hidden rounded-2xl bg-gradient-to-br from-brand-soft to-bg-alt px-4 py-3 lg:block">
            <p className="font-display text-lg font-extrabold text-brand-ink">Filters</p>
            <p className="text-sm text-ink-soft">Narrow it down. We will keep the list tidy.</p>
          </div>
        )}
        {children}
      </div>
    </>
  );
}
