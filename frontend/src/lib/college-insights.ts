/**
 * Figures derived from a college record, for the detail page's visual cards.
 *
 * The detail page draws most of its content as bars, dials and badges rather
 * than as sentences — and a bar needs a number where the record holds a string
 * ("₹18.4L Total Fees", "₹14.2 LPA"). Every conversion lives here, so the
 * page components stay about layout and a format change in the data is fixed
 * in one place.
 *
 * Nothing in this module invents a figure. Each value is read from the record
 * or computed from values that are; the Q&A answers are sentences assembled
 * from those same fields.
 */

import { batchLabel } from "@/lib/batch";
import type { CollegeDetail as College } from "@/lib/api";

/**
 * The first number in a money string, in lakh. "₹18.4L Total Fees" → 18.4,
 * "₹14.2 LPA" → 14.2. Null when there is no number to read, so a bar is simply
 * not drawn rather than drawn at zero.
 */
export function lakhValue(amount: string): number | null {
  const match = amount.match(/([\d.]+)\s*(k)?/i);
  if (!match) return null;
  // Thousands (₹50K) are 0.5 lakh.
  const value = Number(match[1]) / (match[2] ? 100 : 1);
  return Number.isFinite(value) ? value : null;
}

/** Whether the college has a ranking to show: a rank above 0. Without one the site says N/A. */
export function isRanked(ranking: { rank: number } | null | undefined): boolean {
  return !!ranking && ranking.rank > 0;
}

/** "#12 NIRF", "#12" when no authority was given, or "N/A" when the college has no ranking. */
export function rankText(ranking: { rank: number; authority?: string } | null | undefined): string {
  if (!ranking || !isRanked(ranking)) return "N/A";
  return `#${ranking.rank}${ranking.authority?.trim() ? ` ${ranking.authority.trim()}` : ""}`;
}

/** "B.Tech · Computer Science": a programme is a course and, when it has one, its specialisation. Unique per college, so it also serves as a list key. */
export function programmeTitle(course: { name: string; specialisation?: string }): string {
  return course.specialisation ? `${course.name} · ${course.specialisation}` : course.name;
}

/** "₹18.4L Total Fees" → "₹18.4L" — the figure without its caption. */
export function shortFee(fees: string): string {
  const text = fees.replace(/\s*total fees/i, "").trim();
  // A programme with no fee ("₹0L") is free, not "zero lakh".
  return /^(?:₹|Rs\.?|INR)?\s*0+(?:\.0+)?\s*[A-Za-z]*$/i.test(text) ? "Free" : text;
}

/** A package figure that says something: the API writes "N/A" when a number was never entered. */
export function isRealPackage(value: string | undefined | null): value is string {
  return !!value && /\d/.test(value);
}

/** What a cut-off is for: its course and specialisation ("B.Tech CSE"), or "" for every programme. */
export function cutoffProgramme(c: { course?: string; specialisation?: string }): string {
  return [c.course, c.specialisation].map((x) => (x ?? "").trim()).filter(Boolean).join(" ");
}

/** One line for a cut-off: "JEE Main · B.Tech CSE · General". */
export function cutoffLabel(c: { exam: string; category: string; course?: string; specialisation?: string }): string {
  return [c.exam, cutoffProgramme(c), c.category].filter(Boolean).join(" · ");
}

/** The figure to lead a placement summary with: the average package. */
export function packageHeadline(placement: { average: string } | null | undefined): { label: string; value: string } | null {
  if (!placement) return null;
  if (isRealPackage(placement.average)) return { label: "Average package", value: placement.average };
  return null;
}

/**
 * A 0-100 reading from a cutoff score, or null when it is not on that scale.
 * "Rank 2,480" and "185 marks" have no denominator, so they get no bar.
 */
export function percentOf(score: string): number | null {
  if (!/percentile|percent|%/i.test(score)) return null;
  const value = lakhValue(score);
  return value !== null && value >= 0 && value <= 100 ? value : null;
}

/**
 * The tone a 0-5 score is drawn in. Three steps rather than a gradient: the
 * badge is read at a glance, and three is the most a glance distinguishes.
 */
export type ScoreTone = "high" | "mid" | "low";
export function scoreTone(score: number): ScoreTone {
  if (score >= 4.3) return "high";
  if (score >= 3.8) return "mid";
  return "low";
}

/** "Bengaluru Institute of Management Studies" → "BIMS". No logos in the data. */
export function monogram(name: string): string {
  const skip = new Set(["of", "and", "the", "&", "for"]);
  const letters = name
    .split(/\s+/)
    .filter((word) => word && !skip.has(word.toLowerCase()))
    .map((word) => word[0].toUpperCase());
  return letters.slice(0, 4).join("");
}

/**
 * The college among its stream's peers, ordered by rank — the Rankings card.
 * Real ranks from the directory (`directory` is the colleges of the stream), not an extrapolated table.
 */
export function rankingTable(
  college: College,
  directory: { slug: string; name: string; stream: string; ranking: { authority: string; rank: number } }[],
  limit = 6
) {
  const peers = directory
    .filter((entry) => entry.stream === college.stream)
    .sort((a, b) => a.ranking.rank - b.ranking.rank);
  const position = Math.max(0, peers.findIndex((entry) => entry.slug === college.slug));
  /* A window centred on this college, so it is always in the table. */
  const start = Math.max(0, Math.min(position - Math.floor(limit / 2), peers.length - limit));
  return {
    rows: peers.slice(start, start + limit),
    position: position + 1,
    of: peers.length,
  };
}

export type Faq = { question: string; answer: string };

/**
 * The Q&A for a college, answered from its own record.
 *
 * The questions are the ones a prospective student actually asks on a college
 * page; each answer is built from the fields that settle it, so it can never
 * disagree with the cards above it.
 */
export function faqsFor(college: College): Faq[] {
  return generatedFaqs(college).map(({ question, answer }) => ({ question, answer }));
}

/** A question the site writes from the record, with the key an editor's adjustment names it by. */
export type GeneratedFaq = Faq & { key: "courses" | "exams" | "placements" | "cutoffs" | "approved" | "reviews" };

export function generatedFaqs(college: College): GeneratedFaq[] {
  const faqs: GeneratedFaq[] = [];
  const courseNames = college.courses.map(programmeTitle);

  faqs.push({
    key: "courses",
    question: `What courses does ${college.name} offer, and what do they cost?`,
    answer: `${college.name} offers ${college.coursesOffered} programmes${
      courseNames.length ? `, including ${courseNames.join(", ")}` : ""
    }. Total fees range from ${college.feesRange} depending on the programme.`,
  });

  if (college.examsAccepted.length > 0) {
    faqs.push({
      key: "exams",
      question: `Which entrance exams are accepted for admission?`,
      answer: `Admission is based on ${college.examsAccepted.join(", ")} scores, followed by the institute's own selection process. Each programme lists the exams it accepts on the Courses & Fees page.`,
    });
  }

  if (college.placement) {
    faqs.push({
      key: "placements",
      question: `How are placements at ${college.name}?`,
      answer: `In ${batchLabel(college.placement)}, the average package was ${college.placement.average} and the highest ${college.placement.highest}. Top recruiters include ${college.placement.topRecruiters
        .slice(0, 4)
        .join(", ")}.`,
    });
  }

  if (college.cutoffs.length > 0) {
    const first = college.cutoffs[0];
    faqs.push({
      key: "cutoffs",
      question: `What is the cut-off for ${college.name}?`,
      answer: `The most recent ${first.exam} cut-off${cutoffProgramme(first) ? ` for ${cutoffProgramme(first)}` : ""} for the ${first.category.toLowerCase()} category was ${first.score}. Cut-offs vary by exam, caste category and programme — the Cut-Offs page lists all of them.`,
    });
  }

  faqs.push({
    key: "approved",
    question: `Is ${college.name} approved and ranked?`,
    answer: `Yes. It is a ${college.ownership.toLowerCase()} institution established in ${college.established}, approved by ${college.approvals.join(
      " and ",
    )}${isRanked(college.ranking) ? `, and ranked ${rankText(college.ranking)}` : ". It does not have a published ranking yet"}.`,
  });

  const best = [...college.ratingBreakdown].sort((a, b) => b.score - a.score)[0];
  if (best) {
    faqs.push({
      key: "reviews",
      question: `What do students say about ${college.name}?`,
      answer: `Students rate it ${college.rating.toFixed(1)} out of 5 across ${college.reviewCount.toLocaleString(
        "en-IN",
      )} reviews. ${best.label} scores highest, at ${best.score.toFixed(1)}.`,
    });
  }

  return faqs;
}

/* ------------------------------------------------------------------ *
   Record-first resolvers

   Each detail-page value an editor can set in the admin is read through one
   of these: the editor's value when present, otherwise the derived fallback
   the page used before the field existed. The page never reads the optional
   fields directly, so "admin value or fallback" is decided in one place.
 * ------------------------------------------------------------------ */

/**
 * Editor-set fields the colleges API does not carry yet. The resolvers below
 * read them when present and fall back to values derived from the record.
 */
type EditorFields = {
  shortName?: string;
  tagline?: string;
  seo?: { h1Tagline?: string };
  faqs?: (Faq & { active?: boolean; auto?: string })[];
};

/** "BIMS Bengaluru" — the editor's short name, else initials and city. */
export function shortNameOf(college: College & EditorFields): string {
  // Without a short title the full name reads better than initials ("QCVC Bengaluru").
  return college.shortName?.trim() || college.name;
}

/** The H1 after the short name. `intake` is the coming admission year. */
export function taglineOf(college: College & EditorFields, intake: number): string {
  return (
    college.tagline?.trim() ||
    college.seo?.h1Tagline?.trim() ||
    `Courses, Fees, Admission ${intake}, Placements, Ranking, Scholarships`
  );
}

/**
 * The Q&A shown on the page: the editor's own questions first (those switched on), then the answers generated
 * from the record. An editor can switch a generated question off, or replace its wording; a generated one whose
 * question an editor has already written is dropped, so the list never asks the same thing twice.
 */
export function faqsOf(college: College & EditorFields): Faq[] {
  const entries = college.faqs ?? [];
  const written = entries.filter((faq) => !faq.auto && faq.active !== false && faq.question.trim() && faq.answer.trim());
  const adjusted = new Map(entries.filter((faq) => faq.auto).map((faq) => [faq.auto as string, faq]));
  const asked = new Set(written.map((faq) => faq.question.trim().toLowerCase()));
  const generated = generatedFaqs(college).flatMap((g) => {
    const mine = adjusted.get(g.key);
    if (mine && mine.active === false) return [];
    const question = mine?.question.trim() || g.question;
    const answer = mine?.answer.trim() || g.answer;
    return asked.has(question.toLowerCase()) ? [] : [{ question, answer }];
  });
  return [...written.map(({ question, answer }) => ({ question, answer })), ...generated];
}

/** Mean of the category scores — the overall the reviews page leads with. */
export function overallScore(college: College): number {
  const rows = college.ratingBreakdown ?? [];
  if (rows.length === 0) return college.rating;
  return rows.reduce((total, row) => total + row.score, 0) / rows.length;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-08-28" -> "28 Aug 2026". Plain string work, so no time zone can shift the day. */
export function longDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : iso;
}
