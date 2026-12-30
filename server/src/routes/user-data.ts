import { Router } from "express";
import { z } from "zod";
import {
  requireAuthentication,
  getAuthenticatedUserId,
} from "../middleware/authenticate";
import { withValidatedBody } from "../middleware/validated-body";
import type {
  ImportedAttempt,
  ScoredAttemptInput,
  StudyActivityInput,
  UserDataService,
} from "../services/contracts";

const categories = [
  "quant",
  "reasoning",
  "english",
  "general-awareness",
  "mix",
] as const;
const answerSchema = z
  .object({
    questionId: z.string().trim().min(1).max(64),
    selectedOptionIndex: z.number().int().min(0).max(3).nullable(),
  })
  .strict();
const attemptIdentity = {
  id: z.string().uuid(),
  category: z.enum(categories),
  completedAt: z.string().datetime({ offset: true }),
};

const scoredAttemptSchema = z
  .object({
    ...attemptIdentity,
    answers: z.array(answerSchema).length(25),
  })
  .strict()
  .superRefine((attempt, context) => {
    if (
      new Set(attempt.answers.map((answer) => answer.questionId)).size !==
      attempt.answers.length
    ) {
      context.addIssue({
        code: "custom",
        path: ["answers"],
        message: "Answers must have distinct question IDs",
      });
    }
  });

const importedScoredAttemptSchema = scoredAttemptSchema
  .extend({ importedUnverified: z.literal(false) })
  .strict();
const importedLegacyAttemptSchema = z
  .object({
    ...attemptIdentity,
    totalQuestions: z.number().int().positive().max(100),
    correct: z.number().int().nonnegative().max(100),
    wrong: z.number().int().nonnegative().max(100),
    skipped: z.number().int().nonnegative().max(100),
    importedUnverified: z.literal(true),
  })
  .strict()
  .superRefine((attempt, context) => {
    if (
      attempt.correct + attempt.wrong + attempt.skipped !==
      attempt.totalQuestions
    ) {
      context.addIssue({
        code: "custom",
        path: ["correct"],
        message: "Correct, wrong, and skipped totals must match totalQuestions",
      });
    }
  });

const importedAttemptSchema = z.discriminatedUnion("importedUnverified", [
  importedScoredAttemptSchema,
  importedLegacyAttemptSchema,
]);

const studyActivitySchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    milliseconds: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  })
  .strict();

const importSchema = z
  .object({
    attempts: z.array(importedAttemptSchema).max(500),
    studyActivity: z.array(studyActivitySchema).max(4000),
  })
  .strict()
  .superRefine((progress, context) => {
    if (
      new Set(progress.attempts.map((attempt) => attempt.id)).size !==
      progress.attempts.length
    ) {
      context.addIssue({
        code: "custom",
        path: ["attempts"],
        message: "Imported attempt IDs must be unique",
      });
    }
    if (
      new Set(progress.studyActivity.map((activity) => activity.date)).size !==
      progress.studyActivity.length
    ) {
      context.addIssue({
        code: "custom",
        path: ["studyActivity"],
        message: "Study activity dates must be unique",
      });
    }
  });

const replaceStudyActivitySchema = z
  .object({ activity: z.array(studyActivitySchema).max(4000) })
  .strict();

export function createUserDataRouter(
  userDataService: UserDataService,
  jwtSecret: Uint8Array,
) {
  const router = Router();
  router.use(requireAuthentication(jwtSecret));

  router.post(
    "/quiz-attempts",
    withValidatedBody(scoredAttemptSchema, async (body, request, response) => {
      const attempt = await userDataService.createAttempt(
        getAuthenticatedUserId(request),
        body satisfies ScoredAttemptInput,
      );
      response.status(201).json({ attempt });
    }),
  );

  router.get("/quiz-attempts", async (request, response, next) => {
    try {
      const attempts = await userDataService.listAttempts(
        getAuthenticatedUserId(request),
      );
      response.json({ attempts });
    } catch (error) {
      next(error);
    }
  });

  router.post(
    "/device-progress/import",
    withValidatedBody(importSchema, async (body, request, response) => {
      const progress = {
        attempts: body.attempts as ImportedAttempt[],
        studyActivity: body.studyActivity satisfies StudyActivityInput[],
      };
      const result = await userDataService.importDeviceProgress(
        getAuthenticatedUserId(request),
        progress,
      );
      response.json(result);
    }),
  );

  router.get("/study-activity", async (request, response, next) => {
    try {
      const activity = await userDataService.listStudyActivity(
        getAuthenticatedUserId(request),
      );
      response.json({ activity });
    } catch (error) {
      next(error);
    }
  });

  router.delete("/device-progress", async (request, response, next) => {
    try {
      await userDataService.clearProgress(getAuthenticatedUserId(request));
      response.sendStatus(204);
    } catch (error) {
      next(error);
    }
  });

  router.put(
    "/study-activity",
    withValidatedBody(
      replaceStudyActivitySchema,
      async (body, request, response) => {
        await userDataService.replaceStudyActivity(
          getAuthenticatedUserId(request),
          body.activity,
        );
        response.sendStatus(204);
      },
    ),
  );

  return router;
}
