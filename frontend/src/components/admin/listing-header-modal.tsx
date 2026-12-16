"use client";

import { useEffect, useState, useTransition } from "react";
import { UserRound } from "lucide-react";
import { loadHeaderTargets, loadListingAddress, loadListingHeader, resetListingHeader, saveListingHeader } from "@/lib/admin-actions";
import type { ListingHeader, ListingPage } from "@/lib/api";
import type { MenuGroup } from "@/components/colleges-menu";
import { scopeOfHref } from "@/lib/listing-scope";
import { AdminModal } from "@/components/admin/admin-modal";
import { ImageUploadField } from "@/components/admin/image-upload-field";

const SELECT = "w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none";
const INPUT = "mt-1.5 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none";

/**
 * A button for an admin page's header that opens the dialog for the heading, author and intro text
 * shown at the top of that page's public listing. Each listing page has its own, and the colleges
 * page can also have one per selection in its menu (a course, a city, a ranking list...), shown
 * when a visitor picks that selection. A selection without its own shows the page's.
 */
export function ListingHeaderButton({ page, label }: { page: ListingPage; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink-soft transition hover:border-brand hover:text-brand"
      >
        <UserRound className="h-4 w-4" />
        {label}
      </button>
      {open && <HeaderDialog page={page} onClose={() => setOpen(false)} />}
    </>
  );
}

function HeaderDialog({ page: opened, onClose }: { page: ListingPage; onClose: () => void }) {
  // Opened from the colleges screen, the dialog can switch between the colleges page and the courses page.
  const [page, setPage] = useState<ListingPage>(opened);
  const [value, setValue] = useState<ListingHeader | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  // What the dialog can edit: the page itself, or (colleges only) one selection of the menu.
  const [groups, setGroups] = useState<MenuGroup[]>([]);
  const [custom, setCustom] = useState<Set<string>>(new Set());
  const [groupLabel, setGroupLabel] = useState("");
  const [scope, setScope] = useState("");
  const [hasOwn, setHasOwn] = useState(true);
  const [reloads, setReloads] = useState(0);
  // The selection's page address: its default words, and the type code and number that never change.
  const [loaded, setLoaded] = useState<{ scope: string; words: string; code: string; id: number } | null>(null);
  const [slugDraft, setSlugDraft] = useState<string | null>(null);

  useEffect(() => {
    if (page !== "colleges" || !scope) return;
    let alive = true;
    loadListingAddress(scope).then((a) => alive && setLoaded(a ? { scope, ...a } : null));
    return () => {
      alive = false;
    };
  }, [page, scope, reloads]);
  // Only the address that belongs to what is selected now counts.
  const address = page === "colleges" && loaded?.scope === scope ? loaded : null;

  useEffect(() => {
    if (page !== "colleges") return;
    let alive = true;
    loadHeaderTargets(page).then((result) => {
      if (!alive) return;
      if (result.error !== undefined) return setError(result.error);
      setGroups(result.groups);
      setCustom(new Set(result.custom));
    });
    return () => {
      alive = false;
    };
  }, [page]);

  // Load the header for what is selected: when the dialog opens, when the selection changes, after a reset.
  useEffect(() => {
    let alive = true;
    loadListingHeader(page, scope || undefined).then((result) => {
      if (!alive) return;
      if ("error" in result) return setError(result.error);
      const { custom: own, ...fields } = result;
      setValue(fields);
      setHasOwn(own);
    });
    return () => {
      alive = false;
    };
  }, [page, scope, reloads]);

  const set = (patch: Partial<ListingHeader>) => {
    setValue((v) => (v ? { ...v, ...patch } : v));
    setSaved(false);
    setError(null);
  };

  const save = () => {
    if (!value) return;
    startTransition(async () => {
      const typed = (value.slug ?? "").replace(/^-+|-+$/g, "");
      const result = await saveListingHeader(page, { ...value, slug: typed === autoSlug ? "" : typed }, scope || undefined);
      if ("error" in result) return setError(result.error);
      setSaved(true);
      setHasOwn(true);
      if (scope) setCustom((c) => new Set(c).add(scope));
    });
  };

  // The courses page has one header only (no menu selections), so switching clears the selection too.
  const changePage = (next: ListingPage) => {
    if (next === page) return;
    setValue(null);
    setSaved(false);
    setError(null);
    setGroupLabel("");
    setScope("");
    setHasOwn(true);
    setSlugDraft(null);
    setPage(next);
  };

  // Choosing something else clears the form until its own header arrives, so the old text is never shown under the new name.
  const changeScope = (next: string) => {
    setValue(null);
    setSaved(false);
    setSlugDraft(null);
    setScope(next);
  };

  const reset = () => {
    startTransition(async () => {
      const result = await resetListingHeader(page, scope);
      if ("error" in result) return setError(result.error);
      setCustom((c) => {
        const next = new Set(c);
        next.delete(scope);
        return next;
      });
      setValue(null);
      setSlugDraft(null);
      setReloads((n) => n + 1);
    });
  };

  const group = groups.find((g) => g.label === groupLabel);
  const url = scope ? `/${page}?${scope}` : `/${page}`;

  // The address of this selection's list: the words (default made from the name, editable) and the fixed number.
  const hasAddress = !!address;
  const autoSlug = address?.words ?? "";
  const idCode = address ? `${address.code}${address.id}` : "";

  return (
    <AdminModal
      open
      onClose={onClose}
      size="lg"
      title={opened === "colleges" ? "Header management" : "Courses page header"}
      description={`The heading, author and introduction at the top of ${url}.`}
      footer={
        <div className="flex w-full items-center justify-end gap-3">
          {saved && <span className="mr-auto text-sm text-emerald-700">Saved.</span>}
          {!saved && scope && hasOwn && (
            <button type="button" onClick={reset} disabled={pending} className="mr-auto text-sm text-ink-soft underline hover:text-brand">
              Reset to the page&rsquo;s header
            </button>
          )}
          <button type="button" onClick={onClose} className="rounded-lg border border-line px-4 py-2 text-sm text-ink-soft hover:border-brand">
            {saved ? "Close" : "Cancel"}
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!value || pending}
            className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:opacity-50"
          >
            {pending ? "Saving…" : "Save"}
          </button>
        </div>
      }
    >
      {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>}
      {!value && !error && <p className="text-sm text-ink-soft">Loading…</p>}

      {opened === "colleges" && (
        <div role="group" aria-label="Page" className="mb-5 inline-flex rounded-lg border border-line bg-bg-alt p-1 text-sm font-semibold">
          {(["colleges", "courses"] as const).map((target) => (
            <button
              key={target}
              type="button"
              aria-pressed={page === target}
              onClick={() => changePage(target)}
              className={`rounded-md px-4 py-1.5 transition ${page === target ? "bg-brand text-white shadow-sm" : "text-ink-soft hover:text-brand"}`}
            >
              {target === "colleges" ? "Colleges page" : "Courses page"}
            </button>
          ))}
        </div>
      )}
      {page === "courses" && (
        <p className="mb-5 rounded-lg bg-brand-soft/60 px-4 py-2.5 text-xs text-brand-ink">
          This header is for the main Courses page, with every course showing. A narrowed list (a category, level or exam picked) writes its own heading and introduction; the author stays.
        </p>
      )}

      {page === "colleges" && (
        <div className="mb-5 rounded-xl border border-line bg-bg-alt p-4">
          <p className="text-xs font-semibold text-ink">This header shows when a visitor opens</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <select
              aria-label="Menu section"
              value={groupLabel}
              onChange={(e) => {
                setGroupLabel(e.target.value);
                changeScope("");
              }}
              className={SELECT}
            >
              <option value="">All colleges (the page&rsquo;s own header)</option>
              {groups.map((g) => (
                <option key={g.label} value={g.label}>
                  {g.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Menu selection"
              value={scope}
              disabled={!group}
              onChange={(e) => changeScope(e.target.value)}
              className={`${SELECT} disabled:opacity-50`}
            >
              <option value="">{group ? "Pick one…" : "—"}</option>
              {group?.items.map((item) => {
                const itemScope = scopeOfHref(item.href);
                return (
                  <option key={item.href} value={itemScope}>
                    {custom.has(itemScope) ? "● " : ""}
                    {item.label}
                  </option>
                );
              })}
            </select>
          </div>
          <p className="mt-2 text-xs text-ink-faint">
            {scope
              ? hasOwn
                ? "This selection has its own header. Saving changes it."
                : "This selection shows the page's header. Saving gives it one of its own."
              : "Used for the page and for every selection without its own header."}{" "}
            A &ldquo;●&rdquo; marks selections that already have their own.
          </p>
        </div>
      )}

      {value && (
        <div className="space-y-5">
          {hasAddress && (
            <div>
              <label htmlFor="lh-slug" className="block text-xs font-semibold text-ink">Page address</label>
              <div className="mt-1.5 flex items-center overflow-hidden rounded-lg border border-line bg-bg focus-within:border-brand">
                <span className="shrink-0 bg-bg-alt px-3 py-2 text-sm text-ink-faint">/</span>
                <input
                  id="lh-slug"
                  value={slugDraft ?? (value.slug || autoSlug)}
                  maxLength={120}
                  onChange={(e) => {
                    const text = e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "");
                    setSlugDraft(text);
                    set({ slug: text.replace(/-+$/, "") === autoSlug ? "" : text });
                  }}
                  className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-ink focus:outline-none"
                />
                <span className="shrink-0 bg-bg-alt px-3 py-2 text-sm font-semibold text-ink-soft" title="The number never changes">-{idCode}</span>
              </div>
              <p className="mt-1 text-xs text-ink-faint">
                The words are yours to change (generated: <span className="font-medium">{autoSlug}</span>); the ending <span className="font-medium">-{idCode}</span> is fixed and is what finds the page, so an address with older words still opens and goes to the current one. Lowercase letters, numbers and dashes.
                {value.slug && value.slug !== autoSlug ? (
                  <> <button type="button" onClick={() => { setSlugDraft(null); set({ slug: "" }); }} className="font-semibold text-brand hover:underline">Use the generated words</button></>
                ) : null}
              </p>
            </div>
          )}
          <div>
            <label htmlFor="lh-title" className="block text-xs font-semibold text-ink">Heading</label>
            <input id="lh-title" value={value.title} maxLength={120} placeholder={page === "courses" ? "Courses" : "Written from the filters, e.g. MBA Colleges in Pune"} onChange={(e) => set({ title: e.target.value })} className={INPUT} />
            <p className="mt-1 text-xs text-ink-faint">Leave empty to use the automatic heading.</p>
          </div>
          <label className="flex items-start gap-3 rounded-lg border border-line bg-bg-alt px-4 py-3">
            <input
              type="checkbox"
              checked={!value.hideAuthor}
              onChange={(e) => set({ hideAuthor: !e.target.checked })}
              className="mt-0.5 h-4 w-4 accent-brand"
            />
            <span>
              <span className="block text-xs font-semibold text-ink">Show the author section</span>
              <span className="block text-xs text-ink-faint">Off: the author and the left column are removed, and the breadcrumb and heading start at the left edge.</span>
            </span>
          </label>
          <div className={`grid gap-4 sm:grid-cols-2 ${value.hideAuthor ? "pointer-events-none opacity-50" : ""}`}>
            <div>
              <label htmlFor="lh-name" className="block text-xs font-semibold text-ink">Author name</label>
              <input id="lh-name" value={value.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} className={INPUT} />
              <p className="mt-1 text-xs text-ink-faint">Leave empty to hide the author.</p>
            </div>
            <div>
              <label htmlFor="lh-role" className="block text-xs font-semibold text-ink">Author role</label>
              <input id="lh-role" value={value.role} maxLength={80} placeholder="Assistant Manager" onChange={(e) => set({ role: e.target.value })} className={INPUT} />
            </div>
            <div className="sm:col-span-2 sm:max-w-xs">
              <p className="text-xs font-semibold text-ink">Author photo</p>
              <ImageUploadField kind="logo" value={value.photo} onChange={(photo) => set({ photo })} fallbackNote="A circle with the author's initial." />
            </div>
          </div>

          <div>
            <label htmlFor="lh-intro" className="block text-xs font-semibold text-ink">Introduction</label>
            <textarea
              id="lh-intro"
              rows={9}
              maxLength={4000}
              value={value.intro}
              onChange={(e) => set({ intro: e.target.value })}
              className={INPUT}
            />
            <p className="mt-1 text-xs text-ink-faint">
              Shown under the heading. The first paragraph is always visible; the rest sit behind &ldquo;Read More&rdquo;. Separate paragraphs with a blank line. Leave empty to show a short guide the page writes from its own data.
            </p>
          </div>
        </div>
      )}
    </AdminModal>
  );
}
