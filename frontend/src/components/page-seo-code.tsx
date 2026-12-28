"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { getConsent } from "@/lib/analytics";

export type PageCode = Record<string, { schema: string; headCode: string; bodyCode: string }>;

/**
 * The structured data and the head and body code set for this address in Admin → SEO.
 *
 * The JSON-LD is part of the page the server sends, so search engines read it. The code boxes are pasted as the
 * provider gives them: plain tags (<meta>, <link>, <noscript>) go in for every visitor at once, which site
 * verification needs, while <script>s, like the site's own analytics, run only once the visitor has accepted.
 * First the code for every page ("*"), then this page's own.
 */
export function PageSeoCode({ pages }: { pages: PageCode }) {
  // A colleges list is served by /listing/..., which the visitor never sees.
  const path = usePathname().replace(/^\/listing(?=\/)/, "");
  const schema = pages[path]?.schema;
  const headEverywhere = pages["*"]?.headCode ?? "";
  const headHere = pages[path]?.headCode ?? "";
  const bodyEverywhere = pages["*"]?.bodyCode ?? "";
  const bodyHere = pages[path]?.bodyCode ?? "";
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

  // Code for every page is added once; this page's own goes again when the visitor leaves it.
  useEffect(() => addCode(headEverywhere, "head", allowed), [headEverywhere, allowed]);
  useEffect(() => addCode(headHere, "head", allowed), [headHere, allowed, path]);
  useEffect(() => addCode(bodyEverywhere, "body", allowed), [bodyEverywhere, allowed]);
  useEffect(() => addCode(bodyHere, "body", allowed), [bodyHere, allowed, path]);

  // "<" is escaped so nothing inside the JSON can close the script tag.
  return schema ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: schema.replace(/</g, "\\u003c") }} /> : null;
}

/**
 * Puts a pasted snippet into the head, or at the start of the body, so that its scripts run. Scripts are left out
 * until `scripts` is true (the visitor accepted analytics). Returns the removal.
 */
function addCode(html: string, where: "head" | "body", scripts: boolean) {
  if (!html) return undefined;
  const holder = document.createElement("template");
  holder.innerHTML = html;
  const parent = where === "head" ? document.head : document.body;
  // Body code goes right after the opening <body> tag, in the order it was pasted.
  const anchor = where === "body" ? document.body.firstChild : null;
  const added: Element[] = [];
  for (const node of Array.from(holder.content.children)) {
    if (node.tagName !== "SCRIPT") {
      added.push(parent.insertBefore(node.cloneNode(true) as Element, anchor));
      continue;
    }
    if (!scripts) continue;
    // A script copied out of a template does not run; a new one with the same attributes and text does.
    const script = document.createElement("script");
    for (const { name, value } of Array.from(node.attributes)) script.setAttribute(name, value);
    script.text = node.textContent ?? "";
    script.async = node.hasAttribute("async");
    added.push(parent.insertBefore(script, anchor));
  }
  return () => added.forEach((node) => node.remove());
}
