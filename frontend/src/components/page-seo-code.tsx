"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { getConsent } from "@/lib/analytics";

export type PageCode = Record<string, { schema: string; code: string; headCode: string }>;

/**
 * The structured data and tracking code set for this address in Admin → SEO.
 *
 * The JSON-LD is part of the page the server sends, so search engines read it. Tracking code runs in the browser, and
 * like the site's own analytics only once the visitor has accepted: first the code for every page ("*"), then this
 * page's own.
 */
export function PageSeoCode({ pages }: { pages: PageCode }) {
  // A colleges list is served by /listing/..., which the visitor never sees.
  const path = usePathname().replace(/^\/listing(?=\/)/, "");
  const schema = pages[path]?.schema;
  const everywhere = pages["*"]?.code ?? "";
  const here = pages[path]?.code ?? "";
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    const read = () => setAllowed(getConsent() === "granted");
    const first = window.setTimeout(read, 0);
    window.addEventListener("tcp-consent", read);
    return () => {
      window.clearTimeout(first);
      window.removeEventListener("tcp-consent", read);
    };
  }, []);

  // Header code goes in for every visitor, with no consent step; it is for site verification and the like, not tracking.
  const headEverywhere = pages["*"]?.headCode ?? "";
  const headHere = pages[path]?.headCode ?? "";
  useEffect(() => addCode(headEverywhere), [headEverywhere]);
  useEffect(() => addCode(headHere), [headHere, path]);

  // Code for every page is added once; this page's own goes again when the visitor leaves it.
  useEffect(() => (allowed ? addCode(everywhere) : undefined), [allowed, everywhere]);
  useEffect(() => (allowed ? addCode(here) : undefined), [allowed, here, path]);

  // "<" is escaped so nothing inside the JSON can close the script tag.
  return schema ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: schema.replace(/</g, "\\u003c") }} /> : null;
}

/** Puts a pasted snippet into the document so that its scripts run. Returns the removal. */
function addCode(html: string) {
  if (!html) return undefined;
  const holder = document.createElement("template");
  holder.innerHTML = html;
  const added = Array.from(holder.content.children).map((node) => {
    if (node.tagName !== "SCRIPT") return document.head.appendChild(node.cloneNode(true) as Element);
    // A script copied out of a template does not run; a new one with the same attributes and text does.
    const script = document.createElement("script");
    for (const { name, value } of Array.from(node.attributes)) script.setAttribute(name, value);
    script.text = node.textContent ?? "";
    script.async = node.hasAttribute("async");
    return document.head.appendChild(script);
  });
  return () => added.forEach((node) => node.remove());
}
