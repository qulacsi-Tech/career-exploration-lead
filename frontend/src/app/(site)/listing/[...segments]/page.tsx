import { withSeo } from "@/lib/page-seo";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { ApiError, getCollectionMeta } from "@/lib/api";
import { CollegesListing, listingMetadata, type ListingParams } from "@/components/colleges/colleges-listing";
import { listingLinks, paramsOfAddress, resolveListingPath } from "@/lib/listing-resolve";
import { askedHref, collegesHref } from "@/lib/listing-url";

type Props = { params: Promise<{ segments: string[] }>; searchParams: Promise<ListingParams> };

async function pageMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { segments } = await params;
  const filters = await resolveListingPath(segments);
  if (filters) return listingMetadata(await paramsOfAddress(filters, await searchParams));
  const collection = segments.length === 1 ? await getCollectionMeta(segments[0]).catch(() => null) : null;
  return collection ? listingMetadata({ ...(await searchParams), ...collection.filters, collection: collection.slug }) : {};
}

/**
 * A colleges list: /mba-c3/finance-sp7/pune-ct12. Each segment ends with a type code and the option's
 * number; only those are read, so the words can be renamed. The same list written another way (capitals, a stale word,
 * segments out of order, a filter left in the query string or a trailing "sort" that is the default) goes for good
 * (308) to its one address; a number the site does not hold, or of another kind, is a 404.
 *
 * Not a list: a collection's own slug (/mba-colleges-in-pune) opens the list with the filters the collection
 * presets. Anything else is a 404.
 */
export default async function CollegesPathPage({ params, searchParams }: Props) {
  const { segments } = await params;
  const query = await searchParams;
  const filters = await resolveListingPath(segments);

  if (filters) {
    const all = await paramsOfAddress(filters, query);
    const search = new URLSearchParams();
    for (const [k, v] of Object.entries(all)) if (typeof v === "string") search.set(k, v);
    // "menu" was a marker the header menu added to some links; the list works that out itself now.
    search.delete("menu");
    const { ents, slugs } = await listingLinks();
    const clean = collegesHref(search, ents, slugs);
    const requested = askedHref(`/${segments.join("/")}`, query);
    if (clean !== requested) permanentRedirect(clean);
    return <CollegesListing params={all} />;
  }

  // A collection opens at its own slug, with the filters it presets.
  if (segments.length === 1) {
    let collection;
    try {
      collection = await getCollectionMeta(segments[0]);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) notFound();
      throw err;
    }
    return <CollegesListing params={{ ...query, ...collection.filters, collection: collection.slug }} />;
  }
  notFound();
}

export async function generateMetadata(props: Parameters<typeof pageMetadata>[0]): Promise<Metadata> {
  return withSeo(`/${(await props.params).segments.join("/")}`, await pageMetadata(props));
}
