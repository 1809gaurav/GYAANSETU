import { z } from "zod";
import type { GeminiConfig } from "../config";
import type { GyanSarthiLanguage } from "./contracts";

const responseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({
          parts: z.array(z.object({ text: z.string().optional() })).optional(),
        }),
      }),
    )
    .optional(),
});

export interface GyanSarthiProvider {
  generateAnswer(
    question: string,
    language: GyanSarthiLanguage,
    signal: AbortSignal,
  ): Promise<string>;
}

export function createGeminiProvider(
  config: GeminiConfig,
  fetchRequest: typeof fetch = fetch,
): GyanSarthiProvider {
  return {
    async generateAnswer(question, language, signal) {
      const response = await fetchRequest(
        `https://generativelanguage.googleapis.com/v1beta/models/${config.model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": config.apiKey,
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [
                {
                  text: [
                    "You are GyanSarthi, a concise study helper for SSC CGL, CHSL, and MTS preparation.",
                    `Answer in ${language === "hindi" ? "Hindi" : "English"}.`,
                    "Give a short, clear answer that is easy to hear aloud.",
                    "Use plain text only. Do not use Markdown, bullet lists, headings, or decorative symbols.",
                    "Do not invent exam facts, dates, or official claims. If unsure, say so briefly.",
                    "Keep the answer within 600 characters.",
                  ].join(" "),
                },
              ],
            },
            contents: [{ parts: [{ text: question }] }],
            generationConfig: { maxOutputTokens: 180 },
          }),
          signal,
        },
      );

      if (!response.ok) {
        throw new Error("Gemini request failed");
      }

      const payload: unknown = await response.json();
      const parsed = responseSchema.safeParse(payload);
      if (!parsed.success) {
        throw new Error("Gemini returned an invalid response");
      }

      const answer = parsed.data.candidates
        ?.flatMap((candidate) => candidate.content.parts ?? [])
        .map((part) => part.text ?? "")
        .join("")
        .trim();
      if (!answer) {
        throw new Error("Gemini returned an empty response");
      }
      return answer;
    },
  };
}
