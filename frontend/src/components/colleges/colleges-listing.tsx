import { PreferredSource } from "@/components/preferred-source";
import { randomInt } from "node:crypto";
import { Fragment, Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Eye, Flame, SearchX, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { ListingHero, introOf } from "@/components/colleges/listing-hero";
import { ListingCard } from "@/components/colleges/listing-card";
import { FloatingPromo } from "@/components/colleges/floating-promo";
import { floatingSlot } from "@/lib/slot-layout";
import { PageJump } from "@/components/ui/page-jump";
import { PAGE_TOKEN } from "@/lib/page-token";
import { FilterPanel } from "@/components/colleges/filter-panel";
import { ListingFilters } from "@/components/colleges/listing-filters";
import { ListingSlotView } from "@/components/colleges/listing-slot";
import { Reveal } from "@/components/college/reveal";
import { appliedFilters, simple, toggleHref, type FilterGroup } from "@/components/colleges/filter-utils";
import { getCollegeFacets, getColleges, getListingHeader, getCollectionMeta, getListingSlots, getNavMenuConfig, getRankings, type College, type CollectionMeta, type ListingSlot, type CollegeFacets, type CollegeParams, type RankingList } from "@/lib/api";
import { scopeFromParams } from "@/lib/listing-scope";
import { collegesHref as hrefOf, type Entities, type ListingSlugs } from "@/lib/listing-url";
import { listingLinks } from "@/lib/listing-resolve";
import { getMenuSource, impliedMenuMark, menuSeoFor } from "@/components/colleges-menu-data";
import { badgesFor, listingFaqs, listingIntro, listingTitle } from "@/components/colleges/listing-meta";
import type { RichTextDoc } from "@/lib/rich-text";
import { getDefaultListingHref } from "@/lib/listing-default";

/** The filters a collection presets, as they appear in the colleges address. */
const COLLECTION_FILTER_KEYS = ["stream", "course", "specialisation", "state", "city", "ownership", "level", "credential", "mode", "exam", "approval", "ranking_list"] as const;

/** Anything in the address that narrows the list. With none of these the page has no scope and goes to the default list. */
const SCOPE_PARAMS = [...COLLECTION_FILTER_KEYS, "q", "ranking_max", "fees_min", "fees_max", "min_rating"] as const;

/** A rich-text intro as plain paragraphs. */
function paragraphsOf(doc: RichTextDoc | undefined): string[] {
  if (!doc || !Array.isArray(doc.content)) return [];
  return doc.content
    .map((node) => {
      const block = node as { content?: { text?: string }[] };
      return (block.content ?? []).map((t) => t.text ?? "").join("");
    })
    .filter((p) => p.trim() !== "");
}

/**
 * The filter menus. Location, course, specialisation, mode, exam and approval
 * offer what the directory actually holds; the rest are fixed scales (fee
 * bands, rating steps, levels) that do not come from data.
 */
function filterGroups(f: CollegeFacets, rankingLists: RankingList[], picked: { stream?: string; course?: string; ranking_list?: string; state?: string }): FilterGroup[] {
  // State > City: once a state is picked, the city list holds only its cities.
  const cityStates = f.cityStates;
  const cities = picked.state && cityStates ? f.cities.filter((c) => cityStates[c]?.includes(picked.state as string)) : f.cities;
  // Category > Course > Specialisation: once a parent is chosen, the next list holds only what sits under it.
  const courseStreams = f.courseStreams;
  const specialisationCourses = f.specialisationCourses;
  const courses = picked.stream && courseStreams ? f.courses.filter((c) => courseStreams[c]?.includes(picked.stream as string)) : f.courses;
  const specialisations = !specialisationCourses
    ? f.specialisations
    : picked.course
      ? f.specialisations.filter((s) => specialisationCourses[s]?.includes(picked.course as string))
      : picked.stream
        ? f.specialisations.filter((s) => specialisationCourses[s]?.some((c) => courses.includes(c)))
        : f.specialisations;
  return [
    { id: "category", label: "Category", options: simple("stream", f.streams ?? []), resets: ["course", "specialisation", "ranking_list"] },
    { id: "course", label: "Course", options: simple("course", courses), resets: ["specialisation"] },
    { id: "specialisation", label: "Specialisation", options: simple("specialisation", specialisations) },
    // Picking another state clears the city, which may not be in it.
    { id: "state", label: "State", options: simple("state", f.states ?? []), resets: ["city"] },
    { id: "location", label: "City", options: simple("city", cities) },
    // One option for every ranking list that has colleges in it: picking one shows them, best rank first. Empty lists are left out.
    {
      id: "ranking",
      label: "Ranking",
      // A ranking list belongs to one category, so picking one replaces the category (and what hangs off it).
      resets: ["stream", "course", "specialisation"],
      options: rankingLists.filter((l) => l.entries.length > 0 || l.slug === picked.ranking_list).map((l) => {
        const full = l.name.includes(String(l.year)) ? l.name : `${l.name} ${l.year}`;
        const short = l.shortName?.trim();
        return { label: short || full, detail: short ? full : undefined, params: { ranking_list: l.slug } };
      }),
    },
    { id: "credential", label: "Credential", options: simple("credential", ["Degree", "Diploma", "Doctorate"]) },
    { id: "level", label: "Course Level", options: simple("level", ["UG", "PG", "Doctorate"]) },
    { id: "mode", label: "Mode of Study", options: simple("mode", f.modes) },
    {
      id: "fees",
      label: "Total Fees",
      options: [
        { label: "< 5 Lakh", params: { fees_max: "5" } },
        { label: "5 - 10 Lakh", params: { fees_min: "5", fees_max: "10" } },
        { label: "10 - 20 Lakh", params: { fees_min: "10", fees_max: "20" } },
        { label: "> 20 Lakh", params: { fees_min: "20" } },
      ],
    },
    { id: "ownership", label: "Ownership", options: simple("ownership", ["Private", "Government", "Deemed"]) },
    { id: "exam", label: "Exam accepted", options: simple("exam", f.exams) },
    { id: "approval", label: "Approval", options: simple("approval", f.approvals) },
  ]
    .filter((g) => g.options.length > 0)
    // Ranks belong to a ranking list alone: picking any other filter leaves the list, so its ranks leave the address and the cards.
    .map((g) => (g.id === "ranking" ? g : { ...g, resets: [...new Set([...(g.resets ?? []), "ranking_list"])] }));
}

const NO_FACETS: CollegeFacets = { streams: [], cities: [], states: [], exams: [], approvals: [], modes: [], courses: [], specialisations: [] };

const SORTS = [
  { key: "popularity", label: "Popularity" },
  { key: "rating", label: "Top Rated" },
  { key: "views", label: "Most Viewed" },
];

const num = (v: string | undefined) =>
  v === undefined || v === "" || Number.isNaN(Number(v)) ? undefined : Number(v);

/** The filters and options of the list, as the address gives them (path filters and query string together). */
export type ListingParams = { [key: string]: string | string[] | undefined };

/** The address search engines are told is the page's own: the filters in the path, without the sort, page or seed. */
function canonicalOf(one: (k: string) => string | undefined, ents: Entities, slugs: ListingSlugs): string | undefined {
  const keys = COLLECTION_FILTER_KEYS.filter((k) => one(k));
  if (keys.length === 0) return undefined;
  const search = new URLSearchParams();
  for (const k of keys) search.set(k, one(k) as string);
  const withoutQuery = hrefOf(search, ents, slugs).split("?")[0];
  return withoutQuery === "/colleges" ? undefined : withoutQuery;
}

/** A link in the header menu can carry a page title and description written in Sections → Navigation. */
export async function listingMetadata(params: ListingParams): Promise<Metadata> {
  const one = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : undefined);
  // A collection's own title and description, when the address says it is one.
  const collectionSlug = one("collection");
  const found = collectionSlug ? await getCollectionMeta(collectionSlug).catch(() => null) : null;
  const meta = found && (found.membership === "picked" || COLLECTION_FILTER_KEYS.some((k) => one(k))) ? found : null;
  if (meta) {
    const heading = meta.heading || meta.title;
    return {
      title: meta.seo.metaTitle || heading,
      description: meta.seo.metaDescription || meta.subheading || `Browse ${heading} on fees, placements, rankings and admissions.`,
      alternates: { canonical: meta.seo.canonical || `/${meta.slug}` },
    };
  }
  const { ents, slugs } = await listingLinks();
  const canonical = canonicalOf(one, ents, slugs);
  // Three filters or more is a page few people look for: kept out of search results, its links still followed.
  const robots = COLLECTION_FILTER_KEYS.filter((k) => one(k)).length >= 3 ? { robots: { index: false, follow: true } } : {};
  const alternates = { ...(canonical ? { alternates: { canonical } } : {}), ...robots };
  // With no title set in the admin the tab used to fall through to the root layout's, which still read "CollegeTime".
  // The list's own heading names it instead.
  const { title: heading } = listingTitle({
    q: one("q"), stream: one("stream"), city: one("city"), state: one("state"), course: one("course"), specialisation: one("specialisation"),
    level: one("level"), credential: one("credential"), mode: one("mode"), ownership: one("ownership"),
    exam: one("exam"), approval: one("approval"), ranking_max: num(one("ranking_max")), min_rating: num(one("min_rating")),
  });
  const fallback = { ...alternates, title: `${heading}: Fees, Placements, Rankings & Admissions` };
  const scope = scopeFromParams(one);
  if (!scope) return fallback;
  const config = await getNavMenuConfig().catch(() => null);
  const source = await getMenuSource(config ?? undefined);
  const seo = config && menuSeoFor(config, source, `/colleges?${new URLSearchParams([[scope.slice(0, scope.indexOf("=")), scope.slice(scope.indexOf("=") + 1)]])}`);
  if (!seo) return fallback;
  return { ...fallback, ...(seo.title && { title: seo.title }), ...(seo.description && { description: seo.description }) };
}

/** The colleges list for these filters and options. The address (/colleges or /colleges/<words>) has been settled by the page. */
export async function CollegesListing({ params }: { params: ListingParams }) {
  const str = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : undefined);

  // A collection dresses the page while it still means something: it is hand-picked, or at least one of
  // its filters is still applied. Remove the last filter and the page is the plain list again.
  const collectionSlug = str("collection");
  const found: CollectionMeta | null = collectionSlug ? await getCollectionMeta(collectionSlug).catch(() => null) : null;
  const collection = found && (found.membership === "picked" || COLLECTION_FILTER_KEYS.some((k) => str(k))) ? found : null;

  // There is no list of every college. With no filter left (or none to begin with) the page opens on the
  // default list: the newest NIRF ranking, else another ranking, else the menu's first link.
  if (!collection && !SCOPE_PARAMS.some((k) => str(k))) {
    const to = await getDefaultListingHref();
    if (to) redirect(to);
  }

  // Where a collection sits in the header menu, for the priorities set on its link there.
  const navConfig = collection ? await getNavMenuConfig().catch(() => null) : null;

  const page = num(str("page")) ?? 1;
  // Colleges that share a promoted place take turns: a fresh seed on every visit, and the pages of one visit keep it.
  const seed = num(str("seed")) ?? randomInt(1, 2 ** 31 - 1);
  const sort = str("sort") ?? "popularity";
  const query: CollegeParams = {
    q: str("q"),
    city: str("city"),
    state: str("state"),
    course: str("course"),
    specialisation: str("specialisation"),
    credential: str("credential"),
    stream: str("stream"),
    level: str("level"),
    mode: str("mode"),
    ownership: str("ownership"),
    exam: str("exam"),
    approval: str("approval"),
    ranking_max: num(str("ranking_max")),
    ranking_list: str("ranking_list"),
    fees_min: num(str("fees_min")),
    fees_max: num(str("fees_max")),
    min_rating: num(str("min_rating")),
    collection: collection ? collection.slug : undefined,
    // A header-menu link can leave some institutes out and put some first. The list is that link when its filters say so.
    menu: collection || COLLECTION_FILTER_KEYS.some((k) => str(k)) ? impliedMenuMark(str, navConfig, collection?.slug) : undefined,
  };

  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (typeof v === "string") search.set(k, v);
  // The filters the address carries in its path, which the filter column cannot see in the query string.
  const pathFilters: Record<string, string> = {};
  for (const [k, v] of search) if (COLLECTION_FILTER_KEYS.some((key) => key === k)) pathFilters[k] = v;

  let colleges: Awaited<ReturnType<typeof getColleges>>["data"] = [];
  let meta = { total: 0, page: 1, limit: PAGE_SIZE, pages: 1 };

  /*
    A page of the list is PAGE_SIZE colleges, asked for in two halves (the API's pages of HALF): the first half is in
    the first part of the response, so the visitor sees colleges at once, and the second half streams in under it a
    moment later, with placeholder tiles holding its place until then. Both are in the page's HTML in the end, so
    search engines see all of them. The seed keeps one order across the two requests.
  */
  const restPromise = getColleges({ page: page * 2, limit: HALF, sort, seed, ...query }).catch(() => null);

  // The filter menu is secondary: if its request fails the listing still renders.
  const [list, facets, header, rankingLists, slots, links] = await Promise.all([
    getColleges({ page: page * 2 - 1, limit: HALF, sort, seed, ...query }).catch(() => null),
    getCollegeFacets().catch(() => NO_FACETS),
    getListingHeader("colleges", scopeFromParams(str)).catch(() => null),
    getRankings().catch(() => [] as RankingList[]),
    getListingSlots("colleges", scopeFromParams(str)).catch(() => null),
    listingLinks(),
  ]);
  const collegesHref = (search: URLSearchParams) => hrefOf(search, links.ents, links.slugs);
  const slotList = slots?.slots ?? [];
  const groups = filterGroups(facets, rankingLists, { stream: query.stream, course: query.course, ranking_list: query.ranking_list, state: query.state });
  const pickedList = rankingLists.find((l) => l.slug === query.ranking_list);
  const applied = appliedFilters(collegesHref, groups, search);
  if (list) {
    colleges = list.data;
    // The API counted pages of HALF; the list's pages are PAGE_SIZE.
    meta = { total: list.meta.total, page, limit: PAGE_SIZE, pages: Math.max(1, Math.ceil(list.meta.total / PAGE_SIZE)) };
  }
  // How many colleges this page holds in all, the streamed half included.
  const onPage = Math.max(0, Math.min(PAGE_SIZE, meta.total - (page - 1) * PAGE_SIZE));

  const { title: autoTitle, filtered } = listingTitle({
    q: query.q, stream: query.stream, city: query.city, state: query.state, course: query.course, specialisation: query.specialisation,
    level: query.level, credential: query.credential, mode: query.mode, ownership: query.ownership,
    exam: query.exam, approval: query.approval, ranking_max: query.ranking_max, ranking_list_name: pickedList?.name, min_rating: query.min_rating,
  });
  // A heading the admin wrote applies to the page it was written for: a selection's own header on
  // that selection alone, the page's on the unfiltered page.
  const written = header?.title && (scopeFromParams(str) ? header.custom && applied.length === 1 : !filtered) ? header.title : "";
  // A collection names its own page; its heading stands while visitors narrow it further.
  const title = collection ? collection.heading || collection.title : written || autoTitle;
  const badgeOf = badgesFor();
  const badgeCounts = colleges.reduce(
    (n, c) => {
      const b = badgeOf(c);
      return { featured: n.featured + +b.featured, topRated: n.topRated + +b.topRated, mostViewed: n.mostViewed + +b.mostViewed };
    },
    { featured: 0, topRated: 0, mostViewed: 0 },
  );
  const collectionFaqs = collection?.seo.faqs ?? [];
  const faqs = [...collectionFaqs, ...listingFaqs(title, colleges, meta.total).filter((f) => !collectionFaqs.some((c) => c.question === f.question))];

  const collectionIntro = paragraphsOf(collection?.seo.intro);
  const intro = collectionIntro.length > 0 ? collectionIntro : introOf(header, listingIntro(title, colleges, meta.total));
  // The author the collection names, else the one set for the colleges page.
  const author = collection?.author.name && header ? { ...header, name: collection.author.name, role: collection.author.role, photo: collection.author.photo } : collection?.author.name ? { name: collection.author.name, role: collection.author.role, photo: collection.author.photo, intro: "", title: "" } : header;
  // The last thing narrowing the list stays: its chip has no remove button.
  const scopeCount = applied.length + (collection ? 1 : 0) + (["q", "ranking_max", "min_rating"] as const).filter((k) => str(k)).length;
  const lastOne = scopeCount <= 1;
  // The chip that ends the collection: the filters stay, its header and picked list go.
  const withoutCollection = (() => {
    const next = new URLSearchParams(search.toString());
    next.delete("collection");
    next.delete("page");
    return collegesHref(next);
  })();

  const pageHref = (p: number) => {
    const next = new URLSearchParams(search.toString());
    next.set("page", String(p));
    next.set("seed", String(seed));
    return collegesHref(next);
  };

  /** One-tap chips for a filter group: the same URLs the sidebar produces, so they keep the other filters. */
  const chipsFor = (groupId: string, limit: number) => {
    const group = groups.find((g) => g.id === groupId);
    if (!group) return [];
    return group.options.slice(0, limit).map((o) => ({ label: o.label, href: toggleHref(collegesHref, search, group, o) }));
  };

  /**
   * What goes between the colleges: the banners, filter strips and ads set in the admin's Banners &
   * ads. Each slot is shown after `after` colleges on the page, and again every `every` more. It is
   * never placed after the last college, so the list does not end on an advertisement.
   */
  const between = new Map<number, ListingSlot[]>();
  for (const slot of slotList) {
    if (!slot.enabled || slot.placement === "floating") continue;
    for (let at = slot.after; at < onPage; at += slot.every || onPage) {
      between.set(at, [...(between.get(at) ?? []), slot]);
    }
  }
  // A poster set to float sits in the corner of the screen; one at a time, the first ticked.
  const floating = floatingSlot(slotList);
  return (
    <div className="mx-auto max-w-[96rem] px-4 py-5 sm:px-6 lg:px-8">
      {floating && <FloatingPromo key={floating.id} slot={floating} />}
      <ListingHero
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Colleges", href: filtered || collection ? "/colleges" : undefined },
          ...(filtered || collection ? [{ label: title }] : []),
        ]}
        title={title}
        countLabel={`${meta.total} Results`}
        intro={intro}
        author={author}
      />
      {collection?.subheading && <p className="mt-2 text-sm text-ink-soft">{collection.subheading}</p>}

      {/* Filter bar: applied filters on the left, badge legend on the right */}
      <div className="mt-3 flex flex-col gap-3 border-b border-line pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 pr-2 text-sm font-medium text-ink">
            <SlidersHorizontal className="h-4 w-4 text-brand" />
            Filters
          </span>
          {collection &&
            (lastOne ? (
              <span className="inline-flex items-center rounded-lg bg-brand-soft px-3 py-1.5 text-sm font-medium text-brand-ink">Collection: {collection.title}</span>
            ) : (
              <Link
                href={withoutCollection}
                scroll={false}
                aria-label={`Leave the ${collection.title} collection`}
                className="inline-flex items-center gap-2 rounded-lg bg-brand-soft px-3 py-1.5 text-sm font-medium text-brand-ink transition hover:bg-brand hover:text-white"
              >
                Collection: {collection.title}
                <X className="h-3.5 w-3.5" />
              </Link>
            ))}
          {applied.map((f) =>
            lastOne ? (
              <span key={f.id} className="inline-flex items-center rounded-lg bg-bg-alt px-3 py-1.5 text-sm text-ink-soft">{f.label}</span>
            ) : (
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
            ),
          )}
          {applied.length === 0 && !collection && <span className="text-sm text-ink-faint">None applied</span>}
          {applied.length > 1 && (
            <Link href="/colleges" className="text-sm font-medium text-brand hover:underline">
              Clear all
            </Link>
          )}
        </div>
        <ul className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <li className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1 text-gold"><Sparkles className="h-4 w-4" aria-hidden="true" />Featured ({badgeCounts.featured})</li>
          <li className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-brand-ink"><Flame className="h-4 w-4" aria-hidden="true" />Top rated ({badgeCounts.topRated})</li>
          <li className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-emerald-700"><Eye className="h-4 w-4" aria-hidden="true" />Most viewed ({badgeCounts.mostViewed})</li>
        </ul>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="filter-scroll lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto lg:pr-1">
          <FilterPanel applied={applied.length}>
            <ListingFilters groups={groups} sorts={SORTS} sort={sort} entities={links.list} slugs={links.slugs} pathFilters={pathFilters} />
          </FilterPanel>
        </aside>

        <div className="min-w-0">
          <div className="mb-3 flex justify-end">
            <PreferredSource />
          </div>
          <div className="space-y-5">
            <CardRun
              colleges={colleges}
              from={0}
              serialBase={(page - 1) * PAGE_SIZE}
              render={(college, i) => (
                <Fragment key={college.slug}>
                  <Reveal amount={0.12}>
                    <ListingCard college={college} badges={badgeOf(college)} selectedRanking={query.ranking_list} serial={i} />
                  </Reveal>
                </Fragment>
              )}
              after={(n) =>
                between.get(n)?.map((slot) => (
                  <Reveal key={slot.id} amount={0.2}>
                    <ListingSlotView slot={slot} chips={slot.type === "filter" ? chipsFor(slot.group, slot.limit) : []} />
                  </Reveal>
                ))
              }
            />
            {onPage > colleges.length && colleges.length === HALF && (
              <Suspense fallback={<CardSkeletons count={onPage - HALF} />}>
                <RestOfPage
                  promise={restPromise}
                  from={HALF}
                  serialBase={(page - 1) * PAGE_SIZE}
                  render={(college, i) => (
                    <Fragment key={college.slug}>
                      <ListingCard college={college} badges={badgeOf(college)} selectedRanking={query.ranking_list} serial={i} />
                    </Fragment>
                  )}
                  after={(n) =>
                    between.get(n)?.map((slot) => (
                      <ListingSlotView key={slot.id} slot={slot} chips={slot.type === "filter" ? chipsFor(slot.group, slot.limit) : []} />
                    ))
                  }
                />
              </Suspense>
            )}
            {colleges.length === 0 && (
              <div className="rounded-2xl border border-dashed border-line bg-bg-alt px-6 py-14 text-center">
                <SearchX className="tcp-float mx-auto h-12 w-12 text-brand/60" aria-hidden="true" />
                <p className="mt-4 font-display text-xl font-bold text-ink">Hmm, nothing here.</p>
                <p className="mx-auto mt-1 max-w-md text-base text-ink-soft">
                  Even our best detective found no colleges for those filters. Loosen one and try again?
                </p>
                <Link
                  href="/colleges"
                  className="tcp-wiggle mt-5 inline-block rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-dark"
                >
                  Clear filters
                </Link>
              </div>
            )}
          </div>

          {/* Crawlable pagination. Phones: Prev, the current page in a box to type another into, Next. Wider screens:
              the page numbers around the current one as well. */}
          {meta.pages > 1 && (
            <nav aria-label="Pagination" className="mt-10 flex flex-wrap items-center justify-center gap-2 text-base">
              <span className="mr-1 hidden text-sm text-ink-soft sm:inline">More colleges this way:</span>
              {page > 1 ? (
                <Link
                  href={pageHref(page - 1)}
                  rel="prev"
                  className="inline-flex h-10 items-center rounded-full border border-line px-4 font-semibold text-ink-soft transition hover:-translate-y-0.5 hover:border-brand hover:text-brand"
                >
                  &larr; Prev
                </Link>
              ) : (
                <span aria-disabled="true" className="inline-flex h-10 items-center rounded-full border border-line px-4 font-semibold text-ink-faint opacity-50 sm:hidden">
                  &larr; Prev
                </span>
              )}
              <PageJump key={page} page={page} pages={meta.pages} hrefTemplate={pageHref(Number(PAGE_TOKEN))} className="sm:hidden" />
              {pageWindow(page, meta.pages).map((p) => (
                <Link
                  key={p}
                  href={pageHref(p)}
                  aria-current={p === page ? "page" : undefined}
                  className={`hidden h-10 min-w-10 place-items-center rounded-full border px-3 font-semibold transition hover:-translate-y-0.5 sm:grid ${
                    p === page ? "border-brand bg-brand text-white shadow-sm" : "border-line text-ink-soft hover:border-brand hover:text-brand"
                  }`}
                >
                  {p}
                </Link>
              ))}
              {page < meta.pages ? (
                <Link
                  href={pageHref(page + 1)}
                  rel="next"
                  className="inline-flex h-10 items-center rounded-full border border-brand px-4 font-semibold text-brand transition hover:-translate-y-0.5 hover:bg-brand hover:text-white sm:px-5"
                >
                  Next<span className="hidden sm:inline">&nbsp;page</span>&nbsp;&rarr;
                </Link>
              ) : (
                <span aria-disabled="true" className="inline-flex h-10 items-center rounded-full border border-line px-4 font-semibold text-ink-faint opacity-50 sm:hidden">
                  Next &rarr;
                </span>
              )}
            </nav>
          )}
        </div>
      </div>

      {/* FAQs, answered from the colleges listed above */}
      {faqs.length > 0 && (
        <section className="mt-16">
          <h2 className="font-display text-2xl font-bold text-ink">FAQs</h2>
          <div className="mt-6 space-y-3">
            {faqs.map((faq) => (
              <details key={faq.question} className="group rounded-xl border border-line bg-surface px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between font-medium text-ink">
                  {faq.question}
                  <span className="text-ink-faint transition group-open:rotate-180">⌄</span>
                </summary>
                <p className="mt-3 text-sm text-ink-soft">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** Up to five page numbers with the current one among them: 1-5 at the start, the last five at the end, else two either side. */
function pageWindow(page: number, pages: number): number[] {
  const size = Math.min(5, pages);
  const first = Math.min(Math.max(1, page - 2), pages - size + 1);
  return Array.from({ length: size }, (_, i) => first + i);
}

/** Colleges on one page of the list, and the half of them that comes in the first part of the response. */
const PAGE_SIZE = 20;
const HALF = PAGE_SIZE / 2;

type CardRender = (college: College, serial: number) => ReactNode;

/**
 * A run of college cards with the banners, strips and ads that go after them. `from` is how many cards of the page
 * come before the run (0 for the first half), so a slot placed "after 12" lands in the right half.
 */
function CardRun({ colleges, from, serialBase, render, after }: { colleges: College[]; from: number; serialBase: number; render: CardRender; after: (n: number) => ReactNode }) {
  return (
    <>
      {colleges.map((college, i) => (
        <Fragment key={college.slug}>
          {render(college, serialBase + from + i + 1)}
          {after(from + i + 1)}
        </Fragment>
      ))}
    </>
  );
}

/** The second half of the page, streamed in once its request answers. */
async function RestOfPage({ promise, ...run }: { promise: Promise<{ data: College[] } | null>; from: number; serialBase: number; render: CardRender; after: (n: number) => ReactNode }) {
  const rest = await promise;
  return <CardRun colleges={rest?.data ?? []} {...run} />;
}

/** Grey tiles the shape of a college card, holding the place of cards still on their way. */
function CardSkeletons({ count }: { count: number }) {
  return (
    <div role="status" aria-label="Loading more colleges" className="space-y-5">
      {Array.from({ length: Math.min(count, 4) }, (_, i) => (
        <div key={i} aria-hidden="true" className="animate-pulse rounded-2xl border border-line bg-surface p-5">
          <div className="flex gap-4">
            <div className="h-16 w-16 shrink-0 rounded-xl bg-bg-alt" />
            <div className="flex-1 space-y-2.5 pt-1">
              <div className="h-4 w-2/3 rounded bg-bg-alt" />
              <div className="h-3 w-1/3 rounded bg-line-soft" />
              <div className="h-3 w-1/2 rounded bg-line-soft" />
            </div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2.5 md:grid-cols-4">
            {Array.from({ length: 4 }, (_, j) => (
              <div key={j} className="h-16 rounded-xl bg-bg-alt" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
