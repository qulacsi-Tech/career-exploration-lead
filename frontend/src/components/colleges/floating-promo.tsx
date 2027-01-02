"use client";

import { useEffect, useState } from "react";
import type { ListingSlot } from "@/lib/api";
import { PromoPoster } from "@/components/colleges/listing-slot";

/** Remembered for the visit: a poster the visitor closed stays closed on every page until the tab is closed. */
const closedKey = (id: string) => `tcp-promo-closed:${id}`;

/**
 * A promotional poster floating in the bottom corner over the listing (set to "Floating" in Banners, filters & ads).
 * It slides in a moment after the page opens. The header folds the list away and opens it again, and the close button
 * puts it away for the rest of the visit. On a phone it starts folded, so it never covers the list uninvited, and
 * spans the width of the screen; on a wide screen it opens and sits in the right-hand corner.
 */
export function FloatingPromo({ slot }: { slot: ListingSlot }) {
  const [shown, setShown] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let closed = false;
    try {
      closed = sessionStorage.getItem(closedKey(slot.id)) === "1";
    } catch {
      // Storage blocked: show it, and closing just hides it for this page.
    }
    if (closed) return;
    const timer = window.setTimeout(() => {
      setOpen(window.matchMedia("(min-width: 640px)").matches);
      setShown(true);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [slot.id]);

  if (!shown) return null;

  const close = () => {
    setShown(false);
    try {
      sessionStorage.setItem(closedKey(slot.id), "1");
    } catch {
      // Nothing to remember it in.
    }
  };

  return (
    <div className="tcp-slide-up fixed inset-x-3 bottom-3 z-40 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[23rem]">
      <PromoPoster slot={slot} floating={{ open, onToggle: () => setOpen((o) => !o), onClose: close }} />
    </div>
  );
}
