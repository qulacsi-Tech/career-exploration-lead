import { cache } from "react";
import type { Metadata } from "next";
import { getPageSeo, type PageSeo } from "@/lib/api";

/** What the admin set for each page (Admin → SEO). Empty when it cannot be read: pages keep their own tags. */
export const allPageSeo = cache(async (): Promise<Record<string, PageSeo>> => getPageSeo().catch(() => ({})));

/** A page's own metadata with whatever the admin set for its address laid over it. Blank fields change nothing. */
export async function withSeo(path: string, own: Metadata): Promise<Metadata> {
  const set = (await allPageSeo())[path];
  if (!set) return own;
  const openGraph = {
    ...own.openGraph,
    ...(set.ogTitle && { title: set.ogTitle }),
    ...(set.ogDescription && { description: set.ogDescription }),
    ...(set.ogImage && { images: [set.ogImage] }),
  };
  return {
    ...own,
    ...(set.title && { title: { absolute: set.title } }),
    ...(set.description && { description: set.description }),
    ...(set.keywords && { keywords: set.keywords }),
    ...(set.canonical && { alternates: { ...own.alternates, canonical: set.canonical } }),
    ...((set.ogTitle || set.ogDescription || set.ogImage) && { openGraph }),
    ...(set.noindex && { robots: { index: false, follow: true } }),
  };
}
