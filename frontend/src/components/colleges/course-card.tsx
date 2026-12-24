import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Building2, CheckCircle2, Clock, GraduationCap, IndianRupee, ListChecks, Sparkles } from "lucide-react";
import type { CourseCatalogue } from "@/lib/api";
import { eligibilityLines } from "@/lib/eligibility";
import { canonicalCollegesHref } from "@/lib/listing-url";

/**
 * A row on the /courses listing, built like the college listing card: a bar down the left edge that grows
 * when the card is pointed at, a big figure on the left (how many colleges teach it), the name and a line
 * about it, labelled facts, and the buttons.
 *
 * Laid out to use the card's width: the key facts sit beside the name, and the specialisations, eligibility
 * and buttons share one row under it. Whatever does not fit is cut with "…" (or "+N more"), and pointing at it
 * (or tabbing to it) shows the rest in a small popover.
 *
 * What a visitor is really choosing is the end of the path (MBA, then Finance), so the specialisations get
 * a band of their own, each one a link to the colleges that teach exactly that. The specialisation picked
 * in the filters is drawn solid.
 */

/** How many specialisations show as chips before "+N more". */
const SPEC_CHIPS = 4;
/** How many eligibility lines show before the rest move into the popover. */
const ELIGIBILITY_LINES = 2;
/** A figure longer than this may be cut, so it gets a popover with the whole of it. */
const LONG = 22;

export function CourseCard({ course, activeSpecialisation }: { course: CourseCatalogue; activeSpecialisation?: string }) {
  const href = `/courses/${course.slug}`;
  const colleges = canonicalCollegesHref(`/colleges?course=${encodeURIComponent(course.name)}`);
  const specs = [...(course.specialisations ?? [])].sort((a, b) => {
    // The one picked first, then the most offered.
    if (activeSpecialisation) {
      if (a.name === activeSpecialisation) return -1;
      if (b.name === activeSpecialisation) return 1;
    }
    return b.collegeCount - a.collegeCount || a.name.localeCompare(b.name);
  });
  const shownSpecs = specs.slice(0, SPEC_CHIPS);
  const moreSpecs = specs.slice(SPEC_CHIPS);
  const exams = course.examsAccepted;
  const eligibility = eligibilityLines(course.eligibility);
  const modes = course.modes.join(" · ");
  const hasFacts = Boolean(course.duration || course.averageFees || exams.length > 0);

  const specLink = (s: (typeof specs)[number], solid: boolean) => (
    <Link
      href={`${colleges}&specialisation=${encodeURIComponent(s.name)}`}
      title={s.name}
      className={`inline-flex max-w-[14rem] items-center gap-2 rounded-full border px-3 py-1 text-sm font-bold transition hover:-translate-y-0.5 ${
        solid ? "border-brand bg-brand text-white shadow-sm" : "border-brand/40 bg-surface text-brand-ink hover:border-brand hover:bg-brand hover:text-white"
      }`}
    >
      <span className="truncate">{s.name}</span>
      <span className={`shrink-0 text-xs font-semibold ${solid ? "text-white/85" : "text-ink-soft"}`}>{s.collegeCount.toLocaleString("en-IN")}</span>
    </Link>
  );

  return (
    // No overflow-hidden: the popovers must reach past the card's edge. The hovered card rises above its neighbours.
    <article className="@container group relative rounded-2xl border border-line bg-surface transition duration-300 focus-within:z-20 hover:z-20 hover:-translate-y-1 hover:border-brand/40 hover:shadow-[0_14px_32px_-14px_rgba(177,36,62,0.4)]">
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 origin-top scale-y-[0.35] rounded-l-2xl bg-brand transition duration-300 group-hover:scale-y-100" />

      {course.level && (
        <span className="absolute right-0 top-0 rounded-bl-xl rounded-tr-2xl bg-brand-ink px-3 py-1 text-xs font-bold tracking-wide text-white">{course.level}</span>
      )}

      {/* The corner ribbon is 24px tall. The content starts below it rather than reserving room to its right: a
          ranking or status name is often wider than any fixed reservation, and on a phone it ran over the title. */}
      <div className={`flex gap-4 p-5 pl-6 @2xl:gap-5 ${course.level ? "pt-9" : ""}`}>
        <div className="hidden w-[6.25rem] shrink-0 flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-brand-soft to-bg-alt px-2 py-3 text-center @lg:flex" aria-label={`Offered by ${course.collegeCount} colleges`}>
          <Building2 className="h-5 w-5 text-gold transition group-hover:-rotate-12" aria-hidden="true" />
          <span className="mt-0.5 bg-gradient-to-b from-brand to-brand-ink bg-clip-text font-display text-4xl font-extrabold leading-none tracking-tight text-transparent transition duration-300 group-hover:scale-110">
            {course.collegeCount.toLocaleString("en-IN")}
          </span>
          <span className="mt-1.5 text-xs font-bold text-brand">{course.collegeCount === 1 ? "College" : "Colleges"}</span>
        </div>

        <div className="min-w-0 flex-1 space-y-4">
          {/* Row 1: who the course is, and its key facts beside it (they used to sit under everything else). */}
          <div className="flex flex-col gap-4 @4xl:flex-row @4xl:items-center">
            <div className="flex min-w-0 flex-1 items-start gap-4">
              <span aria-hidden className="grid h-16 w-16 shrink-0 place-items-center rounded-xl border border-line bg-brand-soft text-brand transition duration-300 group-hover:rotate-[-3deg] group-hover:scale-105">
                <GraduationCap className="h-8 w-8" />
              </span>
              <div className="min-w-0">
                <Link href={href} className="inline-block py-px font-display text-lg font-bold leading-snug text-ink transition hover:text-brand @2xl:text-xl">
                  {course.name}
                </Link>
                {course.fullName && course.fullName !== course.name && (
                  <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm italic text-brand-ink/80">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-gold" aria-hidden="true" />
                    <More full={course.fullName} long={course.fullName.length > 40}>{course.fullName}</More>
                  </p>
                )}
                <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
                  <span className="rounded-full border border-line bg-bg-alt px-2.5 py-0.5 text-xs font-semibold text-ink-soft">{course.stream}</span>
                  {modes && <More full={modes} long={modes.length > 32}><span className="text-ink-soft">{modes}</span></More>}
                </div>
              </div>
            </div>

            {/* Only what was added in the admin: a figure that was never entered is not shown. */}
            {hasFacts && (
              <dl className="grid shrink-0 grid-cols-3 gap-x-5 rounded-xl border border-line-soft bg-bg-alt/60 px-4 py-3 text-sm @4xl:w-[27rem]">
                {course.duration && (
                  <Fact icon={Clock} label="Duration">
                    <More full={course.duration} long={course.duration.length > LONG}>{course.duration}</More>
                  </Fact>
                )}
                {course.averageFees && (
                  <Fact icon={IndianRupee} label="Average fees">
                    <More full={course.averageFees} long={course.averageFees.length > LONG}>{course.averageFees}</More>
                  </Fact>
                )}
                {exams.length > 0 && (
                  <Fact icon={GraduationCap} label="Exams accepted">
                    <More
                      long={exams.length > 1 || exams[0].length > LONG}
                      full={
                        <ul className="space-y-1">
                          {exams.map((e) => <li key={e}>{e}</li>)}
                        </ul>
                      }
                      title="Exams accepted"
                    >
                      {exams[0]}
                      {exams.length > 1 && <span className="font-semibold text-brand"> +{exams.length - 1}</span>}
                    </More>
                  </Fact>
                )}
              </dl>
            )}
          </div>

          {/* Row 2: specialisations, eligibility and the buttons side by side. */}
          {/* With no eligibility the specialisations take its place, so no empty column is left in the middle. */}
          <div className={`grid gap-3 ${eligibility.length > 0 ? "@3xl:grid-cols-2 @5xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_auto]" : "@3xl:grid-cols-[minmax(0,1fr)_auto]"}`}>
            {/* The end of the path: the specialisations, each opening the colleges that teach exactly that. */}
            <div className="min-w-0 rounded-xl border border-brand/20 bg-gradient-to-r from-brand-soft/70 to-bg-alt/40 px-4 py-3">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-brand">
                <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                Specialisations
                {specs.length > 0 && <span className="rounded-full bg-brand px-1.5 py-px text-xs text-white">{specs.length}</span>}
              </p>
              {specs.length > 0 ? (
                <ul className="mt-2 flex flex-wrap items-center gap-2">
                  {shownSpecs.map((s) => (
                    <li key={s.slug} className="min-w-0">{specLink(s, s.name === activeSpecialisation)}</li>
                  ))}
                  {moreSpecs.length > 0 && (
                    <li>
                      <More
                        long
                        title={`${moreSpecs.length} more specialisation${moreSpecs.length === 1 ? "" : "s"}`}
                        full={
                          <ul className="flex flex-wrap gap-2">
                            {moreSpecs.map((s) => <li key={s.slug}>{specLink(s, s.name === activeSpecialisation)}</li>)}
                          </ul>
                        }
                      >
                        <span className="inline-flex rounded-full border border-dashed border-brand/50 px-3 py-1 text-sm font-bold text-brand">+{moreSpecs.length} more</span>
                      </More>
                    </li>
                  )}
                </ul>
              ) : (
                <p className="mt-1 text-sm text-ink-soft">A single programme, with no specialisations.</p>
              )}
            </div>

            {eligibility.length > 0 ? (
              <div className="min-w-0 rounded-xl border border-emerald-200/70 bg-emerald-50/40 px-4 py-3">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Eligibility
                </p>
                <More
                  block
                  long={eligibility.length > ELIGIBILITY_LINES || eligibility.some((l) => l.length > 48)}
                  title="Eligibility"
                  full={<EligibilityLines lines={eligibility} />}
                >
                  <EligibilityLines lines={eligibility.slice(0, ELIGIBILITY_LINES)} clamp />
                  {eligibility.length > ELIGIBILITY_LINES && <p className="mt-0.5 pl-5 text-xs font-semibold text-brand">+{eligibility.length - ELIGIBILITY_LINES} more</p>}
                </More>
              </div>
            ) : null}

            <div
              className={`flex shrink-0 items-center gap-2 ${
                eligibility.length > 0 ? "@3xl:col-span-2 @3xl:justify-end @5xl:col-span-1" : ""
              } @5xl:flex-col @5xl:items-stretch @5xl:justify-center ${eligibility.length > 0 ? "" : "@3xl:flex-col @3xl:items-stretch @3xl:justify-center"}`}
            >
              <Link
                href={activeSpecialisation ? `${colleges}&specialisation=${encodeURIComponent(activeSpecialisation)}` : colleges}
                className="inline-flex items-center justify-center rounded-lg border border-brand px-4 py-2 text-sm font-semibold text-brand transition hover:bg-brand-soft"
              >
                View Colleges
              </Link>
              <Link href={href} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark">
                Details
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

function Fact({ icon: Icon, label, children }: { icon: typeof Clock; label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-ink-faint">
        <Icon className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
        {label}
      </dt>
      <dd className="mt-1 min-w-0 font-medium text-ink">{children}</dd>
    </div>
  );
}

function EligibilityLines({ lines, clamp = false }: { lines: string[]; clamp?: boolean }) {
  return (
    <ul className="mt-1.5 space-y-0.5 text-sm">
      {lines.map((line) => (
        <li key={line} className="flex min-w-0 items-start gap-1.5 text-ink-soft">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
          <span className={`min-w-0 ${clamp ? "truncate" : ""}`}>{line}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Text cut to fit with "…". When `long`, pointing at it (or tabbing to it) opens a small popover with the whole of
 * it, `full`. Plain CSS, so it works in a server component and needs no script.
 */
function More({ children, full, long = false, title, block = false }: { children: ReactNode; full: ReactNode; long?: boolean; title?: string; block?: boolean }) {
  const shown = block ? <div className="min-w-0">{children}</div> : <span className="block min-w-0 truncate">{children}</span>;
  if (!long) return shown;
  return (
    <span tabIndex={0} className={`group/more relative min-w-0 cursor-help outline-none focus-visible:rounded focus-visible:ring-2 focus-visible:ring-brand/40 ${block ? "block" : "inline-block max-w-full align-bottom"}`}>
      {shown}
      {/* The padding bridges the gap, so the pointer can move into the popover (its links stay clickable).
          display:none while closed, not visibility/opacity: a hidden-but-laid-out popover still widened the page
          (the courses listing scrolled sideways from 320px to 1024px). Capped to the screen on phones. */}
      <span
        role="tooltip"
        className="absolute left-0 top-full z-30 hidden pt-1.5 group-focus-within/more:block group-hover/more:block"
      >
        <span className="block w-max min-w-[12rem] max-w-[min(22rem,calc(100vw-3rem))] whitespace-normal rounded-xl border border-line bg-surface p-3 text-left text-sm font-medium not-italic text-ink shadow-[0_14px_32px_-12px_rgba(28,33,40,0.35)]">
          {title && <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-faint">{title}</span>}
          {full}
        </span>
      </span>
    </span>
  );
}
