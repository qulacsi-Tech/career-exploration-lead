import { cache } from "react";
import { getFilterEntities, getListingSlugs } from "@/lib/api";
import { filtersOf, makeEntities, parseListingPath, type Entity, type ListingSlugs } from "@/lib/listing-url";

/** The numbered options of the colleges list's filters. Empty when the API cannot be reached: addresses then stay in the query form. */
export const listingEntities = cache(async (): Promise<Entity[]> => (await getFilterEntities().catch(() => [])) as Entity[]);

/** The addresses the admin gave to selections. Empty when there are none, or they cannot be read. */
export const listingSlugs = cache(async (): Promise<ListingSlugs> => getListingSlugs().catch((): ListingSlugs => ({})));

/** Everything a server component needs to build the list's addresses. */
export async function listingLinks() {
  const [list, slugs] = await Promise.all([listingEntities(), listingSlugs()]);
  return { list, ents: makeEntities(list), slugs };
}

/** The filters an address stands for (see parseListingPath), or null when it is not a list. */
export async function resolveListingPath(segments: string[]) {
  return parseListingPath(segments, makeEntities(await listingEntities()));
}

/**
 * The list's filters and options from an address: the filters in the path, and the query string with any filter in it
 * by number (?tc=2) turned into the name the list reads (ownership). The path wins over the query.
 */
export async function paramsOfAddress(
  path: Record<string, string | undefined>,
  query: Record<string, string | string[] | undefined>,
): Promise<Record<string, string | string[] | undefined>> {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (typeof v === "string") search.set(k, v);
  const { filters, rest } = filtersOf(search, makeEntities(await listingEntities()));
  const out: Record<string, string | string[] | undefined> = { ...query };
  for (const k of Object.keys(out)) if (!rest.has(k)) delete out[k];
  return { ...out, ...filters, ...path };
}
