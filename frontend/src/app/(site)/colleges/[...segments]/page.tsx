import { permanentRedirect } from "next/navigation";
import { askedHref } from "@/lib/listing-url";

/** The old address of a list, with /colleges in front (/colleges/mba-c5): it now lives at the site root. */
export default async function OldCollegesPath({
  params,
  searchParams,
}: {
  params: Promise<{ segments: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { segments } = await params;
  permanentRedirect(askedHref(`/${segments.join("/")}`, await searchParams));
}
