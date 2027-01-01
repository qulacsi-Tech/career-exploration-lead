import { withSeo } from "@/lib/page-seo";
import type { Metadata } from "next";
import { mergeHomeCopy } from "@/lib/home-copy";
import { mediaImage, mediaSrcSet, mediaUrl } from "@/lib/media";
import Link from "next/link";
import Image from "next/image";
import { HeroCarousel } from "@/components/hero-carousel";
import { TopExamsRow } from "@/components/top-exams-row";
import { TopCollegesRow } from "@/components/top-colleges-row";
import { CareerPanelsRow } from "@/components/career-panels-row";
import { DataHighlight } from "@/components/data-highlight";
import { LocationCarousel } from "@/components/location-carousel";
import { StreamGrid } from "@/components/stream-grid";
import { AutoStoryFrame } from "@/components/ui/auto-story-frame";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { articleImage } from "@/lib/article-images";
import { collegePhotoSet, photoSetLedBy } from "@/lib/college-images";
import { NewspaperDispatch } from "@/components/newspaper-dispatch";
import { HeroSearch } from "@/components/hero-search";
import { STATIC_LOCATIONS } from "@/lib/sample-locations";
import { getHighlightsByLocation } from "@/lib/location-colleges";
import { getCategoryPriority, getCollectionBands, getHomeData, NO_CATEGORY_PRIORITY, type HomeLocation } from "@/lib/api";
import { ordered } from "@/components/colleges-menu-data";
import { collegeKey } from "@/lib/entity-url";

/**
 * The photos of a programme card. A programme added in the admin has no photo shipped
 * under /public, so only a programme that does leads with its own; the others use the
 * site's shared set, and no card points at a file that is not there.
 */
function programPhotos(slug: string, image?: string): string[] {
  // A photo uploaded in the admin leads, followed by one from the shared set.
  if (image) return [mediaUrl(image), ...collegePhotoSet(slug, 2).filter((s) => s !== image)].slice(0, 2);
  const own = `/images/programs/${slug}.jpg`;
  return existsSync(join(process.cwd(), "public", own)) ? photoSetLedBy(own, slug, 2) : collegePhotoSet(slug, 2);
}

/**
 * The photos of a recommended-college card: the college's own photo (uploaded in the admin)
 * leads; otherwise its shipped photo if there is one; otherwise the site's shared set. No card
 * points at a file that is not there.
 */
function universityPhotos(slug: string, image?: string): string[] {
  if (image) return [mediaUrl(image), ...collegePhotoSet(slug, 2).filter((s) => s !== image)].slice(0, 2);
  const own = `/images/universities/${slug}.jpg`;
  return existsSync(join(process.cwd(), "public", own)) ? photoSetLedBy(own, slug, 2) : collegePhotoSet(slug, 2);
}

export default async function Home() {
  // ── Live data from FastAPI ────────────────────────────────────────────────
  // Falls back gracefully if the backend is unavailable during development.
  let home;
  try {
    home = await getHomeData();
  } catch {
    home = null;
  }

  const copy          = mergeHomeCopy(home?.homeCopy);
  const topExams      = home?.featuredExams      ?? [];
  // The admin's active destinations. Only when there are none (the list is empty, or every
  // location is switched off) does the sample set below stand in, so the section is never bare.
  const liveLocations = home?.homeLocations ?? [];
  const locations: HomeLocation[] = liveLocations.length > 0 ? liveLocations : STATIC_LOCATIONS;
  const highlights_   = await getHighlightsByLocation(locations);
  const articles      = (home?.articles ?? []).map((a) => ({ ...a, image: articleImage(a.slug, a.image) }));
  const programs      = home?.recommendedPrograms ?? [];
  const careerPanels  = home?.careerPanels        ?? [];
  const universities  = home?.recommendedUniversities ?? [];
  // Which category comes first in each section: the admin's priority, then the Fields list's order for the rest.
  const priority      = await getCategoryPriority().catch(() => NO_CATEGORY_PRIORITY);
  const highlights    = home?.dataHighlights      ?? [];
  // The Fields grid and every stream link below come from the admin's list, nothing hard-coded.
  const fields        = home?.fields             ?? [];
  const heroItems     = home?.heroItems          ?? [];
  const streamTabs    = fields.map((f) => f.name);
  const tabsFor       = (order: string[]) => ordered(streamTabs, order, (name) => name);
  // The recommended colleges row: categories in priority order, the admin's own order within each.
  const rankedUniversities = ordered(universities, priority.universities, (u) => u.stream ?? "");

  // ── Collections (college bands) stay on local data until the collections ──
  // ── CMS API ships in a later phase                                        ──
  const visibleBands  = await getCollectionBands();

  return (
    <>
      {/* Hero: one slide shows plain, several rotate. The search box stays under them. */}
      <HeroCarousel items={heroItems}>
          <HeroSearch placeholder={copy.hero.searchPlaceholder} buttonLabel={copy.hero.searchButton} />
      </HeroCarousel>

      {/* Browse by location */}
      <LocationCarousel locations={locations} copy={copy.locations} card={copy.locationCard} highlights={highlights_} />

      {/* Explore Your Future — stream grid */}
      <StreamGrid fields={fields} copy={copy.streams} />

      {/* College bands (from collections, backed by mock-data until CMS API) */}
      {visibleBands.map(({ collection, colleges: bandRows, limit, totals }, index) => (
        <section
          key={collection.id}
          className={`relative overflow-hidden border-b border-line ${index % 2 === 0 ? "bg-bg" : "bg-bg-alt"}`}
        >
          <div className="relative z-10 mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <h2 className="font-display text-3xl font-bold text-ink">
                {collection.heading || collection.title}
              </h2>
              {collection.subheading && (
                <p className="mt-2 text-sm text-ink-soft">{collection.subheading}</p>
              )}
            </div>
            <TopCollegesRow
              slug={collection.slug}
              colleges={bandRows}
              totals={totals ?? {}}
              categories={tabsFor(priority.topColleges)}
              limit={limit ?? 6}
              label={collection.heading || collection.title}
              buttonLabel={copy.collegeCard.buttonLabel}
              viewAllLabel={copy.collegeCard.viewAllLabel}
              viewAllHref={collection.href}
            />
          </div>
        </section>
      ))}

      {/* Top Exams — live from API */}
      <section className="relative overflow-hidden border-b border-line bg-bg-alt">
        <div className="relative z-10 mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="font-display text-3xl font-bold text-ink">
              {copy.topExams.heading}{" "}
              {copy.topExams.accent && <span className="italic text-brand">{copy.topExams.accent}</span>}
            </h2>
            {copy.topExams.subheading && (
              <p className="mt-2 text-sm text-ink-soft">{copy.topExams.subheading}</p>
            )}
          </div>
          <TopExamsRow exams={topExams} categories={tabsFor(priority.topExams)} labels={copy.examCard} />
        </div>
      </section>

      {/* Recommended Programs — live from API */}
      {programs.length > 0 && (
        <AutoStoryFrame
          layout="split"
          ground="plain"
          title={copy.programs.heading}
          highlight={copy.programs.accent}
          items={programs.map((program) => ({
            key: program.slug,
            eyebrow: copy.programs.itemEyebrow,
            headline: program.name,
            subline: `Offered at ${program.university}`,
            images: programPhotos(program.slug, program.image),
            imageAlt: `${program.name} program visual`,
            // One line per mode, and only the parts that exist: nothing is shown for a blank.
            facts: [
              { label: "Online", value: [program.online.duration, program.online.fees].filter(Boolean).join("  ·  ") },
              { label: "On campus", value: [program.onCampus.duration, program.onCampus.fees].filter(Boolean).join("  ·  ") },
            ].filter((fact) => fact.value),
            // The programme's own page: it shows every institution offering it, and works for a university
            // that has no page of its own in the directory.
            href: `/programs/${program.slug}`,
            cta: copy.programs.buttonLabel,
          }))}
        />
      )}

      {/* Explore Careers — live career panels from API */}
      {careerPanels.length > 0 && (
        <section className="relative overflow-hidden border-b border-line bg-bg">
          <div className="relative z-10 mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <h2 className="font-display text-3xl font-bold text-ink">
                {copy.careers.heading}{" "}
                {copy.careers.accent && <span className="italic text-brand">{copy.careers.accent}</span>}
              </h2>
              {copy.careers.subheading && (
                <p className="mt-2 text-sm text-ink-soft">{copy.careers.subheading}</p>
              )}
            </div>
            <CareerPanelsRow panels={careerPanels} categories={tabsFor(priority.careers)} />
            {/* Promo banner */}
            <div className="relative mt-12 overflow-hidden rounded-2xl bg-brand px-8 py-10 sm:px-12">
              <div className="relative z-10 max-w-md">
                <p className="font-display text-lg font-bold text-white">
                  {copy.promoBanner.heading}
                </p>
                <Link
                  href={copy.promoBanner.buttonHref}
                  className="mt-6 inline-block rounded-full bg-white px-5 py-2 text-xs font-semibold text-brand transition hover:bg-brand-soft"
                >
                  {copy.promoBanner.buttonLabel}
                </Link>
              </div>
              <div aria-hidden className="absolute inset-y-0 right-0 hidden w-1/2 lg:block">
                {copy.promoBanner.image ? (
                  // Uploaded picture: plain img, as in the hero.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={mediaImage(copy.promoBanner.image, 1080)} srcSet={mediaSrcSet(copy.promoBanner.image, 1080)} sizes="50vw"
                    alt={copy.promoBanner.imageAlt}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <Image
                    src="/images/banners/promo-banner-campus.jpg"
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 640px, 1px"
                    className="object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-r from-brand via-brand/55 to-brand/20" />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Recommended colleges and universities: two at a time, in the order the admin chose */}
      {rankedUniversities.length > 0 && (
        <AutoStoryFrame
          layout="split"
          title={copy.universities.heading}
          highlight={copy.universities.accent}
          items={rankedUniversities.map((university) => ({
            key: university.slug,
            eyebrow: university.institutionType || "College",
            headline: university.name,
            subline: [university.city, university.state].filter(Boolean).join(", "),
            images: universityPhotos(university.slug, university.image),
            imageAlt: `${university.name} campus`,
            facts: copy.universities.itemSubline ? [{ label: "", value: copy.universities.itemSubline }] : [],
            href: `/college/${collegeKey(university)}`,
            cta: copy.universities.buttonLabel,
          }))}
        />
      )}

      {/* Data highlights — live from API */}
      {highlights.length > 0 && (
        <section className="relative overflow-hidden border-b border-line bg-bg-tint">
          <div className="relative z-10 mx-auto max-w-6xl px-4 py-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <h2 className="font-display text-4xl font-extrabold text-ink sm:text-5xl">
                {copy.data.heading}{" "}
                {copy.data.accent && <span className="italic text-brand">{copy.data.accent}</span>}
              </h2>
              {copy.data.subheading && (
                <p className="mx-auto mt-4 max-w-2xl text-sm font-semibold text-ink">
                  {copy.data.subheading}
                </p>
              )}
            </div>
            <div className="mt-10 grid sm:grid-cols-2">
              {highlights.map((highlight, i) => (
                <div
                  key={highlight.slug}
                  className={`border-t border-white/70 bg-surface/45 backdrop-blur-xl ${i % 2 === 0 ? "sm:border-r" : ""}`}
                >
                  <DataHighlight highlight={highlight} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Articles — live from API */}
      {articles.length > 0 && <NewspaperDispatch articles={articles} pool={home?.latestArticles ?? articles} copy={copy.articles} />}
    </>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return withSeo("/", {});
}
