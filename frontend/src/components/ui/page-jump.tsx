"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PAGE_TOKEN } from "@/lib/page-token";

/**
 * "Page [ 3 ] of 12", for `hrefTemplate`, an address with PAGE_TOKEN where the number goes: the current page in a box the visitor can type another number into. Enter (or leaving the
 * box) opens that page; a number out of range is pulled back to the first or last page, and an empty or
 * unchanged box does nothing.
 */
export function PageJump({ page, pages, hrefTemplate, className = "" }: { page: number; pages: number; hrefTemplate: string; className?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(String(page));

  const go = () => {
    const n = Math.round(Number(value));
    if (!value.trim() || !Number.isFinite(n)) return setValue(String(page));
    const target = Math.min(pages, Math.max(1, n));
    setValue(String(target));
    if (target !== page) router.push(hrefTemplate.replace(PAGE_TOKEN, String(target)));
  };

  return (
    // noValidate: a number past the last page is pulled back here, not refused by the browser's own check.
    <form
      noValidate
      className={`flex items-center gap-2 text-sm text-ink-soft ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
    >
      <label htmlFor="page-jump">Page</label>
      <input
        id="page-jump"
        type="number"
        inputMode="numeric"
        min={1}
        max={pages}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={go}
        onFocus={(e) => e.target.select()}
        aria-label={`Page number, 1 to ${pages}`}
        className="h-10 w-16 rounded-full border border-brand bg-surface text-center font-semibold text-ink [appearance:textfield] focus:outline-none focus:ring-2 focus:ring-brand/30 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <span className="whitespace-nowrap">of {pages}</span>
    </form>
  );
}
