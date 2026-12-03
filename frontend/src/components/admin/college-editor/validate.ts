import type { CollegeRecord } from "@/lib/api";
import { withoutBrokenImages } from "@/lib/rich-text";
import { batchLabel } from "@/lib/batch";
import {
  NEWS_YEAR_MIN,
  REVIEW_MIN_CHARS,
  TAG_MAX_CHARS,
  amountProblem,
  batchProblem,
  dateProblem,
  durationProblem,
  feeRangeProblem,
  nameProblem,
  packageProblem,
  ratioProblem,
  scoreProblem,
  awardYearProblem,
  yearProblem,
} from "@/lib/college-rules";

/*
  The checks the college editor runs as you type, one list per tab. They mirror the server's
  (routers/admin_college_record.py, schemas/college_detail.py and core/college_rules.py, with
  lib/college-rules.ts as the shared half), which has the last word: this is only so a mistake is
  shown on the tab it is on before Save, not after.

  A value is never quietly corrected. If it is wrong it is reported here and Save waits.
*/

export type TabId =
  | "info"
  | "courses"
  | "reviews"
  | "admissions"
  | "placements"
  | "cutoffs"
  | "rankings"
  | "awards"
  | "gallery"
  | "infrastructure"
  | "faculty"
  | "compare"
  | "qna"
  | "scholarships"
  | "news"
  | "seo"
  | "pagetext"
  | "administrative";

const SITE_OR_HTTPS = /^(\/[^\s]*|https:\/\/[^\s]+)?$/;
const HTTPS = /^(https:\/\/[^\s]+)?$/;

const empty = (...texts: (string | null | undefined)[]) => texts.every((t) => !t || !t.trim());

/**
 * The record as it is saved: a row that was added and never typed in is dropped (so adding one does not
 * start a list of "required" errors, and saving does not trip over it), and a picture in a written
 * section that cannot load is removed.
 */
export function cleanRecord(r: CollegeRecord): CollegeRecord {
  const d = r.detail;
  return {
    ...r,
    // The first category is the one single-category pages show.
    stream: r.streams[0] ?? "",
    courses: r.courses.filter((c) => !(empty(c.name, c.duration, c.fees, c.eligibility) && c.exams.length === 0 && c.seats === null)),
    reviews: r.reviews.filter((v) => v.id || !empty(v.author, v.batch, v.body)),
    cutoffs: r.cutoffs.filter((c) => !empty(c.exam, c.score)),
    detail: {
      ...d,
      faculty: { ...d.faculty, members: d.faculty.members.filter((m) => !empty(m.name, m.designation, m.department, m.qualification)) },
      // An entry that adjusts a generated question stays even with no text (it may just switch the question off).
      faqs: d.faqs.filter((f) => f.auto || !empty(f.question, f.answer)),
      additionalFees: (d.additionalFees ?? []).filter((f) => !empty(f.label, f.amount, f.note)),
      alerts: d.alerts.filter((a) => !empty(a.title, a.link)),
      articles: d.articles.filter((a) => !empty(a.title, a.summary, a.body)),
      media: d.media.filter((m) => !empty(m.title, m.publication, m.link)),
      awards: (d.awards ?? []).filter((a) => !empty(a.title, a.year, a.awardedBy, a.description) || a.image),
      videos: d.videos.filter((v) => !(empty(v.title) && !v.videoId)),
      tabs: Object.fromEntries(Object.entries(d.tabs).map(([slug, doc]) => [slug, withoutBrokenImages(doc)])),
      tabHeaders: Object.fromEntries(Object.entries(d.tabHeaders ?? {}).filter(([, h]) => h.label.trim() || h.heading.trim() || h.icon)),
    },
  };
}

/** How many pictures and videos a set of written sections holds. */
export function mediaCount(tabs: Record<string, unknown>): number {
  let n = 0;
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    const x = node as { type?: string; content?: unknown[] };
    if (x.type === "image" || x.type === "video") n += 1;
    (x.content ?? []).forEach(walk);
  };
  Object.values(tabs).forEach(walk);
  return n;
}

const TAB_OF_SLUG: Record<string, TabId> = { "admission-process": "admissions", "hostel-facilities": "infrastructure", scholarships: "scholarships" };

export function problemsByTab(record: CollegeRecord): Record<TabId, string[]> {
  const r = cleanRecord(record);
  const out: Record<TabId, string[]> = {
    info: [], courses: [], reviews: [], admissions: [], placements: [], cutoffs: [], rankings: [], awards: [],
    gallery: [], infrastructure: [], faculty: [], compare: [], qna: [], scholarships: [], news: [], seo: [], pagetext: [], administrative: [],
  };
  const d = r.detail;
  const add = (tab: TabId, message: string | null) => {
    if (message) out[tab].push(message);
  };

  // A picture whose address cannot load is dropped when saving. Say so, rather than letting it vanish.
  for (const [slug, doc] of Object.entries(record.detail.tabs)) {
    const tab = TAB_OF_SLUG[slug];
    if (tab && mediaCount({ [slug]: doc }) > mediaCount({ [slug]: withoutBrokenImages(doc) })) {
      out[tab].push("A picture in the text has an address that cannot be saved. Remove it and add it again with the Image button.");
    }
  }

  // College Info
  add("info", nameProblem(r.name, "The college name"));
  if (!r.state.trim()) out.info.push("Choose a state.");
  add("info", r.city.trim() ? nameProblem(r.city, "The city") : "The city is required.");
  if (r.streams.length === 0) out.info.push("Choose at least one category.");
  add("info", yearProblem(r.established));
  add("info", feeRangeProblem(r.feesRange, "The total fee range"));
  if (!SITE_OR_HTTPS.test(d.brochureUrl)) out.info.push("The brochure link must start with https:// or /.");
  [...r.tags, ...r.approvals].forEach((t) => {
    if (t.length > TAG_MAX_CHARS) out.info.push(`"${t.slice(0, 20)}…" is over ${TAG_MAX_CHARS} characters.`);
  });

  // Awards
  (d.awards ?? []).forEach((a, i) => {
    const label = a.title.trim() || `Award ${i + 1}`;
    if (a.title.trim().length < 2) out.awards.push(`${label}: the award's name is required.`);
    const yearIssue = awardYearProblem(a.year);
    if (yearIssue) out.awards.push(`${label}: ${yearIssue}`);
  });

  // Courses
  const names = new Set<string>();
  r.courses.forEach((c, i) => {
    const label = [c.name.trim(), c.specialisation.trim()].filter(Boolean).join(" · ") || `Programme ${i + 1}`;
    if (c.name.trim().length < 2) out.courses.push(`${label}: the programme name is required.`);
    if (!c.duration.trim()) out.courses.push(`${label}: the duration is required.`);
    else add("courses", durationProblem(c.duration) && `${label}: ${durationProblem(c.duration)}`);
    if (!c.fees.trim()) out.courses.push(`${label}: the fees are required.`);
    else add("courses", amountProblem(c.fees, "Fees") && `${label}: Fees must be 0 or more.`);
    if (c.seats !== null && c.seats < 1) out.courses.push(`${label}: seats must be at least 1.`);
    if (c.onlineOffered) {
      if (!/^\d{1,3}(\.\d)? (days?|months?|years?)$/i.test(c.onlineDuration.trim().replace(/\s+/g, " "))) out.courses.push(`${label}: the online duration is required, in days, months or years.`);
      if (!c.onlineFees.trim()) out.courses.push(`${label}: the online fees are required.`);
      else add("courses", amountProblem(c.onlineFees, "Fees") && `${label}: Online fees must be 0 or more.`);
    }
    if (c.certificateOffered && (c.certificateName ?? "").trim().length < 2) out.courses.push(`${label}: give the name of the certificate or R&D programme.`);
    const key = `${c.name.trim().toLowerCase()}|${c.specialisation.trim().toLowerCase()}`;
    if (c.name.trim() && names.has(key)) out.courses.push(`${label} is listed more than once.`);
    names.add(key);
  });
  const charges = new Set<string>();
  (d.additionalFees ?? []).forEach((f, i) => {
    if (empty(f.label, f.amount, f.note)) return; // a row added and never typed in is dropped on save
    const label = f.label.trim() || `Additional charge ${i + 1}`;
    if (f.label.trim().length < 2) out.courses.push(`${label}: name the charge (e.g. Hostel).`);
    if (!f.amount.trim()) out.courses.push(`${label}: the amount is required.`);
    else if (!/^₹\d+(\.\d+)?(K|L|Cr)$/.test(f.amount.trim())) out.courses.push(`${label}: give the amount in K, L or Cr.`);
    const key = f.label.trim().toLowerCase();
    if (key && charges.has(key)) out.courses.push(`Additional charges: ${label} is listed more than once.`);
    charges.add(key);
  });

  // Reviews
  r.reviews.forEach((v, i) => {
    const label = v.author.trim() || `Review ${i + 1}`;
    if (v.author.trim().length < 2) out.reviews.push(`${label}: the reviewer's name is required.`);
    if (!v.course.trim()) out.reviews.push(`${label}: choose the programme.`);
    if (!v.batch.trim()) out.reviews.push(`${label}: the batch is required.`);
    else add("reviews", batchProblem(v.batch) && `${label}: ${batchProblem(v.batch)}`);
    if (!v.date) out.reviews.push(`${label}: choose a date.`);
    else add("reviews", dateProblem(v.date, "The review date") && `${label}: ${dateProblem(v.date, "The review date")}`);
    const ratings: [string, number | null][] = [["Overall", v.rating], ["Placements", v.ratingPlacements], ["Faculty", v.ratingFaculty], ["Infrastructure", v.ratingInfrastructure], ["Campus life", v.ratingCampusLife]];
    ratings.forEach(([name, value]) => {
      if (value !== null && (value < 1 || value > 5)) out.reviews.push(`${label}: the ${name.toLowerCase()} rating must be between 1 and 5.`);
    });
    // A review already on the site keeps its text; a new one has to say something.
    const least = v.id ? 3 : REVIEW_MIN_CHARS;
    if (v.body.trim().length < least) out.reviews.push(`${label}: the review must be at least ${least} characters.`);
  });

  // Placements
  const years = new Set<number>();
  r.placements.forEach((p) => {
    const label = `Batch ${batchLabel(p)}`;
    if (p.yearStart !== null && (p.yearStart < 1990 || p.yearStart > new Date().getFullYear() + 1)) out.placements.push(`${label}: the start year must be between 1990 and ${new Date().getFullYear() + 1}.`);
    if (p.yearStart !== null && p.yearStart > p.year) out.placements.push(`${label}: the batch cannot start after it ends.`);
    if (p.year < 1990 || p.year > new Date().getFullYear() + 1) out.placements.push(`${p.year}: the batch year must be between 1990 and ${new Date().getFullYear() + 1}.`);
    if (years.has(p.year)) out.placements.push(`${p.year} is listed more than once.`);
    years.add(p.year);
    (["average", "highest"] as const).forEach((key) => add("placements", amountProblem(p[key], `The ${key} package`) && `${label}: The ${key} package must be 0 or more.`));
    add("placements", packageProblem(p.average, "", p.highest) && `${label}: ${packageProblem(p.average, "", p.highest)}`);
    if (p.placedPercent !== null && (p.placedPercent < 0 || p.placedPercent > 100)) out.placements.push(`${label}: batch placed must be between 0 and 100.`);
    const rows = new Set<string>();
    p.breakdown.forEach((b, n) => {
      const name = [b.category, b.course, b.specialisation].map((x) => x.trim()).filter(Boolean).join(" · ") || `row ${n + 1}`;
      const where = `${label}, ${name}`;
      if (!b.course.trim()) out.placements.push(`${label}, row ${n + 1}: choose the course.`);
      const key = [b.category, b.course, b.specialisation].map((x) => x.trim().toLowerCase()).join("|");
      if (rows.has(key)) out.placements.push(`${where} is listed more than once.`);
      rows.add(key);
      (["average", "highest"] as const).forEach((field) => add("placements", amountProblem(b[field], `The ${field} package`) && `${where}: The ${field} package must be 0 or more.`));
      add("placements", packageProblem(b.average, "", b.highest) && `${where}: ${packageProblem(b.average, "", b.highest)}`);
      if (b.placed !== null && b.placed < 0) out.placements.push(`${where}: the number placed cannot be negative.`);
      if (b.students !== null && b.students < 1) out.placements.push(`${where}: the number of students must be at least 1.`);
      if (b.placed !== null && b.students !== null && b.placed > b.students) out.placements.push(`${where}: more students placed than sat for placement.`);
    });
  });

  // Cut-offs
  const cuts = new Set<string>();
  r.cutoffs.forEach((c, i) => {
    const where = [c.course, c.specialisation].map((x) => x.trim()).filter(Boolean).join(" ");
    const label = `${c.exam.trim() || "Exam"} / ${c.category.trim() || "caste"}${where ? ` / ${where}` : ""}`;
    if (!c.exam.trim()) out.cutoffs.push(`Cut-off ${i + 1}: choose the exam.`);
    if (!c.score.trim()) out.cutoffs.push(`${label}: the score is required.`);
    else add("cutoffs", scoreProblem(c.score) && `${label}: ${scoreProblem(c.score)}`);
    const key = [c.exam, c.category, c.course, c.specialisation].map((x) => x.trim().toLowerCase()).join("|");
    if (c.exam.trim() && cuts.has(key)) out.cutoffs.push(`${label} is listed more than once.`);
    cuts.add(key);
  });

  // Gallery
  d.gallery.forEach((g, i) => {
    if (g.alt.trim().length < 3) out.gallery.push(`Photo ${i + 1}: describe what it shows.`);
  });
  d.videos.forEach((v, i) => {
    if (v.title.trim().length < 2) out.gallery.push(`Video ${i + 1}: the title is required.`);
    if (!v.videoId) out.gallery.push(`Video ${i + 1}: paste a YouTube or Vimeo link.`);
  });

  // Faculty
  add("faculty", ratioProblem(d.faculty.studentRatio));
  if (d.faculty.count !== null && (!Number.isInteger(d.faculty.count) || d.faculty.count < 0)) out.faculty.push("The faculty count must be a whole number, 0 or more.");
  if (d.faculty.phdPercent !== null && (!Number.isInteger(d.faculty.phdPercent) || d.faculty.phdPercent < 0 || d.faculty.phdPercent > 100)) out.faculty.push("The PhD share must be a whole number between 0 and 100.");
  d.faculty.members.forEach((m, i) => {
    if (m.name.trim().length < 2) out.faculty.push(`Member ${i + 1}: the name is required.`);
  });

  // Compare
  if (d.similarSlugs.length > 8) out.compare.push("At most 8 colleges can be pinned.");

  // Q&A
  const asked = new Set<string>();
  d.faqs.forEach((f, i) => {
    if (f.auto) {
      // A generated question that is reworded needs both parts; one left empty uses the generated wording.
      if (!!f.question.trim() !== !!f.answer.trim()) out.qna.push(`A reworded generated question needs both the question and the answer.`);
      return;
    }
    if (f.question.trim().length < 3) out.qna.push(`Question ${i + 1}: write the question.`);
    if (!f.answer.trim()) out.qna.push(`Question ${i + 1}: write the answer.`);
    const key = f.question.trim().toLowerCase().replace(/\s+/g, " ");
    if (key && asked.has(key)) out.qna.push(`Question ${i + 1}: this question is listed more than once.`);
    asked.add(key);
  });

  // News
  d.alerts.forEach((a, i) => {
    if (a.title.trim().length < 3) out.news.push(`Alert ${i + 1}: the notice is required.`);
    if (!a.date) out.news.push(`Alert ${i + 1}: choose a date.`);
    else add("news", dateProblem(a.date, "The date", NEWS_YEAR_MIN) && `Alert ${i + 1}: ${dateProblem(a.date, "The date", NEWS_YEAR_MIN)}`);
    if (!SITE_OR_HTTPS.test(a.link)) out.news.push(`Alert ${i + 1}: the link must start with / or https://.`);
  });
  d.articles.forEach((a, i) => {
    if (a.title.trim().length < 3) out.news.push(`Article ${i + 1}: the title is required.`);
    if (!a.date) out.news.push(`Article ${i + 1}: choose a date.`);
    else add("news", dateProblem(a.date, "The date", NEWS_YEAR_MIN) && `Article ${i + 1}: ${dateProblem(a.date, "The date", NEWS_YEAR_MIN)}`);
  });
  d.media.forEach((m, i) => {
    if (m.title.trim().length < 3) out.news.push(`Coverage ${i + 1}: the headline is required.`);
    add("news", dateProblem(m.date, "The date", NEWS_YEAR_MIN) && `Coverage ${i + 1}: ${dateProblem(m.date, "The date", NEWS_YEAR_MIN)}`);
    if (!HTTPS.test(m.link)) out.news.push(`Coverage ${i + 1}: the link must start with https://.`);
  });

  // SEO
  if (d.seo.metaTitle.length > 70) out.seo.push("The meta title is over 70 characters.");
  if (d.seo.metaDescription.length > 170) out.seo.push("The meta description is over 170 characters.");

  return out;
}
