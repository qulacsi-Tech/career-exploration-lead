"use client";

import { useId, useMemo, useState } from "react";

type Option = { slug: string; name: string };

/**
 * Search the other courses and pick the ones that count as this one (MBA: PGDM, BBA). The picks go with the form as
 * `similarCourses`; `similarCoursesSet` tells the save that the list is on this form, so an empty one clears it.
 */
export function SimilarCoursesPicker({
  options,
  defaultSlugs,
  courseName,
  className,
}: {
  options: Option[];
  defaultSlugs: string[];
  courseName: string;
  className?: string;
}) {
  const [picked, setPicked] = useState<string[]>(defaultSlugs.filter((s) => options.some((o) => o.slug === s)));
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const listId = useId();

  const byslug = useMemo(() => new Map(options.map((o) => [o.slug, o.name])), [options]);
  const matches = useMemo(() => {
    const q = text.trim().toLowerCase();
    return options.filter((o) => !picked.includes(o.slug) && (!q || o.name.toLowerCase().includes(q))).slice(0, 8);
  }, [options, picked, text]);

  const add = (slug: string) => {
    setPicked((p) => (p.includes(slug) ? p : [...p, slug]));
    setText("");
  };

  return (
    <div className={className}>
      <label htmlFor={`${listId}-search`} className="block text-xs font-semibold text-ink">
        Similar courses
      </label>
      <input type="hidden" name="similarCoursesSet" value="1" />
      {picked.length > 0 && (
        <ul className="mt-1.5 flex flex-wrap gap-2">
          {picked.map((slug) => (
            <li key={slug} className="flex items-center gap-1.5 rounded-full border border-brand bg-brand-soft py-1 pl-3 pr-1.5 text-sm text-brand">
              {byslug.get(slug) ?? slug}
              <input type="hidden" name="similarCourses" value={slug} />
              <button
                type="button"
                aria-label={`Remove ${byslug.get(slug) ?? slug}`}
                onClick={() => setPicked((p) => p.filter((s) => s !== slug))}
                className="flex h-5 w-5 items-center justify-center rounded-full text-base leading-none hover:bg-brand hover:text-white"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative mt-1.5">
        <input
          id={`${listId}-search`}
          value={text}
          autoComplete="off"
          placeholder="Search a course to add, such as PGDM"
          role="combobox"
          aria-expanded={open && matches.length > 0}
          aria-controls={listId}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            // Enter picks the first match instead of saving the form.
            if (e.key === "Enter") {
              e.preventDefault();
              if (matches[0]) add(matches[0].slug);
            }
            if (e.key === "Escape") setOpen(false);
            if (e.key === "Backspace" && !text && picked.length > 0) setPicked((p) => p.slice(0, -1));
          }}
          className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand"
        />
        {open && matches.length > 0 && (
          <ul id={listId} role="listbox" className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-line bg-surface py-1 shadow-lg">
            {matches.map((o) => (
              <li key={o.slug} role="option" aria-selected={false}>
                <button
                  type="button"
                  // Before the input loses focus, or the list closes first and the click is lost.
                  onMouseDown={(e) => {
                    e.preventDefault();
                    add(o.slug);
                  }}
                  className="block w-full px-3 py-2 text-left text-sm text-ink hover:bg-brand-soft hover:text-brand"
                >
                  {o.name}
                </button>
              </li>
            ))}
          </ul>
        )}
        {open && text.trim() && matches.length === 0 && (
          <p className="absolute z-20 mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink-soft shadow-lg">No other course matches “{text.trim()}”.</p>
        )}
      </div>
      <p className="mt-1.5 text-xs text-ink-faint">
        The college list for {courseName} also shows colleges that offer these, and its page address carries all the names. The link works both ways.
      </p>
    </div>
  );
}
