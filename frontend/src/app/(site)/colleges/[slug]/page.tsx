import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { ApiError, getCollectionMeta } from "@/lib/api";
import { CollegesListing, listingMetadata, type ListingParams } from "@/components/colleges/colleges-listing";
import { listingSlugs, resolveListingSlug } from "@/lib/listing-resolve";
import { canonicalCollegesHref, collegesHref } from "@/lib/listing-url";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<ListingParams> };

/** The list's filters as the address gives them: the ones in the path, and any also left in the query string (the path wins). */
function merged(path: Record<string, string | undefined>, query: ListingParams): ListingParams {
  return { ...query, ...path };
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const filters = await resolveListingSlug((await params).slug);
  return filters ? listingMetadata(merged(filters, await searchParams)) : {};
}

/**
 * A colleges list: /colleges/top-mba-colleges-in-pune is course MBA in Pune. The words are read back against the
 * courses, cities and exams the site holds. The same list written another way (capitals, a filter left in the query
 * string) goes for good to its one clean address; words in another order, or a name the site does not hold, are a 404.
 *
 * Not a list: the address of a collection from before collections opened the list with its filters, so that goes where
 * the collection does now. Anything else is a 404.
 */
export default async function CollegesPathPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const query = await searchParams;
  const filters = await resolveListingSlug(slug);

  if (filters) {
    const all = merged(filters, query);
    const search = new URLSearchParams();
    for (const [k, v] of Object.entries(all)) if (typeof v === "string") search.set(k, v);
    // "menu" was a marker the header menu added to some links; the list works that out itself now.
    const hadMenu = search.has("menu");
    search.delete("menu");
    const clean = collegesHref(search, await listingSlugs());
    if (hadMenu || clean.split("?")[0] !== `/colleges/${slug}`) permanentRedirect(clean);
    return <CollegesListing params={all} />;
  }

  let href: string;
  try {
    href = (await getCollectionMeta(slug)).href;
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
  permanentRedirect(canonicalCollegesHref(href, await listingSlugs()));
}
