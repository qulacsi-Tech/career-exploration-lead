import { getCollegeFacets, getListingSlugs, getRankings } from "@/lib/api";
import { parseListingSlug, type ListingDict, type ListingSlugs, type PathKey } from "@/lib/listing-url";

/** The values each filter can have on this site: what an address is read back against. */
async function listingDict(): Promise<ListingDict> {
  const [facets, lists] = await Promise.all([getCollegeFacets().catch(() => null), getRankings().catch(() => [])]);
  return {
    ownership: ["Private", "Government", "Deemed"],
    level: ["UG", "PG", "Doctorate"],
    mode: facets?.modes ?? [],
    stream: facets?.streams ?? [],
    course: facets?.courses ?? [],
    specialisation: facets?.specialisations ?? [],
    exam: facets?.exams ?? [],
    city: facets?.cities ?? [],
    ranking_list: lists.map((l) => l.slug),
  };
}

/** The addresses the admin gave to selections. Empty when there are none, or they cannot be read. */
export async function listingSlugs(): Promise<ListingSlugs> {
  return getListingSlugs().catch((): ListingSlugs => ({}));
}

/**
 * The filters the last part of a /colleges/<...> address stands for, or null when it is not a list (a collection's old
 * address, say). An address the admin gave to a selection is that selection; any other is read from its words.
 */
export async function resolveListingSlug(slug: string): Promise<Partial<Record<PathKey, string>> | null> {
  const lower = slug.toLowerCase();
  const chosen = Object.entries(await listingSlugs()).find(([, value]) => value === lower);
  if (chosen) {
    const at = chosen[0].indexOf("=");
    return { [chosen[0].slice(0, at)]: chosen[0].slice(at + 1) } as Partial<Record<PathKey, string>>;
  }
  return parseListingSlug(lower, await listingDict());
}
