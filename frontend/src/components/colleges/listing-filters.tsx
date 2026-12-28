"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, Search, X } from "lucide-react";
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
    <>
      <MobileFilters
        groups={groups}
        sorts={sorts}
        sort={sort ?? sorts?.[0]?.key}
        sortHref={sortHref}
        hrefFor={hrefFor}
        isPicked={(opt) => isOn(opt, (k) => search.get(k))}
        onPick={setPicked}
      />
    <div className="hidden space-y-2.5 lg:block">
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
            <SearchableOptions
              group={group}
              isPicked={(opt) => isOn(opt, (k) => search.get(k))}
              render={(opt) => (
                <OptionLink
                  href={hrefFor(group, opt)}
                  on={isOn(opt, (k) => search.get(k))}
                  onPick={() => setPicked(hrefFor(group, opt))}
                  title={opt.detail}
                >
                  {opt.label}
                </OptionLink>
              )}
            />
          </Accordion>
        );
      })}
    </div>
    </>
  );
}

const SORT_ID = "__sort";

/** Lists longer than this get a search box above them. */
const SEARCH_FROM = 8;

const matches = (opt: FilterGroup["options"][number], q: string) => {
  const needle = q.trim().toLowerCase();
  return !needle || opt.label.toLowerCase().includes(needle) || (opt.detail ?? "").toLowerCase().includes(needle);
};

/** The search box over a long list of options. */
function OptionSearch({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`Search ${label.toLowerCase()}`}
        aria-label={`Search ${label}`}
        className="w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-8 text-sm text-ink outline-none transition placeholder:text-ink-faint focus:border-brand focus:ring-2 focus:ring-brand/20 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" onClick={() => onChange("")} aria-label="Clear search" className="absolute right-1.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-md text-ink-faint hover:bg-bg-alt hover:text-ink">
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/**
 * A filter's options, with a search box when there are many (every state, every city). The option that is on stays
 * in the list whatever is typed, so it can always be switched off.
 */
function SearchableOptions({
  group,
  isPicked,
  render,
}: {
  group: FilterGroup;
  isPicked: (opt: FilterGroup["options"][number]) => boolean;
  render: (opt: FilterGroup["options"][number]) => React.ReactNode;
}) {
  const [q, setQ] = useState("");
  const searchable = group.options.length > SEARCH_FROM;
  // In a long list the option that is on leads, so it is not lost below the fold.
  const ordered = searchable ? [...group.options.filter(isPicked), ...group.options.filter((o) => !isPicked(o))] : group.options;
  const shown = ordered.filter((o) => isPicked(o) || matches(o, q));
  return (
    <div className="space-y-2">
      {searchable && <OptionSearch value={q} onChange={setQ} label={group.label} />}
      <ul className={`space-y-1 ${searchable ? "max-h-64 overflow-y-auto overscroll-contain pr-1" : ""}`}>
        {shown.map((opt) => (
          <li key={opt.label}>{render(opt)}</li>
        ))}
      </ul>
      {shown.length === 0 && <p className="px-2 py-1 text-sm text-ink-faint">No match for &ldquo;{q}&rdquo;</p>}
    </div>
  );
}

/**
 * The filters on a phone or tablet: two dropdowns instead of a stack of accordions. The first picks which filter
 * (Sort, Category, Course, …), the second its value; choosing a value opens that list straight away, at the same
 * address the accordion option links to. "Any" clears the filter.
 */
function MobileFilters({
  groups,
  sorts,
  sort,
  sortHref,
  hrefFor,
  isPicked,
  onPick,
}: {
  groups: FilterGroup[];
  sorts?: { key: string; label: string }[];
  sort?: string;
  sortHref: (key: string) => string;
  hrefFor: (group: FilterGroup, opt: FilterGroup["options"][number]) => string;
  isPicked: (opt: FilterGroup["options"][number]) => boolean;
  onPick: (href: string) => void;
}) {
  const router = useRouter();
  // Opens on the first filter that is on, so the second box shows what is picked; else on the first filter.
  const firstOn = groups.find((g) => g.options.some(isPicked))?.id;
  const [which, setWhich] = useState<string>(firstOn ?? groups[0]?.id ?? SORT_ID);
  const group = groups.find((g) => g.id === which);
  const current = group ? group.options.findIndex(isPicked) : -1;
  // Typed text narrows the Value dropdown of a long list; it starts empty for each filter.
  const [q, setQ] = useState("");
  const searchable = !!group && group.options.length > SEARCH_FROM;

  const go = (href: string) => {
    onPick(href);
    router.push(href, { scroll: false });
  };

  const select =
    "w-full appearance-none rounded-xl border border-line bg-surface py-2.5 pl-3 pr-9 text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20";

  return (
    <div className="grid grid-cols-2 gap-2.5 lg:hidden">
      <label className="min-w-0">
        <span className="mb-1 block text-xs font-bold text-ink-faint">Filter</span>
        <span className="relative block">
          <select
            value={which}
            onChange={(e) => {
              setWhich(e.target.value);
              setQ("");
            }}
            className={select}
          >
            {sorts && <option value={SORT_ID}>Sort by</option>}
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
                {g.options.some(isPicked) ? " •" : ""}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
        </span>
      </label>

      <label className="min-w-0">
        <span className="mb-1 block text-xs font-bold text-ink-faint">Value</span>
        <span className="relative block">
          {which === SORT_ID && sorts ? (
            <select value={sort} onChange={(e) => go(sortHref(e.target.value))} className={select}>
              {sorts.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          ) : group ? (
            <select
              value={String(current)}
              onChange={(e) => {
                const i = Number(e.target.value);
                // "Any": switch off what is picked (its link toggles it off).
                if (i < 0) return current >= 0 && go(hrefFor(group, group.options[current]));
                go(hrefFor(group, group.options[i]));
              }}
              className={select}
            >
              <option value="-1">Any</option>
              {group.options.map((opt, i) =>
                i === current || !searchable || matches(opt, q) ? (
                  <option key={opt.label} value={String(i)}>
                    {opt.label}
                  </option>
                ) : null,
              )}
            </select>
          ) : null}
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
        </span>
      </label>

      {searchable && group && (
        <div className="col-span-2">
          <OptionSearch value={q} onChange={setQ} label={group.label} />
        </div>
      )}
    </div>
  );
}
