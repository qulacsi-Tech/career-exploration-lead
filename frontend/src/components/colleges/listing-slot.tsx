import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, CircleCheck, GitCompareArrows, GraduationCap, HeartHandshake, ImageIcon, Sparkles, Target, X, type LucideIcon } from "lucide-react";
import { mediaUrl } from "@/lib/media";
import type { ListingSlot, PromoItem, SlotIcon, SlotPreset } from "@/lib/api";

/**
 * One item between the colleges, drawn from what the admin set in Banners & ads. The public listing
 * and the admin's live preview both use it, so what is previewed is what is shown. It has no state
 * and no browser-only code.
 *
 * `chips` are the one-tap filters for a filter strip (the page builds them from its own filter
 * options, so they keep whatever else is applied). `preview` draws a placeholder where an ad has no
 * picture yet, instead of nothing.
 */
export const PRESETS: Record<SlotPreset, { label: string; gradient: string; swatch: string; tone: "light" | "dark" }> = {
  brand: { label: "Brand", gradient: "from-brand-ink via-brand-dark to-brand", swatch: "bg-brand", tone: "light" },
  amber: { label: "Amber", gradient: "from-amber-700 via-amber-600 to-gold", swatch: "bg-amber-600", tone: "light" },
  emerald: { label: "Emerald", gradient: "from-emerald-800 via-emerald-700 to-teal-600", swatch: "bg-emerald-700", tone: "light" },
  ocean: { label: "Ocean", gradient: "from-sky-900 via-blue-800 to-sky-600", swatch: "bg-blue-800", tone: "light" },
  plum: { label: "Plum", gradient: "from-fuchsia-900 via-purple-800 to-pink-600", swatch: "bg-purple-800", tone: "light" },
  night: { label: "Night", gradient: "from-slate-950 via-slate-800 to-slate-600", swatch: "bg-slate-800", tone: "light" },
  cream: { label: "Cream", gradient: "from-amber-50 via-orange-50 to-rose-100", swatch: "bg-orange-100", tone: "dark" },
};

export const ICONS: Record<Exclude<SlotIcon, "none">, { label: string; Icon: LucideIcon }> = {
  compare: { label: "Compare", Icon: GitCompareArrows },
  handshake: { label: "Handshake", Icon: HeartHandshake },
  target: { label: "Target", Icon: Target },
  sparkles: { label: "Sparkles", Icon: Sparkles },
  graduation: { label: "Cap", Icon: GraduationCap },
};

/** The preset's gradient as a class, or the admin's own colours / picture as an inline style. */
function look(slot: ListingSlot): { className: string; style?: CSSProperties } {
  const from = slot.bgFrom || "#7b1a2a";
  switch (slot.bgMode) {
    case "gradient":
      return { className: "", style: { backgroundImage: `linear-gradient(to right, ${from}, ${slot.bgTo || from})` } };
    case "solid":
      return { className: "", style: { backgroundColor: from } };
    case "image": {
      if (!slot.bgImage) return { className: `bg-gradient-to-r ${PRESETS[slot.bgPreset].gradient}` };
      const veil = slot.tone === "light" ? "rgba(0,0,0,0.5)" : "rgba(255,255,255,0.65)";
      return {
        className: "bg-cover bg-center",
        style: { backgroundImage: `linear-gradient(${veil}, ${veil}), url(${mediaUrl(slot.bgImage)})` },
      };
    }
    default:
      return { className: `bg-gradient-to-r ${PRESETS[slot.bgPreset].gradient}` };
  }
}

const isExternal = (href: string) => href.startsWith("https://");

export function ListingSlotView({
  slot,
  chips = [],
  preview = false,
  compact = false,
}: {
  slot: ListingSlot;
  chips?: { label: string; href: string }[];
  preview?: boolean;
  /** For a narrow column: the banner stacks its text and button instead of lying them side by side. */
  compact?: boolean;
}) {
  if (slot.type === "ad") return <AdView slot={slot} preview={preview} />;
  if (slot.type === "filter") return <StripView slot={slot} chips={chips} />;
  if (slot.type === "promo") return (slot.items ?? []).length > 0 || preview ? <PromoPoster slot={slot} preview={preview} /> : null;
  return <BannerView slot={slot} compact={compact} />;
}

function BannerView({ slot, compact }: { slot: ListingSlot; compact: boolean }) {
  const { className, style } = look(slot);
  const light = slot.tone === "light";
  const Icon = slot.icon !== "none" ? ICONS[slot.icon].Icon : null;

  return (
    <aside
      aria-label="Promotion"
      style={style}
      className={`tcp-shimmer relative overflow-hidden rounded-2xl px-6 py-6 shadow-md ${compact ? "" : "sm:px-8"} ${className} ${light ? "text-white" : "text-ink"}`}
    >
      <span aria-hidden="true" className={`tcp-float absolute -right-6 -top-8 h-36 w-36 rounded-full ${light ? "bg-white/10" : "bg-brand/10"}`} />
      <span aria-hidden="true" className={`tcp-float-slow absolute bottom-[-2.5rem] right-32 h-24 w-24 rounded-full ${light ? "bg-white/10" : "bg-gold/20"}`} />
      {Icon && (
        <Icon aria-hidden="true" className={`tcp-float absolute right-8 top-1/2 hidden h-24 w-24 -translate-y-1/2 ${compact ? "" : "sm:block"} ${light ? "text-white/25" : "text-brand/20"}`} />
      )}
      {slot.sponsored && (
        <span className={`absolute right-3 top-2 text-xs font-semibold ${light ? "text-white/70" : "text-ink-faint"}`}>
          Sponsored
        </span>
      )}

      <div className={`relative flex flex-col gap-4 ${compact ? "" : "sm:flex-row sm:items-center sm:justify-between sm:pr-28"}`}>
        <div className="min-w-0">
          <p className={`font-display text-xl font-extrabold leading-tight ${compact ? "" : "sm:text-2xl"}`}>{slot.title || "Your headline here"}</p>
          {slot.text && <p className={`mt-1.5 max-w-xl text-sm leading-relaxed ${compact ? "" : "sm:text-base"} ${light ? "text-white/90" : "text-ink-soft"}`}>{slot.text}</p>}
        </div>
        {slot.buttonLabel && slot.buttonHref && (
          <Link
            href={slot.buttonHref}
            data-track={`promo_${slot.id}`}
            {...(isExternal(slot.buttonHref) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className={`tcp-wiggle inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl ${
              light ? "bg-white text-brand-ink" : "bg-brand text-white"
            }`}
          >
            {slot.buttonLabel}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </div>
    </aside>
  );
}

function StripView({ slot, chips }: { slot: ListingSlot; chips: { label: string; href: string }[] }) {
  if (chips.length === 0) return null;
  const { className, style } = look(slot);
  const light = slot.tone === "light";

  return (
    <section
      aria-label={slot.title || "Filters"}
      style={style}
      className={`relative overflow-hidden rounded-2xl px-5 py-5 shadow-md sm:px-7 ${className} ${light ? "text-white" : "text-ink"}`}
    >
      <span aria-hidden="true" className={`tcp-float-slow absolute -left-6 -top-6 h-24 w-24 rounded-full ${light ? "bg-white/10" : "bg-brand/10"}`} />
      <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center">
        <div className="shrink-0 lg:w-56">
          <p className="font-display text-lg font-extrabold leading-tight">{slot.title || "Filter"}</p>
          {slot.hint && <p className={`text-xs ${light ? "text-white/80" : "text-ink-soft"}`}>{slot.hint}</p>}
        </div>
        <ul className="flex flex-wrap gap-2">
          {chips.slice(0, slot.limit).map((chip) => (
            <li key={chip.label}>
              <Link
                href={chip.href}
                scroll={false}
                className={`inline-block rounded-full px-4 py-1.5 text-sm font-semibold shadow-sm transition hover:-translate-y-0.5 hover:scale-105 hover:shadow-md ${
                  light ? "bg-white text-brand-ink hover:bg-gold-soft" : "border border-line bg-surface text-brand-ink hover:bg-brand-soft"
                }`}
              >
                {chip.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function AdView({ slot, preview }: { slot: ListingSlot; preview: boolean }) {
  if (!slot.image) {
    if (!preview) return null;
    return (
      <div className="grid h-32 place-items-center rounded-2xl border-2 border-dashed border-line bg-bg-alt text-sm text-ink-faint">
        <span className="inline-flex items-center gap-2">
          <ImageIcon className="h-5 w-5" aria-hidden="true" /> Upload the ad picture
        </span>
      </div>
    );
  }

  const picture = (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={mediaUrl(slot.image)} alt={slot.alt || "Advertisement"} loading="lazy" className="block h-auto w-full object-cover" />
  );

  return (
    <aside aria-label="Advertisement" className="relative overflow-hidden rounded-2xl border border-line shadow-sm">
      {slot.href ? (
        <a
          href={slot.href}
          data-track={`ad_${slot.id}`}
          rel="sponsored noopener noreferrer"
          {...(isExternal(slot.href) ? { target: "_blank" } : {})}
          className="block transition hover:opacity-95"
        >
          {picture}
        </a>
      ) : (
        picture
      )}
      {slot.sponsored && (
        <span className="absolute right-2 top-2 rounded bg-black/55 px-1.5 py-0.5 text-xs font-semibold text-white">Sponsored</span>
      )}
    </aside>
  );
}

/**
 * A promotional poster: a header (an icon and a bold line, on the item's background) over a list of rows, each a logo,
 * a name and an Apply button with a short line under it. Rows picked from the colleges open that college's page with
 * its Apply form showing. The listing shows it between the colleges, or floating in a corner (floating-promo.tsx),
 * which passes `floating` to make the header fold the list away and to add a close button.
 */
export function PromoPoster({
  slot,
  preview = false,
  floating,
}: {
  slot: ListingSlot;
  preview?: boolean;
  floating?: { open: boolean; onToggle: () => void; onClose: () => void };
}) {
  const items = (slot.items ?? []).filter((it) => it.title || it.text || it.image);
  const { className, style } = look(slot);
  // On a ready-made background the text colour follows the background, so the title can never be white on cream (an
  // older poster had kept "white text" after its background was changed). The admin's choice holds on their own colours.
  const onPreset = slot.bgMode === "preset" || (slot.bgMode === "image" && !slot.bgImage);
  const light = onPreset ? PRESETS[slot.bgPreset].tone === "light" : slot.tone === "light";
  const Icon = slot.icon !== "none" ? ICONS[slot.icon].Icon : null;
  const open = floating ? floating.open : true;

  const heading = (
    <>
      {Icon && (
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl shadow-sm ${light ? "bg-white/20 text-white" : "bg-white text-brand"}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      )}
      <span className="min-w-0 flex-1 text-left">
        <span className="block font-display text-base font-extrabold leading-snug sm:text-lg">{slot.title || "Applications for admissions are open"}</span>
        {slot.hint && <span className={`mt-0.5 block text-xs ${light ? "text-white/85" : "text-ink-soft"}`}>{slot.hint}</span>}
      </span>
    </>
  );

  return (
    <section
      aria-label={slot.title || "Promotions"}
      className={`relative overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_18px_40px_-18px_rgba(28,33,40,0.45)] ${floating ? "flex max-h-[min(34rem,70dvh)] flex-col" : ""}`}
    >
      <div style={style} className={`relative shrink-0 ${className} ${light ? "text-white" : "text-ink"}`}>
        {slot.sponsored && (
          <span className={`absolute right-3 top-1.5 text-[0.7rem] font-semibold ${light ? "text-white/70" : "text-ink-faint"}`}>Sponsored</span>
        )}
        {floating ? (
          <div className="flex items-center gap-2 py-3 pl-4 pr-2">
            <button type="button" onClick={floating.onToggle} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-3">
              {heading}
              <ChevronDown className={`h-5 w-5 shrink-0 transition ${open ? "" : "rotate-180"}`} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={floating.onClose}
              aria-label="Close"
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-full transition ${light ? "hover:bg-white/15" : "hover:bg-black/5"}`}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">{heading}</div>
        )}
      </div>

      {open && (
        <ul className={`divide-y divide-line-soft px-4 sm:px-5 ${floating ? "min-h-0 overflow-y-auto overscroll-contain" : ""}`}>
          {items.length === 0 && preview && (
            <li className="py-6 text-center text-sm text-ink-faint">Pick colleges to fill the poster</li>
          )}
          {items.map((item) => (
            <PosterRow key={item.id} item={item} slotId={slot.id} />
          ))}
        </ul>
      )}
    </section>
  );
}

function PosterRow({ item, slotId }: { item: PromoItem; slotId: string }) {
  const linkProps = isExternal(item.href) ? { target: "_blank", rel: "noopener noreferrer" } : {};
  const initials = item.title.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  const name = (
    <span className="line-clamp-2 text-sm font-bold leading-snug text-ink">{item.title}</span>
  );
  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        {item.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={mediaUrl(item.image)} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-lg border border-line bg-white object-contain p-0.5" />
        ) : (
          <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-brand-soft font-display text-sm font-extrabold text-brand">{initials || "•"}</span>
        )}
        <div className="min-w-0 flex-1">
          {item.tag && <span className="mb-0.5 inline-block rounded-full bg-gold-soft px-2 py-px text-[0.7rem] font-bold text-brand-ink">{item.tag}</span>}
          {item.href && !item.buttonLabel ? (
            <Link href={item.href} {...linkProps} data-track={`promo_${slotId}_${item.id}`} className="hover:text-brand">{name}</Link>
          ) : (
            name
          )}
        </div>
        {item.href && item.buttonLabel && (
          <Link
            href={item.href}
            {...linkProps}
            data-track={`promo_${slotId}_${item.id}`}
            aria-label={`${item.buttonLabel}: ${item.title}`}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#f97316] px-3 py-1.5 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#ea580c] hover:shadow-md"
          >
            <CircleCheck className="h-4 w-4" aria-hidden="true" />
            {item.buttonLabel}
          </Link>
        )}
      </div>
      {item.text && <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">{item.text}</p>}
    </li>
  );
}
