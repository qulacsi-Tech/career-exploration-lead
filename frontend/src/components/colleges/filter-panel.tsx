import type { ReactNode } from "react";

/**
 * The listing's filter column.
 *
 * From `lg` up it sits beside the results under a "Filters" card, with one accordion per filter. Below `lg`
 * ListingFilters swaps the accordions for two dropdowns (which filter, then its value), compact enough to show
 * above the results without folding away.
 */
export function FilterPanel({
  children,
  intro = true,
}: {
  children: ReactNode;
  /** Kept for the call sites; the count shows in the applied-filters bar above the list. */
  applied?: number;
  /** The "Filters / Narrow it down" card above the groups on wide screens. */
  intro?: boolean;
}) {
  return (
    <div id="listing-filter-panel">
      {intro && (
        <div className="mb-3 hidden rounded-2xl bg-gradient-to-br from-brand-soft to-bg-alt px-4 py-3 lg:block">
          <p className="font-display text-lg font-extrabold text-brand-ink">Filters</p>
          <p className="text-sm text-ink-soft">Narrow it down. We will keep the list tidy.</p>
        </div>
      )}
      {children}
    </div>
  );
}
