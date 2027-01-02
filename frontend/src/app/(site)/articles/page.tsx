import { withSeo } from "@/lib/page-seo";
import Link from "next/link";
import type { Metadata } from "next";
import { Cog, SlidersHorizontal, X } from "lucide-react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ShareLinks } from "@/components/colleges/share-links";
import { NewsCard } from "@/components/colleges/news-card";
import { FilterPanel } from "@/components/colleges/filter-panel";
import { ListingFilters } from "@/components/colleges/listing-filters";
import { appliedFilters, simple, type FilterGroup } from "@/components/colleges/filter-utils";
import { Fragment } from "react";
import { getArticles, getHomeData, getListingSlots, type Article } from "@/lib/api";
import { FeaturedStories } from "@/components/colleges/featured-stories";
import { ListingSlotView } from "@/components/colleges/listing-slot";
import { inlineSlots, sidebarSlots, slotsAfter, slotsAt, withSidebarSlots } from "@/lib/slot-layout";
import { floatingSlot } from "@/lib/slot-layout";
import { FloatingPromo } from "@/components/colleges/floating-promo";
import { ActionButton } from "@/components/college/college-actions";
import { articleKey } from "@/lib/entity-url";

const pageMetadata: Metadata = {
  title: "News & Admission Guides",
  description:
    "Admission processes, placement reports and course guides for colleges and entrance exams across India.",
};

const SORTS = [
  { key: "latest", label: "Latest first" },
  { key: "oldest", label: "Oldest first" },
  { key: "quick", label: "Quickest read" },
];

const distinct = (values: (string | undefined)[]) =>
  [...new Set(values.filter((v): v is string => !!v))].sort();

/** The editor's date text ("7 Oct 2026") as a time; unparseable sorts as oldest. */
const when = (text: string) => {
  const t = Date.parse(text);
  return Number.isNaN(t) ? 0 : t;
};

function sortArticles(list: Article[], sort: string) {
  const out = [...list];
  if (sort === "oldest") out.sort((a, b) => when(a.date) - when(b.date));
  else if (sort === "quick") out.sort((a, b) => (a.readMinutes ?? 99) - (b.readMinutes ?? 99));
  else out.sort((a, b) => when(b.date) - when(a.date));
  return out;
}

/**
 * The news listing, laid out like the college, course and exam listings. The
 * set of stories is small (one API page covers it), so the category filter is
 * read from the data and applied here.
 */
export default async function ArticlesIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const str = (k: string) => {
    const v = params[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  };

  // Banners and ads set in the admin (Articles > News list). The page is fine without them.
  const slots = (await getListingSlots("articles").catch(() => null))?.slots ?? [];
  const between = inlineSlots(slots);
  const column = sidebarSlots(slots);
  const left = slotsAt(slots, "left");
  const top = slotsAt(slots, "top");
  const bottom = slotsAt(slots, "bottom");

  let all: Article[] = [];
  try {
    all = (await getArticles({ limit: 50 })).data;
  } catch {
    all = [];
  }

  const groups: FilterGroup[] = [
    { id: "category", label: "Category", options: simple("category", distinct(all.map((a) => a.category))) },
    { id: "author", label: "Author", options: simple("author", distinct(all.map((a) => a.author))) },
  ].filter((g) => g.options.length > 0);

  const category = str("category");
  const author = str("author");
  const sort = str("sort") ?? "latest";

  const articles = sortArticles(
    all.filter((a) => (!category || a.category === category) && (!author || a.author === author)),
    sort,
  );

  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    const val = Array.isArray(v) ? v[0] : v;
    if (val) search.set(k, val);
  }
  const applied = appliedFilters("/articles", groups, search);

  const categoryCounts = distinct(all.map((a) => a.category)).map(
    (name) => [name, all.filter((a) => a.category === name).length] as const,
  );
  const latest = sortArticles(all, "latest").slice(0, 5);
  // The stories the team has highlighted (pinned for the homepage news), shown as a banner above "Latest stories".
  const featured = (await getHomeData().catch(() => null))?.articles.slice(0, 3) ?? [];

  const floating = floatingSlot(slots);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {floating && <FloatingPromo key={floating.id} slot={floating} />}
      {/* The same bar as on a story's own page: the trail, bolder than elsewhere, and the share buttons. */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl border border-line bg-gradient-to-r from-brand-soft via-bg-alt to-surface px-5 py-3.5 shadow-sm">
        <Breadcrumbs
          emphasis
          items={[
            { label: "Home", href: "/" },
            { label: "News", href: category ? "/articles" : undefined },
            ...(category ? [{ label: category }] : []),
          ]}
        />
        <ShareLinks title={category ? `${category} News` : "News & Admission Guides"} />
      </div>

      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
            {category ? `${category} News` : "News & Admission Guides"}
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            {articles.length} {articles.length === 1 ? "story" : "stories"}
            {articles.length !== all.length && ` of ${all.length}`} &middot; admission processes, placement reports
            and course guides
          </p>
        </div>
        <ActionButton kind="callback"
          className="shrink-0 rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark"
        >
          Get Free Counselling
        </ActionButton>
      </div>

      <div className="mt-6 flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 pr-2 text-sm font-medium text-ink">
            <SlidersHorizontal className="h-4 w-4 text-brand" />
            Filters
          </span>
          {applied.map((f) => (
            <Link
              key={f.id}
              href={f.clear}
              scroll={false}
              aria-label={`Remove filter ${f.label}`}
              className="inline-flex items-center gap-2 rounded-lg bg-bg-alt px-3 py-1.5 text-sm text-ink-soft transition hover:bg-brand-soft hover:text-brand-ink"
            >
              {f.label}
              <X className="h-3.5 w-3.5" />
            </Link>
          ))}
          {applied.length === 0 && <span className="text-sm text-ink-faint">None applied</span>}
          {applied.length > 1 && (
            <Link href="/articles" className="text-sm font-medium text-brand hover:underline">
              Clear all
            </Link>
          )}
        </div>
        <ul className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-ink-soft">
          {categoryCounts.map(([name, n]) => (
            <li key={name} className="inline-flex items-center gap-1.5">
              <Cog className="h-4 w-4 text-brand" />
              {name} ({n})
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)_280px]">
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          {withSidebarSlots(
            [<FilterPanel key="filters" applied={applied.length} intro={false}><ListingFilters groups={groups} sorts={SORTS} sort={sort} /></FilterPanel>],
            left,
            (slot) => <ListingSlotView key={slot.id} slot={slot} compact />,
          )}
        </aside>

        <div className="min-w-0 space-y-4">
          {top.map((slot) => (
            <ListingSlotView key={slot.id} slot={slot} />
          ))}
          {articles.map((article, i) => (
            <Fragment key={article.slug}>
              <NewsCard article={article} lead={i === 0 && sort === "latest" && !category && !author} />
              {slotsAfter(between, i + 1, articles.length).map((slot) => (
                <ListingSlotView key={slot.id} slot={slot} />
              ))}
            </Fragment>
          ))}
          {articles.length === 0 && (
            <div className="rounded-2xl border border-dashed border-line bg-bg-alt px-6 py-14 text-center">
              <p className="text-sm text-ink-soft">
                {all.length === 0 ? "No stories yet." : "No stories match these filters."}
              </p>
              {all.length > 0 && (
                <Link href="/articles" className="mt-3 inline-block text-sm font-semibold text-brand hover:underline">
                  Clear filters
                </Link>
              )}
            </div>
          )}
          {bottom.map((slot) => (
            <ListingSlotView key={slot.id} slot={slot} />
          ))}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          {/* The column's own blocks, with the banners and ads set in the admin placed among them. */}
          {withSidebarSlots(
            [
          categoryCounts.length > 0 ? (
            <div key="browse" className="rounded-2xl bg-brand-soft p-5">
              <p className="font-display text-lg font-semibold text-brand-ink">Browse by category</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {categoryCounts.map(([name, n]) => (
                  <Link
                    key={name}
                    href={`/articles?category=${encodeURIComponent(name)}`}
                    className="rounded-lg bg-white/70 px-3 py-1.5 text-xs font-medium text-brand-ink transition hover:bg-white hover:shadow-sm"
                  >
                    {name}
                    <span className="ml-1 text-brand">({n})</span>
                  </Link>
                ))}
              </div>
            </div>
          ) : null,

          featured.length > 0 ? <FeaturedStories key="featured" stories={featured} /> : null,

          latest.length > 0 ? (
            <div key="latest" className="rounded-2xl bg-brand-soft p-5">
              <p className="text-xs font-semibold text-brand">Just in</p>
              <p className="mt-1 font-display text-lg font-semibold text-brand-ink">Latest Stories</p>
              <ul className="mt-4 space-y-3 text-sm text-brand-ink/80">
                {latest.map((a) => (
                  <li key={a.slug}>
                    <Link href={`/articles/${articleKey(a)}`} className="line-clamp-2 py-0.5 font-medium hover:text-brand">
                      {a.title}
                    </Link>
                    <span className="text-xs text-brand-ink/60">{a.date}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null,

          <div key="shortlist" className="rounded-2xl bg-brand-soft p-5">
            <p className="font-display text-lg font-semibold text-brand-ink">Need a shortlist?</p>
            <p className="mt-2 text-sm text-brand-ink/80">
              Free guidance on colleges, fees and exams from a counsellor.
            </p>
            <ActionButton kind="callback"
              className="mt-4 block rounded-lg bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Request a Callback
            </ActionButton>
          </div>,
            ].filter(Boolean),
            column,
            (slot) => <ListingSlotView key={slot.id} slot={slot} compact />,
          )}
        </aside>
      </div>
    </div>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return withSeo("/articles", pageMetadata);
}
