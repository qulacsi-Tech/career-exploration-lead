import { withSeo } from "@/lib/page-seo";
import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { CollegesListing, listingMetadata, type ListingParams } from "@/components/colleges/colleges-listing";
import { listingLinks } from "@/lib/listing-resolve";
import { askedHref, collegesHref, filtersOf } from "@/lib/listing-url";

async function pageMetadata({ searchParams }: { searchParams: Promise<ListingParams> }): Promise<Metadata> {
  return listingMetadata(await searchParams);
}

/**
 * The colleges list opened with filters in the query string ("/colleges?course=MBA&city=Pune", or by number,
 * "/colleges?c=3"), the old form of its addresses. Those go for good to the numbered address
 * (/mba-c3/pune-ct12). With no filter at all the page opens on the default list.
 */
export default async function CollegesIndexPage({ searchParams }: { searchParams: Promise<ListingParams> }) {
  const params = await searchParams;
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (typeof v === "string") search.set(k, v);
  // "menu" was a marker the header menu added to some links. The list works that out itself now, so it is dropped.
  const hadMenu = search.has("menu");
  search.delete("menu");
  const { ents, slugs } = await listingLinks();
  const { filters } = filtersOf(search, ents);
  if (hadMenu || Object.keys(filters).length > 0) {
    const clean = collegesHref(search, ents, slugs);
    if (clean !== "/colleges" && clean !== askedHref("/colleges", params)) permanentRedirect(clean);
  }
  return <CollegesListing params={params} />;
}

export async function generateMetadata(props: Parameters<typeof pageMetadata>[0]): Promise<Metadata> {
  return withSeo("/colleges", await pageMetadata(props));
}
