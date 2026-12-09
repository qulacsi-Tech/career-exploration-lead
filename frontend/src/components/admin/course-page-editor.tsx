"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { saveCourseInfo } from "@/lib/admin-actions";
import type { AdminCourse, CourseInfo } from "@/lib/api";
import { ChipInput, DurationField, SelectInput, TextArea, TextInput } from "@/components/admin/college-editor/shared";
import { EligibilityPicker } from "@/components/admin/eligibility-picker";
import { ImageUploadField } from "@/components/admin/image-upload-field";

const MODES = ["Full Time", "Part Time", "Weekend", "Online", "Distance"];
const LEVELS = ["UG", "PG", "Diploma", "Doctorate"];
const LEVEL_LABELS: Record<string, string> = { UG: "UG (undergraduate)", PG: "PG (postgraduate)", Diploma: "Diploma", Doctorate: "Doctorate" };

type Draft = Required<CourseInfo>;

const draftOf = (c: AdminCourse): Draft => ({
  fullName: c.fullName && c.fullName !== c.name ? c.fullName : "",
  level: c.level ?? "",
  about: c.about ?? "",
  duration: c.duration ?? "",
  averageFees: c.averageFees ?? "",
  examsAccepted: c.examsAccepted ?? [],
  modes: c.modes ?? [],
  eligibility: c.eligibility ?? "",
  priority: c.priority ?? null,
  image: c.image ?? "",
});

/**
 * The "Course page" tab of a course in the Catalogue: everything its public page (/courses/<slug>) says. The heading
 * (full name and level), the About text, and the key facts: duration, average fees, study modes, exams and
 * eligibility. Saved on its own, with its own button, so it does not wait for the Details tab. A field left empty is
 * not shown on the page.
 */
export function CoursePageEditor({ course, exams }: { course: AdminCourse; exams: string[] }) {
  const router = useRouter();
  const [saved, setSaved] = useState<Draft>(() => draftOf(course));
  const [draft, setDraft] = useState<Draft>(saved);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const set = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setMessage(null);
  };

  const save = () => {
    setMessage(null);
    start(async () => {
      const result = await saveCourseInfo(course.slug, draft);
      if ("error" in result) return setMessage({ kind: "error", text: result.error });
      setSaved(draft);
      setMessage({ kind: "ok", text: "Saved. The course page shows this now." });
      router.refresh();
    });
  };

  return (
    // Enter in a box must not submit the edit form this tab sits in.
    <div className="space-y-5" onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT" && e.preventDefault()}>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/20 bg-brand-soft/40 px-4 py-3">
        <p className="max-w-xl text-sm text-ink-soft">
          What the page for <strong className="text-ink">{course.name}</strong> says. A field left empty is not shown. Saved with the button here, separately from the Details tab.
        </p>
        <div className="flex items-center gap-2">
          <a href={`/courses/${course.slug}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink-soft transition hover:border-brand hover:text-brand">
            View page <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <button type="button" onClick={save} disabled={pending || !dirty} className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:opacity-50">
            {pending ? "Saving…" : "Save course page"}
          </button>
        </div>
      </div>

      {message && <p role="status" className={`rounded-lg px-4 py-2.5 text-sm ${message.kind === "ok" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}>{message.text}</p>}

      <section className="space-y-4">
        <h4 className="text-sm font-semibold text-ink">Heading</h4>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <TextInput id={`cp-${course.slug}-full`} label="Full name" max={500} value={draft.fullName} onChange={(v) => set({ fullName: v })} placeholder="e.g. Bachelor of Commerce" hint={`Shown under ${course.name}. Empty: ${course.name}.`} />
          <SelectInput id={`cp-${course.slug}-level`} label="Level" value={draft.level} onChange={(v) => set({ level: v as Draft["level"] })} options={LEVELS} labels={LEVEL_LABELS} placeholder="Not set" hint="The tag in the page's corner." />
        </div>
      </section>

      <section className="space-y-3 border-t border-line pt-5">
        <h4 className="text-sm font-semibold text-ink">Page picture</h4>
        <p className="text-xs text-ink-faint">The square picture or logo beside the course name at the top of its page.</p>
        <div className="max-w-xl">
          <ImageUploadField kind="course_page" value={draft.image} onChange={(v) => set({ image: v })} fallbackNote="No picture. The page shows the usual icon." />
        </div>
      </section>

      <section className="space-y-4 border-t border-line pt-5">
        <h4 className="text-sm font-semibold text-ink">About</h4>
        <TextArea id={`cp-${course.slug}-about`} label={`About ${course.name}`} rows={6} max={4000} value={draft.about} onChange={(v) => set({ about: v })} hint="What the course is, who it suits and where it leads. Also the page's search description." />
      </section>

      <section className="space-y-4 border-t border-line pt-5">
        <h4 className="text-sm font-semibold text-ink">Key facts</h4>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <DurationField id={`cp-${course.slug}-duration`} label="Duration" value={draft.duration} onChange={(v) => set({ duration: v })} />
          <TextInput id={`cp-${course.slug}-fees`} label="Average fees" max={100} value={draft.averageFees} onChange={(v) => set({ averageFees: v })} placeholder="e.g. ₹4L - 20L" hint="An amount or a range." />
        </div>
        <ChipInput id={`cp-${course.slug}-modes`} label="Study modes" value={draft.modes} onChange={(v) => set({ modes: v })} suggestions={MODES} max={5} strict />
        <ChipInput id={`cp-${course.slug}-exams`} label="Exams accepted" value={draft.examsAccepted} onChange={(v) => set({ examsAccepted: v })} suggestions={exams} max={30} strict hint="Entrance exams from the exam directory. Listed in the page's Exams section." />
        <EligibilityPicker id={`cp-${course.slug}-elig`} value={draft.eligibility} onChange={(v) => set({ eligibility: v })} categories={course.streams} canAddToPool />
      </section>
    </div>
  );
}
