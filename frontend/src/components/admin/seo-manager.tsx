"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { removePageSeo, savePageSeo } from "@/lib/admin-actions";
import type { PageSeo } from "@/lib/api";

const INPUT = "mt-1.5 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none";
const EMPTY: PageSeo = { title: "", description: "", keywords: "", canonical: "", ogTitle: "", ogDescription: "", ogImage: "", noindex: false, schema: "", code: "", headCode: "", bodyCode: "" };
const ALL = "*";

/** The page's address on this site from whatever was pasted: a full URL, or just the path. Null when it is not one. */
function pathOf(pasted: string): string | null {
  const text = pasted.trim();
  if (!text) return null;
  try {
    const url = /^https?:\/\//i.test(text) ? new URL(text) : new URL(text.startsWith("/") ? text : `https://${text}`, "https://site.invalid");
    const path = url.pathname.replace(/\/+$/, "") || "/";
    return path === "/admin" || path.startsWith("/admin/") ? null : path;
  } catch {
    return null;
  }
}

/** What the page says about itself now, read from the preview. */
type Current = { title: string; description: string; canonical: string };

export function SeoManager({ initial }: { initial: Record<string, PageSeo> }) {
  const router = useRouter();
  const [pages, setPages] = useState(initial);
  const [url, setUrl] = useState("");
  const [path, setPath] = useState<string | null>(null);
  const [value, setValue] = useState<PageSeo>(EMPTY);
  const [current, setCurrent] = useState<Current | null>(null);
  const [version, setVersion] = useState(0);
  const [note, setNote] = useState<{ error: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  // The page itself is shown on request, so the form has the room by default.
  const [showPreview, setShowPreview] = useState(false);

  const open = (next: string) => {
    setPath(next);
    // Tracking saved in the old separate box joins the head code; saving clears the old field.
    const found = { ...EMPTY, ...pages[next] };
    setValue({ ...found, headCode: [found.headCode, found.code].filter(Boolean).join("\n"), code: "" });
    setCurrent(null);
    setNote(null);
  };

  const load = (e: React.FormEvent) => {
    e.preventDefault();
    const next = pathOf(url);
    if (!next) return setNote({ error: true, text: "Paste the address of a public page of the site, such as https://www.topcollegepath.com/exams" });
    open(next);
  };

  const set = (patch: Partial<PageSeo>) => {
    setValue((v) => ({ ...v, ...patch }));
    setNote(null);
  };

  const save = () => {
    if (!path) return;
    start(async () => {
      const result = await savePageSeo(path, value);
      if ("error" in result) return setNote({ error: true, text: result.error });
      setPages((all) => {
        const next = { ...all };
        if (Object.values(value).some(Boolean)) next[path] = value;
        else delete next[path];
        return next;
      });
      setNote({ error: false, text: "Saved. The preview shows the page as it is now." });
      setVersion((n) => n + 1);
      router.refresh();
    });
  };

  const remove = (target: string) => {
    start(async () => {
      const result = await removePageSeo(target);
      if ("error" in result) return setNote({ error: true, text: result.error });
      setPages((all) => {
        const next = { ...all };
        delete next[target];
        return next;
      });
      if (target === path) {
        setValue(EMPTY);
        setVersion((n) => n + 1);
      }
    });
  };

  const readPreview = (frame: HTMLIFrameElement) => {
    const doc = frame.contentDocument;
    if (!doc) return;
    setCurrent({
      title: doc.title,
      description: doc.querySelector('meta[name="description"]')?.getAttribute("content") ?? "",
      canonical: doc.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? "",
    });
  };

  const field = (key: "title" | "description" | "keywords" | "canonical" | "ogTitle" | "ogDescription" | "ogImage", label: string, max: number, placeholder = "", rows = 0, hint = "") => (
    <div>
      <label htmlFor={`seo-${key}`} className="block text-xs font-semibold text-ink">{label}</label>
      {rows ? (
        <textarea id={`seo-${key}`} rows={rows} maxLength={max} value={value[key]} placeholder={placeholder} onChange={(e) => set({ [key]: e.target.value })} className={INPUT} />
      ) : (
        <input id={`seo-${key}`} maxLength={max} value={value[key]} placeholder={placeholder} onChange={(e) => set({ [key]: e.target.value })} className={INPUT} />
      )}
      {hint && <p className="mt-1 text-xs text-ink-faint">{hint}</p>}
    </div>
  );

  const saved = Object.keys(pages).sort();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-xl font-bold text-ink">SEO</h1>
        <p className="mt-1 text-sm text-ink-soft">Paste a page&rsquo;s address to see it and set its meta tags, schema and tracking code.</p>
      </div>

      <form onSubmit={load} className="flex flex-wrap gap-2">
        <input value={url} onChange={(e) => setUrl(e.target.value)} aria-label="Page URL" placeholder="https://www.topcollegepath.com/" className="min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none" />
        <button type="submit" className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark">Open page</button>
        <button type="button" onClick={() => open(ALL)} className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink-soft hover:border-brand hover:text-brand">Code for all pages</button>
      </form>
      {note && <p className={`rounded-lg border px-3 py-2 text-sm ${note.error ? "border-red-200 bg-red-50 text-red-700" : "border-line bg-bg-alt text-ink-soft"}`}>{note.text}</p>}

      {path && (
        <div className={`grid gap-5 ${showPreview && path !== ALL ? "xl:grid-cols-2" : ""}`}>
          {/* The form scrolls inside its own box, with a bar that always shows, so it never depends on the page scrolling. */}
          <div className="admin-scroll space-y-4 rounded-xl border border-line bg-surface p-4 xl:max-h-[calc(100vh-10rem)] xl:overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink">{path === ALL ? "Every public page" : path}</p>
              {path !== ALL && (
                <button type="button" onClick={() => setShowPreview((v) => !v)} aria-pressed={showPreview} className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-ink-soft hover:border-brand hover:text-brand">
                  {showPreview ? "Hide page preview" : "Show page preview"}
                </button>
              )}
            </div>
            {path !== ALL && (
              <>
                <p className="text-xs text-ink-faint">Anything left empty stays as the page writes it itself (shown in grey).</p>
                {field("title", "Meta title", 200, current?.title, 0, `${value.title.length} characters; about 60 show in search results.`)}
                {field("description", "Meta description", 500, current?.description, 3, `${value.description.length} characters; about 160 show in search results.`)}
                {field("keywords", "Meta keywords", 500, "mba colleges, entrance exams")}
                {field("canonical", "Canonical URL", 300, current?.canonical)}
                {field("ogTitle", "Social share title (Open Graph)", 200)}
                {field("ogDescription", "Social share description", 500, "", 2)}
                {field("ogImage", "Social share image URL", 300, "https://…")}
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" checked={value.noindex} onChange={(e) => set({ noindex: e.target.checked })} className="h-4 w-4 accent-brand" />
                  Hide this page from search engines (noindex)
                </label>
                <div>
                  <label htmlFor="seo-schema" className="block text-xs font-semibold text-ink">Schema (JSON-LD)</label>
                  <textarea id="seo-schema" rows={8} value={value.schema} onChange={(e) => set({ schema: e.target.value })} spellCheck={false} placeholder={'{\n  "@context": "https://schema.org",\n  "@type": "Organization",\n  "name": "TopCollegePath"\n}'} className={`${INPUT} font-mono text-xs`} />
                  <p className="mt-1 text-xs text-ink-faint">The JSON only, without &lt;script&gt; tags. Several blocks go in a list: [ {"{…}"}, {"{…}"} ].</p>
                </div>
              </>
            )}
            <div>
              <label htmlFor="seo-head-code" className="block text-xs font-semibold text-ink">Head code (in the page&rsquo;s &lt;head&gt;)</label>
              <textarea id="seo-head-code" rows={10} value={value.headCode ?? ""} onChange={(e) => set({ headCode: e.target.value })} spellCheck={false} placeholder={'<!-- Google Analytics / Tag Manager, pixels, site verification -->\n<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXX"></script>\n<script>…</script>\n<meta name="google-site-verification" content="…" />'} className={`${INPUT} font-mono text-xs`} />
              <p className="mt-1 text-xs text-ink-faint">Analytics and tracking go here, as the provider gives them. Tags such as &lt;meta&gt; and &lt;link&gt; are added for every visitor; &lt;script&gt;s run once the visitor accepts analytics. Only paste code you trust: it can do anything on the page.</p>
            </div>
            <div>
              <label htmlFor="seo-body-code" className="block text-xs font-semibold text-ink">Body code (at the start of &lt;body&gt;)</label>
              <textarea id="seo-body-code" rows={5} value={value.bodyCode ?? ""} onChange={(e) => set({ bodyCode: e.target.value })} spellCheck={false} placeholder={'<!-- Google Tag Manager (noscript) -->\n<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-XXXXXXX" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>'} className={`${INPUT} font-mono text-xs`} />
              <p className="mt-1 text-xs text-ink-faint">For snippets a provider says to put right after the opening &lt;body&gt; tag. Scripts here also wait for analytics consent.</p>
            </div>
            <button type="button" disabled={pending} onClick={save} className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50">
              {pending ? "Saving…" : "Save"}
            </button>
          </div>

          {path !== ALL && showPreview && (
            <div className="space-y-2 xl:sticky xl:top-4 xl:self-start">
              <div className="flex items-center justify-between text-xs text-ink-faint">
                <span>Preview</span>
                <a href={path} target="_blank" rel="noopener" className="font-semibold text-brand hover:underline">Open in a new tab</a>
              </div>
              <iframe key={`${path}-${version}`} src={path} title="Page preview" onLoad={(e) => readPreview(e.currentTarget)} className="h-[75vh] w-full rounded-xl border border-line bg-white" />
            </div>
          )}
        </div>
      )}

      {saved.length > 0 && (
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-sm font-semibold text-ink">Pages with their own SEO</p>
          <ul className="mt-2 divide-y divide-line">
            {saved.map((p) => (
              <li key={p} className="flex items-center justify-between gap-3 py-2 text-sm">
                <button type="button" onClick={() => open(p)} className="min-w-0 truncate text-left text-ink hover:text-brand">{p === ALL ? "Code for all pages" : p}</button>
                <button type="button" disabled={pending} onClick={() => remove(p)} className="shrink-0 text-xs font-semibold text-red-700 hover:underline disabled:opacity-50">Remove</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
