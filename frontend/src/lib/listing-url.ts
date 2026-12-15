/**
 * The address of a colleges list, after Collegedunia's: the filters are words in the path, all lowercase, with no
 * punctuation.
 *
 *   /colleges/top-mba-colleges                          course MBA
 *   /colleges/top-colleges-in-bengaluru                 city Bengaluru
 *   /colleges/top-private-ug-btech-colleges-accepting-jee-main-in-pune
 *
 * The words come in a fixed order, so one list has one address:
 *
 *   top - ownership level mode category course specialisation - colleges - accepting <exam> - in <city> - ranked <list>
 *
 * A selection in the colleges menu (a course, a city, an exam...) can be given an address of its own in Header
 * management: /colleges/best-mba-colleges instead of /colleges/top-mba-colleges. Those are `ListingSlugs`, scope ->
 * slug. Only a list narrowed by that one selection uses it; with a second filter added, the words above are used.
 *
 * Anything else that narrows or arranges the list (fees, rating, search, collection, sort, page) stays in the query
 * string. Old addresses with every filter in the query string ("/colleges?course=MBA") are sent here for good.
 *
 * Building an address needs only the words of the values. Reading one back needs the values the site holds (the
 * courses, cities and exams), so it is matched against those; see lib/listing-resolve.ts. No server code in here: the
 * filter column (a client component) builds its links with this too.
 */

/** Lowercase letters, digits and single dashes: "B.Tech" is "btech", "Delhi NCR" is "delhi-ncr", "A & B" is "a-and-b". */
export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[.'’`]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** The filters written before "colleges", in this order. */
export const LEAD_KEYS = ["ownership", "level", "mode", "stream", "course", "specialisation"] as const;
/** Every filter that can be a word in the path. */
export const PATH_KEYS = [...LEAD_KEYS, "exam", "city", "ranking_list"] as const;
export type PathKey = (typeof PATH_KEYS)[number];

const isPathKey = (key: string): key is PathKey => (PATH_KEYS as readonly string[]).includes(key);

/** The path word for a filter value, or "" when it has none (a value with no letters or digits stays in the query). */
const word = (value: string | undefined) => (value ? slugify(value) : "");

/** The last part of the address for these filters ("top-mba-colleges"), or null when none of them goes in the path. */
export function listingSlug(filters: Partial<Record<string, string>>): string | null {
  const lead = LEAD_KEYS.map((k) => word(filters[k])).filter(Boolean);
  const exam = word(filters.exam);
  const city = word(filters.city);
  const list = word(filters.ranking_list);
  if (lead.length === 0 && !exam && !city && !list) return null;
  const tail = ["colleges", exam && `accepting-${exam}`, city && `in-${city}`, list && `ranked-${list}`].filter(Boolean).join("-");
  return ["top", ...lead, tail].join("-");
}

/** The addresses the admin gave to selections: scope ("course=MBA") -> slug ("best-mba-colleges"). */
export type ListingSlugs = Record<string, string>;

/** The scope a single filter stands for: "course=MBA". */
export const scopeOf = (key: string, value: string) => `${key}=${value}`;

/** The address the admin gave to this list, when it is exactly one selection that has one. */
function chosenSlug(path: Partial<Record<PathKey, string>>, slugs: ListingSlugs | undefined): string | null {
  if (!slugs) return null;
  const entries = Object.entries(path);
  if (entries.length !== 1) return null;
  const [key, value] = entries[0];
  return slugs[scopeOf(key, value as string)] ?? null;
}

/** Splits a query string into the filters that go in the path and everything else. The first value of a filter wins. */
export function splitFilters(search: URLSearchParams): { path: Partial<Record<PathKey, string>>; rest: URLSearchParams } {
  const path: Partial<Record<PathKey, string>> = {};
  const rest = new URLSearchParams();
  for (const [key, value] of search) {
    if (isPathKey(key) && !path[key] && word(value)) path[key] = value;
    else rest.append(key, value);
  }
  return { path, rest };
}

/** The address of the colleges list for these filters: the path ones as words, the rest as the query string. */
export function collegesHref(search: URLSearchParams, slugs?: ListingSlugs): string {
  const { path, rest } = splitFilters(search);
  const slug = chosenSlug(path, slugs) ?? listingSlug(path);
  const base = slug ? `/colleges/${slug}` : "/colleges";
  const qs = rest.toString();
  return qs ? `${base}?${qs}` : base;
}

/** An old-style link ("/colleges?course=MBA&menu=x") as its clean address; any other link comes back unchanged. */
export function canonicalCollegesHref(href: string, slugs?: ListingSlugs): string {
  const prefix = "/colleges?";
  if (!href.startsWith(prefix)) return href;
  return collegesHref(new URLSearchParams(href.slice(prefix.length)), slugs);
}

/** The values each filter can have, for reading an address back. */
export type ListingDict = Partial<Record<PathKey, string[]>>;

type Step = { key: PathKey; prefix: string } | { key: null };

// "colleges" sits between the lead filters and the ones after it.
const STEPS: Step[] = [
  ...LEAD_KEYS.map((key): Step => ({ key, prefix: "" })),
  { key: null },
  { key: "exam", prefix: "accepting" },
  { key: "city", prefix: "in" },
  { key: "ranking_list", prefix: "ranked" },
];

/**
 * The filters an address stands for ("top-mba-colleges-in-pune" is course MBA and city Pune), or null when it is not
 * one. Matched word by word against the values the site holds; the address must be the one that those filters build
 * (so the same list never has two readings).
 */
export function parseListingSlug(slug: string, dict: ListingDict): Partial<Record<PathKey, string>> | null {
  const tokens = slug.split("-");
  if (tokens[0] !== "top") return null;

  // Longest value first, so "computer-science" is tried before "computer".
  const phrases = new Map<PathKey, { value: string; words: string[] }[]>();
  for (const key of PATH_KEYS) {
    const list = (dict[key] ?? [])
      .map((value) => ({ value, words: word(value).split("-") }))
      .filter((p) => p.words[0] !== "")
      .sort((a, b) => b.words.length - a.words.length);
    phrases.set(key, list);
  }

  const startsWith = (at: number, words: string[]) => words.every((w, i) => tokens[at + i] === w);

  const walk = (at: number, step: number, found: Partial<Record<PathKey, string>>): Partial<Record<PathKey, string>> | null => {
    if (step === STEPS.length) return at === tokens.length ? found : null;
    const s = STEPS[step];
    if (s.key === null) return tokens[at] === "colleges" ? walk(at + 1, step + 1, found) : null;
    const lead = s.prefix ? [s.prefix] : [];
    for (const p of phrases.get(s.key) ?? []) {
      const all = [...lead, ...p.words];
      // The filters after "colleges" are joined to it with a dash; the ones before it are not.
      if (startsWith(at, all)) {
        const hit = walk(at + all.length, step + 1, { ...found, [s.key]: p.value });
        if (hit) return hit;
      }
    }
    return walk(at, step + 1, found);
  };

  const found = walk(1, 0, {});
  if (!found || Object.keys(found).length === 0) return null;
  return listingSlug(found) === slug ? found : null;
}
