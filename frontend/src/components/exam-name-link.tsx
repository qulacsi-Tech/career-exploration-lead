import Link from "next/link";
import type { ReactNode } from "react";
import { examNameHref } from "@/lib/exam-name-href";

/**
 * A link on an exam's name: to its page when `known` has it, otherwise through /exams/go/<name>, which finds the page
 * when clicked (or shows the exams list, saying the exam is not available). Look-ups are not prefetched, so a page
 * with many exam names does not ask for each one up front.
 */
export function ExamNameLink({
  name,
  known,
  className,
  title,
  children,
}: {
  name: string;
  known?: Record<string, string>;
  className?: string;
  title?: string;
  children?: ReactNode;
}) {
  const href = examNameHref(name, known);
  return (
    <Link href={href} prefetch={href.startsWith("/exams/go/") ? false : undefined} className={className} title={title ?? `About ${name}`}>
      {children ?? name}
    </Link>
  );
}
