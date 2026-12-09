import { NextResponse, type NextRequest } from "next/server";
import { examLinksFor } from "@/lib/exam-links";

/**
 * /exams/go/<exam name>: where a link on an exam's name leads. Colleges and cut-offs carry exams as typed names
 * ("CAT", "Common Admission Test"), so the name is looked up here, when it is clicked. A match is sent on to the exam's
 * page; a name no exam matches goes to the exams list, which says the exam is not available.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  const { name: raw } = await params;
  const name = decodeURIComponent(raw).trim().slice(0, 200);
  const href = name ? (await examLinksFor([name]))[name] : undefined;
  const target = href ?? `/exams?missing=${encodeURIComponent(name)}`;
  return NextResponse.redirect(new URL(target, request.url), 307);
}
