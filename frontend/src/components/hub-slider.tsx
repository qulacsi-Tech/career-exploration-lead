"use client";

import { Children, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * The destination cards' list. On a wide screen it is the pinned stack (plain CSS, see `.hub-stack` in globals.css)
 * and this adds nothing. On a phone the same list is a sideways carousel, one card a slide (also CSS), and this adds
 * the Prev / Next buttons and the dots under it, and keeps them in step with a swipe.
 *
 * On a phone it also slides on its own, one city every few seconds, back to the first after the last. It waits while
 * the visitor is touching or pointing at it (and a little after), while it is off screen or the tab is hidden, and not
 * at all for visitors who ask for reduced motion.
 */
const AUTO_MS = 4500;
/** How long a touch, click or hover holds the slides still after it ends. */
const HOLD_MS = 8000;

export function HubSlider({ children, style, labels }: { children: ReactNode; style?: CSSProperties; /** Each card's name, for the dots. */ labels: string[] }) {
  const listRef = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);
  const count = Children.count(children);
  const activeRef = useRef(0);
  const holdUntil = useRef(0);
  const hovering = useRef(false);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  // The slide in view is the one whose left edge is nearest the list's scroll position.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const starts = slideStarts(list);
        let nearest = 0;
        starts.forEach((start, i) => {
          if (Math.abs(start - list.scrollLeft) < Math.abs(starts[nearest] - list.scrollLeft)) nearest = i;
        });
        setActive(nearest);
      });
    };
    list.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      list.removeEventListener("scroll", onScroll);
    };
  }, [count]);

  // Sliding on its own, on a phone only.
  useEffect(() => {
    const list = listRef.current;
    if (!list || count < 2) return;
    const phone = window.matchMedia("(max-width: 767px)");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    }, { threshold: 0.5 });
    seen.observe(list);
    const hold = () => {
      holdUntil.current = Date.now() + HOLD_MS;
    };
    const enter = () => {
      hovering.current = true;
    };
    const leave = () => {
      hovering.current = false;
      hold();
    };
    list.addEventListener("touchstart", hold, { passive: true });
    list.addEventListener("pointerdown", hold);
    list.addEventListener("pointerenter", enter);
    list.addEventListener("pointerleave", leave);
    const timer = window.setInterval(() => {
      if (!phone.matches || still.matches || !visible || document.hidden || hovering.current || Date.now() < holdUntil.current) return;
      const next = (activeRef.current + 1) % count;
      list.scrollTo({ left: slideStarts(list)[next] ?? 0, behavior: "smooth" });
    }, AUTO_MS);
    return () => {
      window.clearInterval(timer);
      seen.disconnect();
      list.removeEventListener("touchstart", hold);
      list.removeEventListener("pointerdown", hold);
      list.removeEventListener("pointerenter", enter);
      list.removeEventListener("pointerleave", leave);
    };
  }, [count]);

  const go = (index: number) => {
    const list = listRef.current;
    if (!list) return;
    holdUntil.current = Date.now() + HOLD_MS;
    const target = Math.min(count - 1, Math.max(0, index));
    list.scrollTo({ left: slideStarts(list)[target] ?? 0, behavior: "smooth" });
  };

  return (
    <>
      <ol ref={listRef} className="hub-stack" style={style} aria-roledescription="carousel">
        {children}
      </ol>
      {count > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 md:hidden">
          <button
            type="button"
            onClick={() => go(active - 1)}
            disabled={active === 0}
            aria-label="Previous city"
            className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-ink shadow-sm transition hover:border-brand hover:text-brand disabled:opacity-40"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="flex items-center gap-1.5">
            {Array.from({ length: count }, (_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => go(i)}
                aria-label={`Show ${labels[i] ?? `city ${i + 1}`}`}
                aria-current={i === active ? "true" : undefined}
                className={`relative h-2 rounded-full transition-all after:absolute after:-inset-x-1 after:-inset-y-[9px] after:content-[''] ${i === active ? "w-6 bg-brand" : "w-2 bg-line"}`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => go(active + 1)}
            disabled={active === count - 1}
            aria-label="Next city"
            className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-ink shadow-sm transition hover:border-brand hover:text-brand disabled:opacity-40"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  );
}

/** Where each slide starts, in the list's own scroll coordinates (the gap between slides included). */
function slideStarts(list: HTMLOListElement): number[] {
  const first = (list.children[0] as HTMLElement | undefined)?.offsetLeft ?? 0;
  return Array.from(list.children, (el) => (el as HTMLElement).offsetLeft - first);
}
