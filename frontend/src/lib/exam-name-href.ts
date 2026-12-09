/**
 * The address a link on an exam's name goes to: its page when it is known here, otherwise /exams/go/<name>, which
 * finds the page when clicked (or shows the exams list with a "not available" note). Safe in client components.
 */
export function examNameHref(name: string, known?: Record<string, string>): string {
  return known?.[name] ?? `/exams/go/${encodeURIComponent(name.trim())}`;
}
