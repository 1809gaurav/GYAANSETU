import { z } from "zod";
import type { AppLanguage } from "@/hooks/use-language";

const localizedTextSchema = z.object({
  en: z.string().min(1),
  hi: z.string().min(1),
});

const slideSchema = z.object({
  title: localizedTextSchema,
  points: z.object({
    en: z.array(z.string().min(1)).min(1),
    hi: z.array(z.string().min(1)).min(1),
  }),
});

export const examGuideSchema = z.object({
  lastChecked: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  officialSite: z.literal("https://ssc.gov.in"),
  exams: z
    .array(
      z.object({
        id: z.enum(["cgl", "chsl", "mts"]),
        name: z.string().min(1),
        slides: z.array(slideSchema).length(7),
      }),
    )
    .length(3),
});

export type ExamGuideSlide = z.infer<typeof slideSchema>;

export function getSlideText(
  slide: ExamGuideSlide,
  language: AppLanguage,
): string {
  const locale = language === "hindi" ? "hi" : "en";
  return [slide.title[locale], ...slide.points[locale]].join("\n");
}
