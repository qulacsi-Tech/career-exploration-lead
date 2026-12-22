"use server";

import { ApiError, getExamPaperFile } from "@/lib/api";
import { getUserToken } from "@/lib/user-session";

/** The address of a previous paper's PDF for the signed-in student. `signIn` when there is nobody signed in. */
export async function openExamPaper(exam: string, paperId: string, kind: "paper" | "answers"): Promise<{ url: string } | { signIn: true } | { error: string }> {
  const token = await getUserToken();
  if (!token) return { signIn: true };
  try {
    return await getExamPaperFile(token, exam, paperId, kind);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) return { signIn: true };
    if (err instanceof ApiError) return { error: err.message };
    return { error: "Could not open the file. Try again." };
  }
}
