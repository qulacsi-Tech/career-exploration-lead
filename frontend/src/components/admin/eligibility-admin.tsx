"use client";

import { createEligibility, deleteEligibility, saveEligibility } from "@/lib/admin-actions";
import type { AdminEligibilityLine } from "@/lib/api";
import { AdminSubsection } from "@/components/admin/admin-section";
import { ResourceAdmin, FieldGrid } from "@/components/admin/resource-admin";
import { TextField, Field, NamesInput } from "@/components/admin/admin-fields";

/** Ticks for the categories a line is offered under. None ticked: every course. */
function CategoryTicks({ options, defaults = [] }: { options: string[]; defaults?: string[] }) {
  return (
    <fieldset className="sm:col-span-2">
      <legend className="block text-xs font-semibold text-ink">Offered for</legend>
      <p className="mt-0.5 text-[11px] text-ink-faint">Tick the categories whose courses should offer this line. Leave all unticked to offer it on every course.</p>
      {options.length === 0 ? (
        <p className="mt-1.5 text-sm text-ink-soft">No categories yet: the line is offered on every course.</p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-2">
          {options.map((name) => (
            <label key={name} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line px-3 py-1.5 text-sm text-ink has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:checked]:text-brand-ink">
              <input type="checkbox" name="categories" value={name} defaultChecked={defaults.includes(name)} className="h-4 w-4 accent-[var(--color-brand)]" />
              {name}
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}

/**
 * The common pool of eligibility lines, such as "10+2 with PCM, 50% marks". The course forms offer them as
 * checkboxes (the college editor's Courses & Fees, a course's colleges, a course's own info), so a line is written
 * once and ticked everywhere. Renaming a line renames it on every course that ticked it; removing one leaves those
 * courses as they are.
 */
export function EligibilityAdmin({ lines, categories }: { lines: AdminEligibilityLine[]; categories: string[] }) {
  const offered = (item: AdminEligibilityLine) => (item.categories.length > 0 ? item.categories.join(", ") : "Every course");
  return (
    <ResourceAdmin<AdminEligibilityLine>
      title="Eligibility"
      description="Reusable eligibility lines. The course forms show them as checkboxes, so they are ticked rather than typed again for every college."
      addLabel="Add eligibility"
      addDescription="One or more lines, and the categories whose courses should offer them."
      rows={lines}
      getKey={(item) => item.id}
      searchIn={(item) => [item.text, offered(item)]}
      searchPlaceholder="Search eligibility or category"
      columns={[
        { key: "text", label: "Eligibility", className: "text-ink", render: (item) => <p className="max-w-xl font-medium text-ink">{item.text}</p> },
        { key: "categories", label: "Offered for", render: offered },
        { key: "used", label: "Used on", render: (item) => (item.usedBy > 0 ? `${item.usedBy.toLocaleString("en-IN")} ${item.usedBy === 1 ? "course" : "courses"}` : "—") },
      ]}
      renderView={(item) => (
        <AdminSubsection title="Details">
          <dl className="grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
            <Field label="Eligibility" value={item.text} />
            <Field label="Offered for" value={offered(item)} />
            <Field label="Used on" value={`${item.usedBy.toLocaleString("en-IN")} course entries`} />
          </dl>
        </AdminSubsection>
      )}
      editTabs={[
        {
          id: "basic",
          label: "Details",
          render: (item) => (
            <FieldGrid>
              <div className="sm:col-span-2">
                <TextField label="Eligibility" name="name" defaultValue={item.text} required maxLength={200} />
                <p className="mt-1 text-[11px] text-ink-faint">New words replace the old ones on every course that ticked this line.</p>
              </div>
              <CategoryTicks options={categories} defaults={item.categories} />
            </FieldGrid>
          ),
        },
      ]}
      onSave={(item, data) => saveEligibility(item.id, data)}
      onAdd={(data) => createEligibility(undefined, data)}
      onBulkDelete={(rows) => deleteEligibility(rows.map((r) => r.id))}
      renderAddForm={() => (
        <>
          <NamesInput label="Eligibility lines" name="name" placeholder="10+2 with PCM, 50% marks" maxLength={200} hint="Press Enter after each line to add more than one." className="sm:col-span-2" />
          <CategoryTicks options={categories} />
        </>
      )}
    />
  );
}
