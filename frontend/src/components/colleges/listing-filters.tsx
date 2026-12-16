"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { isOn, toggleHref, withoutFilters, type FilterGroup, type ListingBase } from "@/components/colleges/filter-utils";
import { collegesHref, filtersOf, makeEntities, type Entity, type ListingSlugs } from "@/lib/listing-url";

/**
 * The listing's filter column: one grey accordion per facet, with the sort
 * choice leading, as in the reference layout.
 *
 * Each option is a plain link that sets (or clears) one URL parameter, so the
 * server page stays the single source of truth for results, the URL is
 * shareable, and the filters work before hydration. Facets are single-select
 * because the API filters on one value per field.
 */
function Accordion({
  label,
  hint,
  defaultOpen,
  children,
}: {
  label: string;
  hint?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(!!defaultOpen);
  return (
    <div className="overflow-hidden rounded-xl border border-line-soft bg-surface">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 bg-bg-alt px-4 py-3 text-left text-sm font-semibold text-ink transition hover:bg-brand-soft/60"
      >
        <span>
          {label}
          {hint && <span className="ml-1 font-medium text-brand">({hint})</span>}
        </span>
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink-faint">
          <ChevronDown className={`h-3.5 w-3.5 transition ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
      {open && <div className="border-t border-line-soft px-3 py-3">{children}</div>}
    </div>
  );
}

function Radio({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${
        on ? "border-brand bg-brand" : "border-line bg-surface"
      }`}
    >
      {on && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
    </span>
  );
}

function OptionLink({ href, on, onPick, title, children }: { href: string; on: boolean; onPick?: () => void; title?: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      title={title}
      scroll={false}
      onClick={onPick}
      className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition ${
        on ? "bg-brand-soft font-semibold text-brand-ink" : "text-ink-soft hover:bg-bg-alt"
      }`}
    >
      <Radio on={on} />
      {children}
    </Link>
  );
}

export function ListingFilters({
  groups,
  sorts,
  sort,
  replacePreset = false,
  pathFilters,
  entities,
  slugs,
}: {
  /** The filters the address carries in its path (/colleges/top-mba-colleges is course MBA), which the query string does not show. */
  pathFilters?: Record<string, string>;
  /** The numbered options of the filters. Given: the links are the colleges list's own addresses. */
  entities?: Entity[];
  slugs?: ListingSlugs;
  /** The first pick replaces the filters the page was opened with. */
  replacePreset?: boolean;
  groups: FilterGroup[];
  /** Omit for a list with no sort choice. */
  sorts?: { key: string; label: string }[];
  sort?: string;
}) {
  const pathname = usePathname();
  const query = useSearchParams();
  // Every filter that is on: the ones in the path, and the ones in the query string.
  const ents = useMemo(() => (entities ? makeEntities(entities) : undefined), [entities]);
  // Filters left in the query string by number (?tc=2) are read as the names the groups use.
  const named = filtersOf(new URLSearchParams(query.toString()), ents);
  const search = new URLSearchParams(named.rest);
  for (const [k, v] of Object.entries(named.filters)) search.set(k, v as string);
  for (const [k, v] of Object.entries(pathFilters ?? {})) search.set(k, v);
  const base: ListingBase = ents ? (s) => collegesHref(s, ents, slugs) : pathname;
  // A page opened from the header menu arrives with its own filter already on. The first pick the visitor
  // makes replaces it instead of adding to it (which would often match nothing); picks after that add up.
  // `picked` is the address that first pick led to, so opening any other address starts over.
  const [picked, setPicked] = useState<string | null>(null);
  const here = query.toString() ? `${pathname}?${query.toString()}` : pathname;
  const hasPicked = picked === here;
  const sortLabel = sorts?.find((s) => s.key === sort)?.label ?? sorts?.[0]?.label;

  const sortHref = (key: string) => {
    const next = new URLSearchParams(search.toString());
    next.delete("page");
    next.set("sort", key);
    return typeof base === "function" ? base(next) : `${pathname}?${next.toString()}`;
  };

  const hrefFor = (group: FilterGroup, opt: FilterGroup["options"][number]) => {
    const current = new URLSearchParams(search.toString());
    const fresh = !replacePreset || hasPicked || isOn(opt, (k) => current.get(k)) ? current : withoutFilters(groups, current);
    return toggleHref(base, fresh, group, opt);
  };

  return (
    <div className="space-y-2.5">
      {sorts && (
        <Accordion label={`Sort by: ${sortLabel}`}>
          <ul className="space-y-1">
            {sorts.map((s) => (
              <li key={s.key}>
                <OptionLink href={sortHref(s.key)} on={(sort ?? sorts[0].key) === s.key}>
                  {s.label}
                </OptionLink>
              </li>
            ))}
          </ul>
        </Accordion>
      )}

      {groups.map((group) => {
        const selected = group.options.some((o) => isOn(o, (k) => search.get(k)));
        return (
          <Accordion
            key={group.id}
            label={group.label}
            hint={selected ? "1 selected" : undefined}
            defaultOpen={selected}
          >
            <ul className="space-y-1">
              {group.options.map((opt) => (
                <li key={opt.label}>
                  <OptionLink
                    href={hrefFor(group, opt)}
                    on={isOn(opt, (k) => search.get(k))}
                    onPick={() => setPicked(hrefFor(group, opt))}
                    title={opt.detail}
                  >
                    {opt.label}
                  </OptionLink>
                </li>
              ))}
            </ul>
          </Accordion>
        );
      })}
    </div>
  );
}
