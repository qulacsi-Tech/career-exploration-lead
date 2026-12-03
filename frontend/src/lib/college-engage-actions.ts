"use server";

import { revalidatePath, updateTag } from "next/cache";
import { cookies } from "next/headers";
import { ApiError, getCollegeQuestions, getProgrammesPage, getSpecialisationsPage, getExams, getHomeData, getIndiaGeo, getMe, getReviewVotes, postHelpful, postReviewVote, postQuestion, postReview, putReview, getMyReviews, getReviewReplies, postReviewReply, postReplyVote, deleteReviewReply, submitGuestApplication, submitLead, updateMe, type CollegeQuestion, type Course, type IndiaGeo, type ProgrammePage, type MyReview, type ReviewInput, type ReviewReplyItem, type ReviewVotes } from "@/lib/api";
import { CONSENT_COOKIE, VISITOR_COOKIE } from "@/lib/analytics-cookies";
import { getUserToken } from "@/lib/user-session";
import { canUsePanel } from "@/lib/roles";
import { emailProblem, nameProblem, phoneProblem, stripPhone } from "@/lib/field-rules";

/**
 * What a signed-in student can do on a college's pages: write a review, ask a question, ask a counsellor.
 *
 * Each one needs the student session (the dialogs sign people in first), and says so plainly when it is
 * missing, so an expired session sends the person back to sign in instead of failing quietly.
 */
export type EngageResult = { ok: true; message: string } | { ok: false; message: string; needsSignIn?: boolean };

const SIGN_IN: EngageResult = { ok: false, needsSignIn: true, message: "Please sign in to continue." };
const ADMIN_ACCOUNT: EngageResult = { ok: false, message: "Admin accounts cannot do this. Use a student account." };

/** Saves a review. It goes live at once; the platform team checks it afterwards. */
export async function submitReview(slug: string, input: ReviewInput): Promise<EngageResult> {
  const token = await getUserToken();
  if (!token) return SIGN_IN;
  try {
    const result = await postReview(slug, input, token);
    updateTag(`college:${slug}`);
    revalidatePath("/college/[slug]", "layout");
    return { ok: true, message: result.message };
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return SIGN_IN;
    return { ok: false, message: err instanceof ApiError ? err.message : "We could not save your review just now. Please try again." };
  }
}

/** Saves a change to the signed-in student's own review. */
export async function updateReview(id: string, slug: string, input: ReviewInput): Promise<EngageResult> {
  const token = await getUserToken();
  if (!token) return SIGN_IN;
  try {
    const result = await putReview(id, input, token);
    updateTag(`college:${slug}`);
    revalidatePath("/college/[slug]", "layout");
    return { ok: true, message: result.message };
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return SIGN_IN;
    return { ok: false, message: err instanceof ApiError ? err.message : "We could not save your changes just now. Please try again." };
  }
}

/** The signed-in student's own reviews of one college, by id, so their review can offer Edit. Empty when signed out. */
export async function loadMyReviewsOf(slug: string): Promise<Record<string, MyReview>> {
  try {
    const token = await getUserToken();
    if (!token) return {};
    const mine = await getMyReviews(token);
    return Object.fromEntries(mine.filter((r) => r.collegeSlug === slug).map((r) => [r.id, r]));
  } catch {
    return {};
  }
}

/** Every reply under a college's reviews, with the signed-in student's own marked. A failure is an empty map. */
export async function loadReviewReplies(slug: string): Promise<Record<string, ReviewReplyItem[]>> {
  try {
    return await getReviewReplies(slug, await getUserToken());
  } catch {
    return {};
  }
}

/** Replies to a review, or to a reply under it. Needs a signed-in student. */
export async function replyToReview(reviewId: string, slug: string, body: string, parentId: string | null): Promise<{ ok: true; reply: ReviewReplyItem } | { ok: false; message: string }> {
  const token = await getUserToken();
  if (!token) return { ok: false, message: "Please sign in to continue." };
  try {
    return { ok: true, reply: await postReviewReply(reviewId, body, parentId, token) };
  } catch (err) {
    return { ok: false, message: err instanceof ApiError ? err.message : "We could not post your reply just now. Please try again." };
  }
}

/** Likes or dislikes a reply; the same choice again takes it back. Needs a signed-in student. */
export async function voteReply(id: string, vote: "like" | "dislike"): Promise<({ ok: true } & ReviewVotes) | { ok: false; message: string }> {
  const token = await getUserToken();
  if (!token) return { ok: false, message: "Please sign in to continue." };
  try {
    return { ok: true, ...(await postReplyVote(id, vote, token)) };
  } catch (err) {
    return { ok: false, message: err instanceof ApiError ? err.message : "We could not save that just now. Please try again." };
  }
}

/** A student takes back their own reply. */
export async function removeReply(id: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const token = await getUserToken();
  if (!token) return { ok: false, message: "Please sign in to continue." };
  try {
    await deleteReviewReply(id, token);
    return { ok: true };
  } catch (err) {
    return { ok: false, message: err instanceof ApiError ? err.message : "We could not remove that reply just now. Please try again." };
  }
}

export type QueryInput = {
  /** A question or concern for the college, or a request to be called by a counsellor. */
  kind: "query" | "concern" | "counsellor";
  message: string;
  /** Asked for only when the account has no number yet. */
  phone?: string;
  sourceUrl?: string;
};

/**
 * Sends a question, a concern or a counselling request to the team as a lead tied to the student's account.
 * Their name, email and number come from the account, so nothing is typed twice.
 */
export async function submitCollegeQuery(slug: string, input: QueryInput): Promise<EngageResult> {
  const token = await getUserToken();
  if (!token) return SIGN_IN;

  const message = input.message.trim();

  // A question or a concern goes to the college's Q&A flow: the team and the college admin both see it.
  if (input.kind !== "counsellor") {
    if (message.length < 10) return { ok: false, message: "Write a little more, at least 10 characters." };
    try {
      const result = await postQuestion(slug, { kind: input.kind === "concern" ? "concern" : "question", message }, token);
      revalidatePath("/account", "layout");
      return { ok: true, message: result.message };
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return SIGN_IN;
      return { ok: false, message: err instanceof ApiError ? err.message : "We could not send that just now. Please try again." };
    }
  }

  let profile;
  try {
    profile = await getMe(token);
  } catch {
    return SIGN_IN;
  }
  if (canUsePanel(profile.role)) return ADMIN_ACCOUNT;
  const phone = stripPhone(profile.phone || input.phone || "");
  const phoneError = phoneProblem(phone, true);
  if (phoneError) return { ok: false, message: phoneError };

  const jar = await cookies();
  const visitorId = jar.get(CONSENT_COOKIE)?.value === "granted" ? jar.get(VISITOR_COOKIE)?.value : undefined;
  try {
    await submitLead(
      {
        name: profile.name,
        phone,
        email: profile.email,
        collegeSlug: slug,
        type: "counselling",
        stream: profile.preferredStream ?? undefined,
        city: profile.city ?? undefined,
        message: `Counselling request: ${message || "Please call me about admissions."}`.slice(0, 1000),
        source: "college-counsellor",
        sourceUrl: input.sourceUrl,
        consent: true,
        visitorId,
      },
      token,
    );
    return { ok: true, message: "Thank you! A counsellor will call you within 24 hours." };
  } catch {
    return { ok: false, message: "We could not send that just now. Please try again." };
  }
}

export type ProfileChoices = { geo: IndiaGeo; streams: { slug: string; name: string }[]; exams: { slug: string; name: string }[] };

/** The lists behind the "one more step" dialog: the same ones the account page offers. A list that cannot load is empty, not an error. */
export async function getProfileChoices(): Promise<ProfileChoices> {
  const [geo, streams, exams] = await Promise.all([
    getIndiaGeo().catch(() => ({}) as IndiaGeo),
    getHomeData().then((h) => h.streams.map((s) => ({ slug: s.slug, name: s.name }))).catch(() => []),
    getExams({ limit: 100 }).then((r) => r.data.map((e) => ({ slug: e.slug, name: e.name }))).catch(() => []),
  ]);
  return { geo, streams, exams };
}

/** Saves where the student is and what they are looking for, the details a counsellor needs. Stream, state and city are required. */
export async function saveProfileDetails(input: { state: string; city: string; stream: string; exam: string }): Promise<EngageResult> {
  const token = await getUserToken();
  if (!token) return SIGN_IN;
  const state = input.state.trim();
  const city = input.city.trim();
  if (!state) return { ok: false, message: "Choose your state." };
  if (city.length < 2 || !/^[\p{L}\p{M}][\p{L}\p{M} .'’()-]*$/u.test(city)) return { ok: false, message: "Enter your city or district, in letters." };
  if (!input.stream.trim()) return { ok: false, message: "Choose the stream you are interested in." };
  try {
    await updateMe(token, {
      state: state.slice(0, 100),
      city: city.slice(0, 100),
      preferredStream: input.stream.trim().slice(0, 100),
      targetExam: input.exam.trim().slice(0, 100) || null,
    });
    return { ok: true, message: "Saved." };
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return SIGN_IN;
    return { ok: false, message: "We could not save your details just now. Please try again." };
  }
}

/** The Q&A page's list, with the signed-in student's own "helpful" marks. A failure is an empty list, not an error page. */
export async function loadCollegeQuestions(slug: string): Promise<{ items: CollegeQuestion[]; signedIn: boolean }> {
  const token = await getUserToken();
  try {
    return { items: await getCollegeQuestions(slug, token), signedIn: !!token };
  } catch {
    return { items: [], signedIn: !!token };
  }
}

/** Marks a published answer helpful, or takes the mark back. Needs a signed-in student. */
export async function toggleHelpful(id: string): Promise<{ ok: true; helpful: number; helpfulByMe: boolean } | { ok: false; message: string; needsSignIn?: boolean }> {
  const token = await getUserToken();
  if (!token) return { ok: false, needsSignIn: true, message: "Please sign in to continue." };
  try {
    return { ok: true, ...(await postHelpful(id, token)) };
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return { ok: false, needsSignIn: true, message: "Please sign in to continue." };
    return { ok: false, message: err instanceof ApiError ? err.message : "Could not save that. Please try again." };
  }
}

/** Likes and dislikes on a college's reviews, with the signed-in student's own choice. A failure is an empty map. */
export async function loadReviewVotes(slug: string): Promise<Record<string, ReviewVotes>> {
  try {
    return await getReviewVotes(slug, await getUserToken());
  } catch {
    return {};
  }
}

/** Likes or dislikes a review; the same choice again takes it back. Needs a signed-in student. */
export async function voteReview(id: string, vote: "like" | "dislike"): Promise<({ ok: true } & ReviewVotes) | { ok: false; message: string; needsSignIn?: boolean }> {
  const token = await getUserToken();
  if (!token) return { ok: false, needsSignIn: true, message: "Please sign in to continue." };
  try {
    return { ok: true, ...(await postReviewVote(id, vote, token)) };
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return { ok: false, needsSignIn: true, message: "Please sign in to continue." };
    return { ok: false, message: err instanceof ApiError ? err.message : "Could not save that. Please try again." };
  }
}

/** The next courses of a college, for the Courses tab as the visitor asks for more or scrolls. */
export async function loadMoreProgrammes(slug: string, offset: number, limit: number): Promise<ProgrammePage | { error: string }> {
  try {
    return await getProgrammesPage(slug, offset, limit);
  } catch {
    return { error: "Could not load more courses. Please try again." };
  }
}

/** The next specialisations of one course. */
export async function loadMoreSpecialisations(slug: string, course: string, offset: number, limit: number): Promise<{ total: number; items: Course[] } | { error: string }> {
  try {
    return await getSpecialisationsPage(slug, course, offset, limit);
  } catch {
    return { error: "Could not load more specialisations. Please try again." };
  }
}

export type CollegeLeadInput = {
  /** A free callback, an application for a programme, or a brochure download. */
  kind: "callback" | "apply" | "brochure";
  programme?: string;
  /** What it is about, for a request made off a college's pages. */
  topic?: string;
  bestTime?: string;
  message?: string;
  /** Asked for only when the account has no number yet. */
  phone?: string;
  sourceUrl?: string;
};

const LEAD_TYPE = { callback: "callback", apply: "enquiry", brochure: "brochure" } as const;
const LEAD_SOURCE = { callback: "college-callback", apply: "college-apply", brochure: "college-brochure" } as const;
const LEAD_THANKS = {
  callback: "Thank you! A counsellor will call you back within 24 hours.",
  apply: "Thank you! Your application has been sent. A counsellor will be in touch about the next steps.",
  brochure: "Thank you! The brochure is on its way.",
} as const;

/**
 * A signed-in student asked to see the courses or specialisations a college page keeps folded. It is recorded as a
 * lead tied to their account (what they looked at in the message), so the team sees the interest in the leads inbox.
 * It never blocks the page: with no number on the account yet, or on any failure, it just does nothing.
 */
export async function recordCourseInterest(slug: string, course?: string): Promise<void> {
  const token = await getUserToken();
  if (!token) return;
  try {
    const profile = await getMe(token);
    if (canUsePanel(profile.role)) return;
    const phone = stripPhone(profile.phone || "");
    if (phoneProblem(phone, true)) return;
    const jar = await cookies();
    const visitorId = jar.get(CONSENT_COOKIE)?.value === "granted" ? jar.get(VISITOR_COOKIE)?.value : undefined;
    await submitLead(
      {
        name: profile.name,
        phone,
        email: profile.email,
        collegeSlug: slug || undefined,
        type: "enquiry",
        stream: profile.preferredStream ?? undefined,
        city: profile.city ?? undefined,
        message: (course ? `Explored more specialisations of ${course}` : "Explored more courses").slice(0, 1000),
        programName: course?.slice(0, 200) || undefined,
        source: "college-courses-explore",
        consent: true,
        visitorId,
      },
      token,
    );
    revalidatePath("/account", "layout");
  } catch {
    // Browsing is not interrupted by a lead that could not be saved.
  }
}

/**
 * A signed-in student asked to see more of a college's reviews, or more of the replies under them, than the page shows
 * a visitor at first. Recorded as a lead tied to their account, like the course exploration. Never blocks the page.
 */
export async function recordReviewInterest(slug: string, what: "reviews" | "replies"): Promise<void> {
  const token = await getUserToken();
  if (!token) return;
  try {
    const profile = await getMe(token);
    if (canUsePanel(profile.role)) return;
    const phone = stripPhone(profile.phone || "");
    if (phoneProblem(phone, true)) return;
    const jar = await cookies();
    const visitorId = jar.get(CONSENT_COOKIE)?.value === "granted" ? jar.get(VISITOR_COOKIE)?.value : undefined;
    await submitLead(
      {
        name: profile.name,
        phone,
        email: profile.email,
        collegeSlug: slug || undefined,
        type: "enquiry",
        stream: profile.preferredStream ?? undefined,
        city: profile.city ?? undefined,
        message: what === "reviews" ? "Read more student reviews" : "Read more replies under the student reviews",
        programName: what === "reviews" ? "Student reviews" : "Replies to student reviews",
        source: what === "reviews" ? "college-reviews-explore" : "college-replies-explore",
        consent: true,
        visitorId,
      },
      token,
    );
    revalidatePath("/account", "layout");
  } catch {
    // Browsing is not interrupted by a lead that could not be saved.
  }
}

/**
 * Sends a callback request, an application or a brochure request for a college as a lead tied to the student's
 * account: the team sees it in the leads inbox, and the student sees it under Enquiries on their account. Their
 * name, email and number come from the account.
 */
export async function submitCollegeLead(slug: string, input: CollegeLeadInput): Promise<EngageResult> {
  const token = await getUserToken();
  if (!token) return SIGN_IN;

  let profile;
  try {
    profile = await getMe(token);
  } catch {
    return SIGN_IN;
  }
  if (canUsePanel(profile.role)) return ADMIN_ACCOUNT;
  const phone = stripPhone(profile.phone || input.phone || "");
  const phoneError = phoneProblem(phone, true);
  if (phoneError) return { ok: false, message: phoneError };

  const jar = await cookies();
  const visitorId = jar.get(CONSENT_COOKIE)?.value === "granted" ? jar.get(VISITOR_COOKIE)?.value : undefined;
  const lead = { callback: "Callback request", apply: "Application", brochure: "Brochure request" }[input.kind];
  const parts = [input.topic && `About ${input.topic}`, input.programme && `For ${input.programme}`, input.bestTime && `Best time to call: ${input.bestTime}`, input.message?.trim()].filter(Boolean);
  try {
    await submitLead(
      {
        name: profile.name,
        phone,
        email: profile.email,
        collegeSlug: slug || undefined,
        type: LEAD_TYPE[input.kind],
        stream: profile.preferredStream ?? undefined,
        city: profile.city ?? undefined,
        message: `${lead}${parts.length ? `: ${parts.join(". ")}` : ""}`.slice(0, 1000),
        programName: input.programme?.slice(0, 200) || undefined,
        source: LEAD_SOURCE[input.kind],
        sourceUrl: input.sourceUrl,
        consent: true,
        visitorId,
      },
      token,
    );
    revalidatePath("/account", "layout");
    return { ok: true, message: LEAD_THANKS[input.kind] };
  } catch {
    return { ok: false, message: "We could not send that just now. Please try again." };
  }
}

export type GuestApplyInput = { name: string; email: string; phone: string; programme?: string; sourceUrl?: string };
export type GuestApplyResult = { ok: true; message: string } | { ok: false; message: string; accountExists?: boolean; field?: "name" | "email" | "phone" };

/**
 * An application from a visitor who is not signed in. Their details are kept as an account (they are not told it
 * is a sign-up; registering later with the same email completes it) and the application is stored as a lead.
 */
export async function applyAsGuest(slug: string, input: GuestApplyInput): Promise<GuestApplyResult> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const phone = stripPhone(input.phone);
  const problem =
    (nameProblem(name) && { field: "name" as const, message: nameProblem(name)! }) ||
    (emailProblem(email) && { field: "email" as const, message: emailProblem(email)! }) ||
    (phoneProblem(phone, true) && { field: "phone" as const, message: phoneProblem(phone, true)! });
  if (problem) return { ok: false, ...problem };
  if (!slug) return { ok: false, message: "Choose a college to apply to." };

  const jar = await cookies();
  const visitorId = jar.get(CONSENT_COOKIE)?.value === "granted" ? jar.get(VISITOR_COOKIE)?.value : undefined;
  try {
    const result = await submitGuestApplication({
      name,
      email,
      phone,
      collegeSlug: slug,
      programName: input.programme?.slice(0, 200) || undefined,
      sourceUrl: input.sourceUrl,
      consent: true,
      visitorId,
    });
    return result.ok ? { ok: true, message: LEAD_THANKS.apply } : result;
  } catch {
    return { ok: false, message: "We could not send that just now. Please try again." };
  }
}
