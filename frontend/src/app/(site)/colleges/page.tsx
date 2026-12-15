import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { CollegesListing, listingMetadata, type ListingParams } from "@/components/colleges/colleges-listing";
import { collegesHref, splitFilters, type ListingSlugs } from "@/lib/listing-url";
import { listingSlugs } from "@/lib/listing-resolve";

/**
 * The colleges list opened with its filters in the query string ("/colleges?course=MBA&city=Pune"), the old form of
 * its addresses. Those go for good to the clean address (/colleges/top-mba-colleges-in-pune). With no filter at all the
 * page opens on the default list.
 */
function cleanAddress(params: ListingParams, slugs: ListingSlugs): string | null {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (typeof v === "string") search.set(k, v);
  // "menu" was a marker the header menu added to some links. The list works that out itself now, so it is dropped.
  const hadMenu = search.has("menu");
  search.delete("menu");
  if (!hadMenu && Object.keys(splitFilters(search).path).length === 0) return null;
  return collegesHref(search, slugs);
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<ListingParams> }): Promise<Metadata> {
  return listingMetadata(await searchParams);
}

export default async function CollegesIndexPage({ searchParams }: { searchParams: Promise<ListingParams> }) {
  const params = await searchParams;
  const clean = cleanAddress(params, await listingSlugs());
  if (clean) permanentRedirect(clean);
  return <CollegesListing params={params} />;
}
