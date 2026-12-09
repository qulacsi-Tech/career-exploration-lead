import type { Metadata } from "next";
import Link from "next/link";
import { getMyPracticeAttempts } from "@/lib/api";
import { PracticeAttempts } from "@/components/account/practice-attempts";
import { getUserToken } from "@/lib/user-session";

export const metadata: Metadata = {
  title: "My practice scores — TopCollegePath",
  robots: { index: false, follow: false },
};

/**
 * The student's practice test scores. The account's activity timeline is no longer shown to students, and this page
 * has no tab of its own: it is reached from "See my scores" after a practice test.
 */
export default async function ActivityPage() {
  const token = await getUserToken();
  const attempts = token ? await getMyPracticeAttempts(token).catch(() => []) : [];

  if (attempts.length === 0) {
    return (
      <p className="text-sm text-ink-soft">
        No practice test scores yet.{" "}
        <Link href="/exams" className="font-semibold text-brand hover:underline">
          Find an exam to practise for
        </Link>
        .
      </p>
    );
  }
  return <PracticeAttempts attempts={attempts} />;
}
