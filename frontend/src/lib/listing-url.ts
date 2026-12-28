/**
 * The address of a colleges list, after Collegedunia's, with a number in every segment so a word can be renamed
 * without breaking the page.
 *
 *   /mba-c3                       course MBA
 *   /mba-c3/finance-sp7           ... in Finance
 *   /top-mba-finance-pune-c3-sp7-ct12   ... in Pune (with a city, one segment carries every id)
 *   /mba-c3/cat-ex5?tc=2&sort=fees_asc
 *
 * A segment is `<words>-<code><id>`: the code says what kind of option it is (c course, sm stream, sp
 * specialisation, ct city, st state, ex exam, tc ownership, pm mode, ag ranking list, ap approval, lv level, cr credential)
 * and the id is that option's number (backend: filter_entities). Only the code and the id are read back; the words are
 * for people and search engines, so a stale or wrong one is sent for good to the current address.
 *
 * One selection has one address. The path takes, in this order, at most:
 *   1. the root: the course, else the stream;
 *   2. one subject: specialisation, exam, ownership, mode, ranking list, approval, level, credential (first present);
 *   3. the place: the city, else the state (/top-mba-maharashtra-c3-st4). It joins a subject in the path only for
 *      specialisation, ownership and ranking list. With a city picked, the state goes in the query string.
 * Every other selection goes in the query string as `<code>=<id>`, keys in alphabetical order, with the options that
 * are not filters (sort, page, seed, search text...) beside them.
 *
 * Pure code, with no server imports: the filter column (a client component) builds its links with it too.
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

/** What a filter is called in the list's filters ("course") and what its type code is ("c"). */
export const CODE_OF_KEY = {
  course: "c", stream: "sm", specialisation: "sp", city: "ct", state: "st", exam: "ex", ownership: "tc",
  mode: "pm", ranking_list: "ag", approval: "ap", level: "lv", credential: "cr",
} as const;
export type FilterKey = keyof typeof CODE_OF_KEY;
export const FILTER_KEYS = Object.keys(CODE_OF_KEY) as FilterKey[];
const KEY_OF_CODE: Record<string, FilterKey> = Object.fromEntries(FILTER_KEYS.map((k) => [CODE_OF_KEY[k], k]));

const isFilterKey = (key: string): key is FilterKey => key in CODE_OF_KEY;

/** One option of a filter, as the API numbers it (GET /colleges/filter-entities). */
export type Entity = { id: number; code: string; key: FilterKey; value: string; label: string; /** Courses marked similar to this course: their names join its address words. */ similar?: string[] };

/** The options looked up both ways. Built once from the plain list, which is what crosses to a client component. */
export type Entities = { byValue: Map<string, Entity>; byCode: Map<string, Entity> };

export function makeEntities(list: Entity[]): Entities {
  const byValue = new Map<string, Entity>();
  const byCode = new Map<string, Entity>();
  for (const e of list) {
    byValue.set(`${e.key}=${e.value}`, e);
    byCode.set(`${e.code}${e.id}`, e);
  }
  return { byValue, byCode };
}

/** The addresses the admin gave to selections: scope ("course=MBA") -> words ("best-mba-colleges"). */
export type ListingSlugs = Record<string, string>;

/** The words in front of an option's code: the admin's own, else made from its name. */
export function segmentWords(key: FilterKey, label: string, custom?: string, similar: string[] = []): string {
  if (custom) return custom;
  // A course with similar courses names them all: "mba-pgdm-bba".
  const names = key === "course" ? [label, ...similar] : [label];
  return slugify(names.join(" ")) || "all";
}

const wordsOf = (e: Entity, slugs?: ListingSlugs) => segmentWords(e.key, e.label, slugs?.[`${e.key}=${e.value}`], e.similar);
const segmentOf = (e: Entity, slugs?: ListingSlugs) => `${wordsOf(e, slugs)}-${e.code}${e.id}`;

/**
 * With a city, everything in the path becomes one segment, as on Collegedunia ("top-mba-colleges-in-chennai"), kept
 * short: the words of what came before, then the city, then every id: /top-mba-chennai-c5-ct17, or with a ranking list
 * /top-nirf-management-rankings-2026-chennai-ag50-ct17. The words are only for people; the ids decide.
 */
function locationSegment(city: Entity, before: Entity[], slugs?: ListingSlugs): string {
  // The words of what came before, without a "top-" in front or a "-colleges" behind (an admin's own words may have them).
  const context = before.map((e) => wordsOf(e, slugs).replace(/^top-/, "").replace(/-colleges$/, ""));
  const ids = [...before, city].map((e) => `${e.code}${e.id}`).join("-");
  return `${["top", ...context, wordsOf(city, slugs)].join("-")}-${ids}`;
}

const SUBJECT_ORDER: FilterKey[] = ["specialisation", "exam", "ownership", "mode", "ranking_list", "approval", "level", "credential"];
/** The subjects that share a path with the city. */
const WITH_CITY: FilterKey[] = ["specialisation", "ownership", "ranking_list"];

/** The filters in a query string, whether written by name (course=MBA) or by number (c=3). Names win; the first value wins. */
export function filtersOf(search: URLSearchParams, ents?: Entities): { filters: Partial<Record<FilterKey, string>>; rest: URLSearchParams } {
  const filters: Partial<Record<FilterKey, string>> = {};
  const rest = new URLSearchParams();
  const coded: [FilterKey, string][] = [];
  for (const [k, v] of search) {
    if (isFilterKey(k) && v) {
      if (!filters[k]) filters[k] = v;
    } else if (k in KEY_OF_CODE && /^\d+$/.test(v) && ents) {
      const e = ents.byCode.get(`${k}${v}`);
      if (e) coded.push([e.key, e.value]);
      else rest.append(k, v);
    } else {
      rest.append(k, v);
    }
  }
  for (const [k, v] of coded) if (!filters[k]) filters[k] = v;
  return { filters, rest };
}

/** The address of the colleges list for these filters and options. Without the options' numbers it is the plain query form. */
export function collegesHref(search: URLSearchParams, ents?: Entities, slugs?: ListingSlugs): string {
  const { filters, rest } = filtersOf(search, ents);
  const query = new URLSearchParams();
  const path: string[] = [];
  const queryFilters: [string, string][] = [];

  const take = (key: FilterKey): Entity | null => {
    const value = filters[key];
    return value ? ents?.byValue.get(`${key}=${value}`) ?? null : null;
  };
  const unnumbered = (key: FilterKey) => !!filters[key] && !take(key);

  if (ents) {
    const root = take("course") ?? (filters.course ? null : take("stream"));
    // A course sits in one stream, so the stream beside it adds nothing to the address.
    if (filters.course) delete filters.stream;
    const subjectKey = SUBJECT_ORDER.find((k) => take(k));
    // The place is the city, else the state. It always takes the last place in the path; the subject stays beside it
    // only when the pair has an address.
    const city = take("city") ?? take("state");
    const subjectInPath = !!subjectKey && (!city || WITH_CITY.includes(subjectKey));
    const inPath = new Set<string>();
    const subject = subjectKey && subjectInPath ? take(subjectKey) : null;
    const before = [root, subject].filter((e): e is Entity => !!e);
    if (root) inPath.add(root.key);
    if (subject) inPath.add(subject.key);
    if (city) {
      path.push(locationSegment(city, before, slugs));
      inPath.add(city.key);
    } else {
      for (const e of before) path.push(segmentOf(e, slugs));
    }
    for (const key of FILTER_KEYS) {
      const e = take(key);
      if (e && !inPath.has(key)) queryFilters.push([e.code, String(e.id)]);
    }
  }
  // Options the site holds no number for stay under their own name, so the list still opens.
  for (const key of FILTER_KEYS) if (!ents || unnumbered(key)) queryFilters.push([key, filters[key] as string]);
  for (const [k, v] of queryFilters.filter(([, v]) => v)) query.append(k, v);
  for (const [k, v] of rest) query.append(k, v);
  // Alphabetical, so one selection has one query string.
  const sorted = [...query].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const qs = new URLSearchParams(sorted).toString();
  const base = path.length > 0 ? `/${path.join("/")}` : "/colleges";
  return qs ? `${base}?${qs}` : base;
}

/** The address that was asked for, written the way `collegesHref` writes one (query keys in order), to compare the two. */
export function askedHref(path: string, query: Record<string, string | string[] | undefined>): string {
  const asked: [string, string][] = [];
  for (const [k, v] of Object.entries(query)) if (typeof v === "string") asked.push([k, v]);
  const qs = new URLSearchParams(asked.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))).toString();
  return qs ? `${path}?${qs}` : path;
}

/** An old-style link ("/colleges?course=MBA&menu=x") as its numbered address; any other link comes back unchanged. */
export function canonicalCollegesHref(href: string, ents?: Entities, slugs?: ListingSlugs): string {
  const prefix = "/colleges?";
  if (!ents || !href.startsWith(prefix)) return href;
  const search = new URLSearchParams(href.slice(prefix.length));
  // A collection's link opens at the collection's own slug: /mba-colleges-in-pune.
  const collection = search.get("collection");
  if (collection && /^[a-z0-9-]+$/.test(collection)) return `/${collection}`;
  return collegesHref(search, ents, slugs);
}

// Longest codes first, so "sm" is not read as a course "c" with something after it.
const IDS = /^[a-z0-9-]+?((?:-(?:sm|sp|st|ct|ex|tc|pm|ag|ap|lv|cr|c)\d+)+)$/;

/**
 * The filters a path stands for, or null when it is not a list address (a segment that is not `<words>-<code><id>...`,
 * a number the site does not hold, a number of another kind, or the same kind twice). The words are ignored.
 */
export function parseListingPath(segments: string[], ents: Entities): Partial<Record<FilterKey, string>> | null {
  const filters: Partial<Record<FilterKey, string>> = {};
  if (segments.length === 0) return null;
  for (const raw of segments) {
    const m = IDS.exec(raw.toLowerCase());
    if (!m) return null;
    for (const token of m[1].slice(1).split("-")) {
      const code = /^[a-z]+/.exec(token)![0];
      const e = ents.byCode.get(`${code}${Number(token.slice(code.length))}`);
      if (!e || filters[e.key]) return null;
      filters[e.key] = e.value;
    }
  }
  return filters;
}
