import { z } from "zod";
import { apiUrl } from "./api";

export const GYANSARTHI_SIGN_IN_MESSAGE = "Please sign in to use GyanSarthi.";
export const GYANSARTHI_RETRY_MESSAGE = "Please try again later.";

export function getGyanSarthiSignInMessage(
  language: "english" | "hindi",
): string {
  return language === "hindi"
    ? "GyanSarthi का उपयोग करने के लिए कृपया साइन इन करें।"
    : GYANSARTHI_SIGN_IN_MESSAGE;
}

export function getGyanSarthiRetryMessage(
  language: "english" | "hindi",
): string {
  return language === "hindi"
    ? "कृपया बाद में फिर से प्रयास करें।"
    : GYANSARTHI_RETRY_MESSAGE;
}

const responseSchema = z.object({ answer: z.string().min(1).max(600) });
type AuthenticatedRequest = (
  path: string,
  options?: RequestInit,
) => Promise<Response>;

export async function askGyanSarthi(
  question: string,
  language: "english" | "hindi",
  authenticatedRequest: AuthenticatedRequest,
): Promise<string> {
  const trimmedQuestion = question.trim();
  if (!trimmedQuestion) {
    throw new Error("A question is required.");
  }
  if (trimmedQuestion.length > 1000) {
    throw new Error("Questions must be 1000 characters or fewer.");
  }

  let response: Response;
  try {
    response = await authenticatedRequest(apiUrl("/api/gyansarthi/ask"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: trimmedQuestion, language }),
    });
  } catch (error) {
    if (error instanceof Error && /sign in/i.test(error.message)) {
      throw new Error(getGyanSarthiSignInMessage(language), { cause: error });
    }
    throw new Error(getGyanSarthiRetryMessage(language), { cause: error });
  }

  if (response.status === 401) {
    throw new Error(getGyanSarthiSignInMessage(language));
  }
  if (!response.ok) {
    throw new Error(getGyanSarthiRetryMessage(language));
  }

  try {
    const payload: unknown = await response.json();
    return responseSchema.parse(payload).answer;
  } catch (error) {
    throw new Error(getGyanSarthiRetryMessage(language), { cause: error });
  }
}
