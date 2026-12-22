"use client";

import { sameScore } from "@/lib/rank-tie";
import { useState } from "react";
import { createRanking, saveRanking, deleteRanking, setArchived } from "@/lib/admin-actions";
import type { AdminRanking, AdminRankingEntry } from "@/lib/api";
import { AdminSubsection } from "@/components/admin/admin-section";
import { ResourceAdmin, FieldGrid } from "@/components/admin/resource-admin";
import { TextField, SelectField, NameSlugFields } from "@/components/admin/admin-fields";

type Row = { collegeSlug: string; rank: string; score: string; sponsored: boolean; priority: string };

/**
 * The ordered college list. Rows are edited in place and written to one hidden
 * field as JSON, so a save always carries the whole list. The API checks each
 * college exists, appears once, and has a unique rank.
 */
function EntriesEditor({
  colleges,
  initial,
  stream,
}: {
  colleges: { slug: string; name: string; stream?: string }[];
  initial: AdminRankingEntry[];
  stream?: string;
}) {
  const [rows, setRows] = useState<Row[]>(() =>
    initial.map((e) => ({ collegeSlug: e.collegeSlug, rank: e.rank === null ? "" : String(e.rank), score: e.score ?? "", sponsored: e.rank === null, priority: e.priority ? String(e.priority) : "" })),
  );
  const used = new Set(rows.map((r) => r.collegeSlug));
  const nameOf = (slug: string) => colleges.find((c) => c.slug === slug)?.name ?? slug;

  const update = (index: number, patch: Partial<Row>) =>
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const serialized = JSON.stringify(
    rows.map((r) => ({
      collegeSlug: r.collegeSlug,
      // A sponsored college has no rank; it is listed first, in order of its priority.
      rank: r.sponsored ? null : /^\d+$/.test(r.rank) ? Number(r.rank) : r.rank,
      priority: r.sponsored && /^\d+$/.test(r.priority) ? Number(r.priority) : null,
      score: r.score.trim() === "" ? null : r.score.trim(),
    })),
  );

  const available = colleges.filter((c) => !used.has(c.slug));
  // Colleges with the same score may share a rank. A row that repeats one says who with, or why it cannot be saved.
  const sharedWith = (row: Row) => (!row.sponsored && /^\d+$/.test(row.rank) ? rows.filter((r) => r !== row && !r.sponsored && r.rank.trim() === row.rank.trim()) : []);
  const note = (row: Row) => {
    const others = sharedWith(row);
    if (others.length === 0) return null;
    const clash = others.find((r) => !sameScore(r.score, row.score));
    return clash
      ? { tie: false, text: `Rank ${row.rank} is already held by ${nameOf(clash.collegeSlug)} with a different score. Use the same score to share the rank, or change the rank.` }
      : { tie: true, text: `Joint rank ${row.rank}: shared with ${others.map((r) => nameOf(r.collegeSlug)).join(", ")} (same score).` };
  };

  return (
    <div className="space-y-3">
      <input type="hidden" name="entries" value={serialized} />

      {rows.length === 0 && <p className="text-sm text-ink-soft">No colleges in this list yet.</p>}

      <ul className="space-y-2">
        {rows.map((row, index) => (
          <li key={row.collegeSlug} className="grid grid-cols-[minmax(0,1fr)_5rem_6rem_auto] items-end gap-2">
            <div className="min-w-0">
              <label className="block text-xs font-semibold text-ink" htmlFor={`entry-${index}-college`}>
                College
              </label>
              <p id={`entry-${index}-college`} className="mt-1.5 truncate text-sm text-ink">
                {nameOf(row.collegeSlug)}
              </p>
            </div>
            {row.sponsored ? (
              <div>
                <label className="block text-xs font-semibold text-ink" htmlFor={`entry-${index}-priority`}>
                  Priority
                </label>
                <input
                  id={`entry-${index}-priority`}
                  type="number"
                  min="1"
                  max="999"
                  placeholder="1 = first"
                  value={row.priority}
                  onChange={(e) => update(index, { priority: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-line bg-bg px-2 py-1.5 text-sm text-ink focus:border-brand focus:outline-none"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-ink" htmlFor={`entry-${index}-rank`}>
                  Rank
                </label>
                <input
                  id={`entry-${index}-rank`}
                  type="number"
                  min="1"
                  value={row.rank}
                  onChange={(e) => update(index, { rank: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-line bg-bg px-2 py-1.5 text-sm text-ink focus:border-brand focus:outline-none"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-ink" htmlFor={`entry-${index}-score`}>
                Score
              </label>
              <input
                id={`entry-${index}-score`}
                type="number"
                min="0"
                max="100"
                step="0.01"
                placeholder="0–100"
                value={row.score}
                onChange={(e) => update(index, { score: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-line bg-bg px-2 py-1.5 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>
            <button
              type="button"
              aria-label={`Remove ${nameOf(row.collegeSlug)}`}
              onClick={() => setRows((prev) => prev.filter((_, i) => i !== index))}
              className="rounded-lg border border-line px-2.5 py-1.5 text-sm text-ink-soft transition hover:border-red-700 hover:text-red-700"
            >
              Remove
            </button>
            {note(row) && (
              <p
                role={note(row)!.tie ? "status" : "alert"}
                className={`col-span-full -mt-1 rounded-lg border px-3 py-1.5 text-xs ${note(row)!.tie ? "border-sky-200 bg-sky-50 text-sky-900" : "border-amber-300 bg-amber-50 text-amber-900"}`}
              >
                {note(row)!.text}
              </p>
            )}
            <label className="col-span-full -mt-1 flex cursor-pointer items-center gap-2 text-xs text-ink-soft">
              <input
                type="checkbox"
                role="switch"
                checked={row.sponsored}
                onChange={(e) => update(index, { sponsored: e.target.checked })}
                className="h-4 w-4 accent-[var(--color-brand)]"
              />
              Sponsored: no rank, listed at the top in order of priority
            </label>
          </li>
        ))}
      </ul>

      <AddEntry
        available={available}
        stream={stream}
        onAdd={(slug) => setRows((prev) => [...prev, { collegeSlug: slug, rank: String(Math.max(0, ...prev.map((r) => (!r.sponsored && /^\d+$/.test(r.rank) ? Number(r.rank) : 0))) + 1), score: "", sponsored: false, priority: "" }])}
      />
    </div>
  );
}

function AddEntry({
  available,
  stream,
  onAdd,
}: {
  available: { slug: string; name: string; stream?: string }[];
  stream?: string;
  onAdd: (slug: string) => void;
}) {
  const [picking, setPicking] = useState("");
  // If the ranking list is stream-scoped, offer matching stream colleges first
  const filtered = stream
    ? available.filter((c) => !c.stream || c.stream.toLowerCase() === stream.toLowerCase())
    : available;
  const list = filtered.length > 0 ? filtered : available;

  if (available.length === 0) return <p className="text-xs text-ink-faint">Every college is already in this list.</p>;
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="min-w-60 flex-1">
        <label className="block text-xs font-semibold text-ink" htmlFor="entry-add">
          Add a college {stream ? `(${stream})` : ""}
        </label>
        <select
          id="entry-add"
          value={picking}
          onChange={(e) => setPicking(e.target.value)}
          className="mt-1.5 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
        >
          <option value="">Choose a college</option>
          {list.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}{c.stream && c.stream !== stream ? ` (${c.stream})` : ""}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        disabled={!picking}
        onClick={() => {
          onAdd(picking);
          setPicking("");
        }}
        className="rounded-lg border border-brand px-3 py-2 text-sm font-semibold text-brand transition hover:bg-brand hover:text-white disabled:opacity-40"
      >
        Add to list
      </button>
    </div>
  );
}

const STREAMS = ["Management", "Engineering", "Medical", "Science", "Arts", "Commerce", "Pharmacy", "Law"];

/**
 * Ranking lists: the details and the ordered colleges, edited together on one
 * tab. A single tab matters here: the form submits only the fields that are
 * mounted, so splitting the list and its details across tabs would drop unsaved
 * edits when switching between them.
 */
export function RankingsAdmin({
  lists,
  colleges,
}: {
  lists: AdminRanking[];
  colleges: { slug: string; name: string; stream?: string }[];
}) {
  const currentYear = new Date().getFullYear();
  return (
    <ResourceAdmin<AdminRanking>
      title="Rankings"
      description="Ordered college lists from NIRF and other authorities. Collections and college pages use these orders."
      addLabel="Add ranking list"
      addDescription="Details first, then the colleges in rank order. The slug cannot change later."
      rows={lists}
      isArchived={(list) => !!list.archived}
      onArchive={(list, archived) => setArchived("rankings", list.slug, archived)}
      onDelete={(list) => deleteRanking(list.slug)}
      getKey={(list) => list.slug}
      searchIn={(list) => [list.name, list.authority, list.stream ?? "", String(list.year)]}
      searchPlaceholder="Search name, authority, stream"
      columns={[
        {
          key: "name",
          label: "Ranking list",
          className: "text-ink",
          render: (list) => (
            <>
              <p className="font-medium text-ink">{list.name}</p>
              <p className="text-xs text-ink-faint">{list.slug}</p>
            </>
          ),
        },
        { key: "authority", label: "Authority", render: (list) => list.authority },
        { key: "year", label: "Year", render: (list) => String(list.year) },
        { key: "stream", label: "Stream", render: (list) => list.stream ?? "—" },
        { key: "colleges", label: "Colleges", render: (list) => list.entries.length.toLocaleString("en-IN") },
      ]}
      renderView={(list) => (
        <div className="space-y-6">
          <AdminSubsection title="List details">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-xs text-ink-faint">Authority</dt>
                <dd className="mt-0.5 font-medium text-ink">{list.authority}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-faint">Year</dt>
                <dd className="mt-0.5 font-medium text-ink">{list.year}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-faint">Stream</dt>
                <dd className="mt-0.5 font-medium text-ink">{list.stream ?? "Overall"}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-faint">Colleges</dt>
                <dd className="mt-0.5 font-medium text-ink">{list.entries.length}</dd>
              </div>
            </dl>
          </AdminSubsection>

          <AdminSubsection title="Ordered colleges">
            {list.entries.length === 0 ? (
              <p className="text-sm text-ink-soft">No colleges in this list yet.</p>
            ) : (
              <ol className="space-y-1 text-sm text-ink-soft">
                {list.entries.map((entry) => {
                  const name = colleges.find((c) => c.slug === entry.collegeSlug)?.name ?? entry.collegeSlug;
                  return (
                    <li key={entry.collegeSlug}>
                      <span className="tabular-nums text-ink">#{entry.rank}</span> · {name}
                      {entry.score ? ` · ${entry.score}` : ""}
                    </li>
                  );
                })}
              </ol>
            )}
          </AdminSubsection>
        </div>
      )}
      editTabs={[
        {
          id: "ranking",
          label: "Ranking",
          render: (list) => (
            <div className="space-y-6">
              <FieldGrid>
                <TextField label="Name" name="name" defaultValue={list.name} required maxLength={300} />
                <TextField label="Short name" name="shortName" defaultValue={list.shortName ?? ""} maxLength={100} hint="Used where space is tight (the header menu). Empty: the full name." />
                <TextField label="Authority" name="authority" defaultValue={list.authority} required maxLength={200} />
                <TextField
                  label="Year"
                  name="year"
                  type="number"
                  defaultValue={String(list.year)}
                  min={1990}
                  max={currentYear + 1}
                  required
                />
                <SelectField label="Stream" name="stream" defaultValue={list.stream ?? ""} options={["", ...STREAMS]} />
              </FieldGrid>
              <EntriesEditor colleges={colleges} initial={list.entries} stream={list.stream ?? undefined} />
            </div>
          ),
        },
      ]}
      onSave={(list, data) => saveRanking(list.slug, data)}
      onAdd={(data) => createRanking(undefined, data)}
      renderAddForm={() => (
        <>
          <NameSlugFields nameLabel="Name" namePlaceholder="NIRF Management Rankings 2026" slugPlaceholder="nirf-management-2026" nameMaxLength={300} />
          <TextField label="Short name" name="shortName" placeholder="NIRF Mgmt 2026" maxLength={100} hint="Used where space is tight (the header menu). Empty: the full name." />
          <TextField label="Authority" name="authority" placeholder="NIRF" required maxLength={200} />
          <TextField
            label="Year"
            name="year"
            type="number"
            placeholder={String(currentYear)}
            min={1990}
            max={currentYear + 1}
            required
          />
          <SelectField label="Stream" name="stream" options={["", ...STREAMS]} />
          <div className="sm:col-span-2">
            <EntriesEditor colleges={colleges} initial={[]} />
          </div>
        </>
      )}
    />
  );
}
