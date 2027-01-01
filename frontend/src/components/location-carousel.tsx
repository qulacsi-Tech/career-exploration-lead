import type { CSSProperties } from "react";
import Link from "next/link";
import Image from "next/image";
import { MapPin, Building2, BookOpen, ArrowUpRight, GraduationCap, Layers, Medal, Star, Trophy, Wallet, type LucideIcon } from "lucide-react";
import { DEFAULT_HOME_COPY, type LocationCardCopy, type SectionCopy } from "@/lib/home-copy";
import type { HomeLocation } from "@/lib/api";
import { mediaImage, mediaSrcSet, mediaUrl } from "@/lib/media";
import type { LocationHighlights } from "@/lib/location-colleges";
import { collegeKey } from "@/lib/entity-url";
import { HubSlider } from "@/components/hub-slider";

/**
 * Destination hubs, as a stack of cards that cover each other as the page scrolls.
 *
 * Every card is on the page at once. Each one is `position: sticky` at the same
 * offset, just under the site header, so as you scroll the next card rises and lands
 * exactly on top of the one before it. The section's heading is not pinned: it scrolls
 * away so the whole card has the screen. After the last card the stack scrolls away with
 * the section. There is no script: the layout is plain CSS (see `.hub-stack` in
 * globals.css).
 *
 * ## Why nothing above it may clip overflow
 *
 * `position: sticky` sticks to the nearest ancestor that scrolls. An ancestor with
 * `overflow: hidden` or `auto` becomes that ancestor and the cards stop sticking, so
 * this section and its wrappers deliberately set no overflow. The rounded corners are
 * clipped on the card itself instead.
 *
 * ## The cover effect
 *
 * Where the browser supports scroll-driven animations, the card being covered shrinks
 * slightly and dims as the next one rises over it. Each card names its own scroll
 * timeline and the card before it listens to that name, so the covered card is driven
 * by the card that is covering it. Elsewhere the cards simply stack, which reads fine.
 *
 * ## Phones
 *
 * On a phone the card is a column, taller than the room under the headers, so nothing pins: the list is a sideways
 * carousel instead, one card a slide, with Prev / Next and dots (components/hub-slider.tsx).
 *
 * ## Short screens
 *
 * The card's height follows the screen, so it always fits under the site header. A card
 * that still cannot fit (a very short screen) is not pinned and the cards run in a
 * normal column.
 */
export function LocationCarousel({
  locations,
  copy = DEFAULT_HOME_COPY.locations,
  card = DEFAULT_HOME_COPY.locationCard,
  highlights = {},
}: {
  locations: HomeLocation[];
  copy?: SectionCopy;
  card?: LocationCardCopy;
  /** Branches and college names for each location, keyed by location slug. */
  highlights?: Record<string, LocationHighlights>;
}) {
  // Nothing ticked in the admin: no empty frame.
  if (locations.length === 0) return null;

  const last = locations.length - 1;
  // Every timeline name has to be declared on a shared ancestor so a card can listen to its neighbour's.
  const scope = locations.map((_, i) => `--hub-${i}`).join(", ");

  return (
    <section className="relative bg-bg pt-3 pb-3 lg:pt-3 lg:pb-4">
      {/* The heading scrolls away; only the cards pin. */}
      <div className="mx-auto w-[90%] max-w-[1500px] pb-2 sm:pb-3">
        {copy.eyebrow && (
          <span className="text-xs font-semibold text-ink-faint">{copy.eyebrow}</span>
        )}
        <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          {copy.heading} {copy.accent && <span className="italic text-brand">{copy.accent}</span>}
        </h2>
      </div>

      <div className="mx-auto w-[90%] max-w-[1500px] pt-3 sm:pt-4">
        <HubSlider style={{ "--hub-scope": scope } as CSSProperties} labels={locations.map((l) => l.name)}>
          {locations.map((location, index) => (
            <li
              key={location.slug}
              className="hub-stack-item"
              style={
                {
                  "--hub-own": `--hub-${index}`,
                  // The card before this one listens to this card's timeline; the last card has none.
                  "--hub-next": index < last ? `--hub-${index + 1}` : "none",
                } as CSSProperties
              }
            >
              <DestinationCard location={location} index={index} card={card} highlights={highlights[location.slug]} />
            </li>
          ))}
        </HubSlider>
      </div>
    </section>
  );
}

type OverlayStat = { icon: LucideIcon; label: string; value: string };

/** The best (lowest) rank among the colleges whose ranking authority passes `accept`. */
function bestRank(colleges: LocationHighlights["colleges"], accept: (authority: string) => boolean) {
  return colleges
    .filter((c) => c.ranking && accept(c.ranking.authority))
    .map((c) => c.ranking!)
    .sort((a, b) => a.rank - b.rank)[0];
}

function DestinationCard({
  location,
  index,
  card,
  highlights,
}: {
  location: HomeLocation;
  index: number;
  card: LocationCardCopy;
  highlights?: LocationHighlights;
}) {
  const branches = highlights?.branches ?? [];
  const colleges = highlights?.colleges ?? [];
  // What the overlay on the photo shows, from the colleges in the location. Only a figure with
  // data behind it is shown, so the strip never carries a dash or an invented number; the first
  // four that have data are used, in this order.
  // A figure the admin set wins; otherwise it is worked out from the colleges.
  const highlight = location.highlightCollege ?? null;
  // A highlighted card shows that college's own record, nothing typed in by hand. Otherwise a figure
  // the admin set wins, and the rest are worked out from the location's colleges.
  const own = highlight?.rank && highlight.rankingAuthority ? { authority: highlight.rankingAuthority, rank: highlight.rank } : undefined;
  const isNirf = (authority: string) => /nirf/i.test(authority);
  const nirf = highlight ? (own && isNirf(own.authority) ? own.rank : undefined) : (location.nirfRank ?? bestRank(colleges, isNirf)?.rank);
  const other = highlight
    ? own && !isNirf(own.authority) ? own : undefined
    : location.otherRank && location.otherRankLabel
      ? { authority: location.otherRankLabel, rank: location.otherRank }
      : bestRank(colleges, (authority) => !isNirf(authority));
  const ratings = colleges.map((c) => c.rating ?? 0).filter((r) => r > 0);
  const topRating = highlight ? (highlight.rating ?? undefined) : (location.topRating ?? (ratings.length > 0 ? Math.max(...ratings) : undefined));
  const avgPackage = highlight ? highlight.avgPackage : location.avgPackage;
  const candidates: (OverlayStat | null)[] = [
    nirf ? { icon: Trophy, label: "NIRF rank", value: `#${nirf}` } : null,
    other ? { icon: Medal, label: `${other.authority} rank`, value: `#${other.rank}` } : null,
    topRating ? { icon: Star, label: highlight ? "Rating" : "Top rated", value: `${topRating.toFixed(1)} / 5` } : null,
    avgPackage ? { icon: Wallet, label: "Avg. package", value: avgPackage } : null,
    highlight?.coursesOffered ? { icon: BookOpen, label: "Courses", value: String(highlight.coursesOffered) } : null,
    branches.length > 0 ? { icon: Layers, label: "Streams", value: String(branches.length) } : null,
    colleges.length > 0 ? { icon: GraduationCap, label: "Colleges listed", value: String(colleges.length) } : null,
  ];
  const stats = candidates.filter((stat): stat is OverlayStat => stat !== null).slice(0, 4);
  // The highlighted college's own photo, unless a picture was uploaded for this card.
  const photo = location.image || highlight?.image || "";
  const caption = highlight?.name ?? location.imageCaption ?? "";
  const photoAlt = caption ? `${caption} campus` : `${location.name} campus destination`;
  const href = `/location/${location.slug}`;
  // On a highlighted card the photo opens that college; the heading and buttons still open the location.
  const photoHref = highlight ? `/college/${collegeKey(highlight)}` : href;
  return (
    <div
      className={`hub-stack-card group relative grid h-full w-full grid-cols-1 gap-4 overflow-hidden rounded-[32px] border border-line bg-surface p-3 shadow-[0_30px_70px_-30px_rgba(28,33,40,0.4)] md:grid-cols-2 md:gap-8 md:p-4 lg:gap-12`}
    >
      {/* Photo: exactly the left half of the card, with an overlay of rankings and placements. A plain strip at the top on a phone. */}
      <Link href={photoHref} aria-label={highlight ? `${highlight.name}` : `${location.name} colleges`} className="relative block h-72 overflow-hidden rounded-[22px] bg-brand-ink md:h-full">
        {photo.startsWith("/api/") ? (
          // Uploaded in the admin: served by the API, so a plain img rather than next/image.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={mediaImage(photo, 828)} srcSet={mediaSrcSet(photo, 828)} sizes="(max-width: 768px) 90vw, 700px"
            alt={photoAlt}
            loading={index < 2 ? "eager" : "lazy"}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.04]"
          />
        ) : photo ? (
          <Image
            src={photo}
            alt={photoAlt}
            fill
            sizes="(max-width: 768px) 90vw, 700px"
            className="object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.04]"
            priority={index < 2}
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 via-55% to-black/10" />

        {/* A column over the photo (badges, the name, the figures) so a short card never lets them overlap. */}
        <div className="absolute inset-0 flex flex-col p-2.5 sm:p-3">
          <div className="flex items-start justify-between gap-2">
            {highlight ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
                <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                Featured
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-ink shadow-sm backdrop-blur">
                <Building2 className="h-3 w-3 text-brand" aria-hidden="true" />
                {location.collegeCount}+ {card.institutionsLabel}
              </span>
            )}
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/15 text-white backdrop-blur-md transition-all duration-300 group-hover:border-transparent group-hover:bg-white group-hover:text-black">
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>

          {/* The college, as a heading low on the photo, where the shade is darkest: where it is, its name, a line about it. */}
          <div className="flex min-h-0 flex-1 flex-col items-center gap-2 px-2 pb-3 pt-2 text-center">
            {caption && (
              <>
                <div className="flex min-h-0 flex-1 flex-col items-center justify-end gap-2 pb-2">
                {highlight && (highlight.stream || highlight.city) && (
                  <p className="text-xs font-medium text-white/90 [text-shadow:0_1px_6px_rgba(0,0,0,0.7)]">
                    {[highlight.stream, highlight.city].filter(Boolean).join("  ·  ")}
                  </p>
                )}
                <p className="line-clamp-3 font-display text-xl font-normal leading-tight tracking-tight text-white [text-shadow:0_2px_14px_rgba(0,0,0,0.8)] sm:text-2xl lg:text-[1.75rem]">
                  {caption}
                </p>
                {highlight && (
                  <span aria-hidden="true" className="h-px w-10 bg-white/50" />
                )}
                </div>
                {highlight?.about && (
                  // Left off a phone: the photo is too short for it as well as the name and the figures, and it pushed the name out.
                  <p className="hidden max-w-md text-xs font-normal leading-relaxed text-white/95 [text-shadow:0_1px_6px_rgba(0,0,0,0.8)] sm:line-clamp-3 sm:text-[13px]">
                    {highlight.about}
                  </p>
                )}
                {highlight && (highlight.established || highlight.ownership) && (
                  <p className="text-xs font-medium tracking-[0.18em] text-white/80 [text-shadow:0_1px_6px_rgba(0,0,0,0.7)]">
                    {[highlight.established ? `Est. ${highlight.established}` : "", highlight.ownership].filter(Boolean).join("  ·  ")}
                  </p>
                )}
              </>
            )}
          </div>

          {/* The figures: small tiles that wrap to as many rows as the width needs. Four fit on one row on a phone
              (4rem each), so they take one row of the photo, not two. */}
          {stats.length > 0 && (
            <dl className="grid shrink-0 grid-cols-[repeat(auto-fit,minmax(4rem,1fr))] gap-1.5">
              {stats.map((stat) => (
                <div key={stat.label} className="flex min-w-0 flex-col items-center rounded-xl border border-white/20 bg-white/10 px-1 py-1.5 text-center text-white backdrop-blur-md sm:px-1.5 sm:py-2">
                  <stat.icon className="h-3 w-3 text-white/80" strokeWidth={1.75} aria-hidden="true" />
                  <dd className="mt-1 max-w-full truncate font-display text-sm font-semibold leading-none tracking-tight sm:text-base">{stat.value}</dd>
                  <dt className="mt-1 max-w-full text-xs font-medium leading-tight text-white/70">{stat.label}</dt>
                </div>
              ))}
            </dl>
          )}
        </div>
      </Link>

      {/* Words: tags, "City, State" on one line, then a button per branch. */}
      <div className="flex min-w-0 flex-col justify-center gap-3 px-1 pb-2 md:gap-4 md:py-3 md:pr-3 lg:pr-6">
        {location.labels.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {location.labels.map((label, i) => (
              <span
                key={label}
                className={
                  i === 0
                    ? "inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1 text-xs font-medium text-white"
                    : "hidden rounded-full border border-line px-3 py-1 text-xs font-medium text-ink-soft sm:inline-flex"
                }
              >
                {i === 0 && <MapPin className="h-3.5 w-3.5" />}
                {label}
              </span>
            ))}
          </div>
        )}

        <h3 className="font-display text-3xl font-medium leading-tight tracking-tight text-ink lg:text-5xl">
          <Link href={href}>
            {location.name}
            {location.state && <span className="italic text-brand">, {location.state}</span>}
          </Link>
        </h3>

        {branches.length > 0 ? (
          <div className="flex flex-wrap items-start gap-2.5">
            {branches.slice(0, 6).map((branch) => (
              <Link
                key={branch.slug}
                href={`${href}?stream=${branch.slug}`}
                className="inline-flex w-fit items-center gap-2 rounded-full border border-line px-6 py-3 text-sm font-medium text-ink transition-colors hover:border-ink hover:bg-ink hover:text-white"
              >
                Explore {branch.name} Institutions
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            ))}
          </div>
        ) : (
          <Link
            href={href}
            className="inline-flex w-fit items-center gap-2 rounded-full border border-line px-6 py-3 text-sm font-medium text-ink transition-colors hover:border-ink hover:bg-ink hover:text-white"
          >
            {card.buttonLabel}
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        )}

        {colleges.length > 0 && <CollegeTicker colleges={colleges} />}
      </div>
    </div>
  );
}

/**
 * The college names in the location, drifting upward in a loop. The list is rendered
 * twice so the loop has no gap; the copy is hidden from screen readers. It pauses while
 * the pointer is over it, and stands still (a plain scrollable list) for visitors who
 * ask for reduced motion. Each name links to the college's page.
 */
function CollegeTicker({ colleges }: { colleges: { slug: string; name: string }[] }) {
  // The names run in two columns across the width of the card, five rows showing. Up to ten fit as
  // they are (and scroll on a phone, where there is one column); more than that drift upward.
  const moving = colleges.length > 10;
  const list = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="grid grid-cols-1 gap-x-8 gap-y-1.5 pb-1.5 sm:grid-cols-2">
      {colleges.map((college) => (
        <li key={college.slug}>
          <Link
            href={`/college/${collegeKey(college)}`}
            tabIndex={hidden ? -1 : undefined}
            className="flex min-h-6 min-w-0 items-center gap-2 text-sm text-ink-soft transition-colors hover:text-brand"
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
            <span className="truncate">{college.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="mt-1 min-w-0">
      <p className="text-xs font-semibold text-ink-faint">Institutions here</p>
      <div
        className={`college-ticker relative mt-2 h-36 overflow-hidden ${moving ? "" : "overflow-y-auto"}`}
        style={{ maskImage: "linear-gradient(to bottom, transparent, #000 15%, #000 85%, transparent)" }}
      >
        <div className={moving ? "college-ticker-track" : undefined} style={moving ? { animationDuration: `${Math.ceil(colleges.length / 2) * 3}s` } : undefined}>
          {list(false)}
          {moving && list(true)}
        </div>
      </div>
    </div>
  );
}
