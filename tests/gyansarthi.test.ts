import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { createApp } from "../server/src/app";
import {
  DEFAULT_GYANSARTHI_DAILY_LIMIT,
  loadGeminiConfig,
  loadServerConfig,
} from "../server/src/config";
import { HttpError } from "../server/src/errors/http-error";
import { createAccessToken } from "../server/src/services/access-tokens";
import type {
  AppServices,
  GyanSarthiLanguage,
} from "../server/src/services/contracts";
import {
  createGeminiProvider,
  type GyanSarthiProvider,
} from "../server/src/services/gemini-provider";
import {
  createGyanSarthiService,
  getIndiaUsageDate,
  type GyanSarthiUsageStore,
} from "../server/src/services/gyansarthi-service";
import {
  askGyanSarthi,
  getGyanSarthiRetryMessage,
  getGyanSarthiSignInMessage,
  GYANSARTHI_RETRY_MESSAGE,
  GYANSARTHI_SIGN_IN_MESSAGE,
} from "../client/src/lib/gyansarthi";
import { getGyanSarthiVoiceCommand } from "../client/src/lib/gyansarthi-voice";

const userA = "00000000-0000-4000-8000-000000000001";
const userB = "00000000-0000-4000-8000-000000000002";
const jwtSecret = new TextEncoder().encode("a-test-secret-that-is-long-enough");

function createMemoryUsageStore() {
  const counts = new Map<string, number>();
  const keyOf = (userId: string, date: string) => `${userId}:${date}`;
  const store: GyanSarthiUsageStore = {
    async reserve(userId, date, dailyLimit) {
      const key = keyOf(userId, date);
      const current = counts.get(key) ?? 0;
      if (current >= dailyLimit) return false;
      counts.set(key, current + 1);
      return true;
    },
    async release(userId, date) {
      const key = keyOf(userId, date);
      counts.set(key, Math.max((counts.get(key) ?? 0) - 1, 0));
    },
  };
  return {
    store,
    count(userId: string, date: string) {
      return counts.get(keyOf(userId, date)) ?? 0;
    },
  };
}

function createServices(gyanSarthi: AppServices["gyanSarthi"]): AppServices {
  return {
    jwtSecret,
    auth: {
      register: async () => {
        throw new Error("Not implemented in test");
      },
      login: async () => null,
      refresh: async () => null,
      logout: async () => {},
      deleteAccount: async () => {},
      getUser: async () => null,
    },
    userData: {
      createAttempt: async () => {
        throw new Error("Not implemented in test");
      },
      listAttempts: async () => [],
      importDeviceProgress: async () => ({ imported: true }),
      listStudyActivity: async () => [],
      replaceStudyActivity: async () => {},
      clearProgress: async () => {},
    },
    gyanSarthi,
  };
}

async function startTestServer(services: AppServices) {
  const server = createApp(
    { port: 0, corsOrigins: [], gyanSarthiDailyLimit: 10 },
    { windowMs: 60_000, limit: 120 },
    services,
  ).listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Could not determine test server address");
  }

  return {
    url: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        server.closeAllConnections();
      }),
  };
}

test("daily limit is configured with a default of ten and positive integer validation", () => {
  assert.equal(
    loadServerConfig({}).gyanSarthiDailyLimit,
    DEFAULT_GYANSARTHI_DAILY_LIMIT,
  );
  assert.equal(
    loadServerConfig({ GYANSARTHI_DAILY_LIMIT: "3" }).gyanSarthiDailyLimit,
    3,
  );
  assert.throws(
    () => loadServerConfig({ GYANSARTHI_DAILY_LIMIT: "0" }),
    /GYANSARTHI_DAILY_LIMIT must be a positive 32-bit integer/,
  );
});

test("the configured Gemini Flash-Lite model and server key are validated", () => {
  assert.deepEqual(
    loadGeminiConfig({
      GEMINI_API_KEY: "test-key-not-a-real-credential",
      GEMINI_MODEL: "gemini-3.5-flash-lite",
    }),
    {
      apiKey: "test-key-not-a-real-credential",
      model: "gemini-3.5-flash-lite",
    },
  );
  assert.throws(() => loadGeminiConfig({}), /GEMINI_API_KEY is required/i);
  assert.throws(
    () =>
      loadGeminiConfig({
        GEMINI_API_KEY: "test-key",
        GEMINI_MODEL: "not/a-model",
      }),
    /GEMINI_MODEL is invalid/i,
  );
});

test("Gemini provider uses the server key header and returns plain text", async () => {
  let requestUrl = "";
  let requestHeaders: Headers | undefined;
  let requestBody: unknown;
  const provider = createGeminiProvider(
    {
      apiKey: "test-key-not-a-real-credential",
      model: "gemini-3.5-flash-lite",
    },
    async (input, init) => {
      requestUrl = String(input);
      requestHeaders = new Headers(init?.headers);
      requestBody = JSON.parse(String(init?.body)) as unknown;
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: "A short SSC study answer." }],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    },
  );

  const answer = await provider.generateAnswer(
    "How should I revise?",
    "english",
    new AbortController().signal,
  );

  assert.equal(answer, "A short SSC study answer.");
  assert.match(requestUrl, /models\/gemini-3\.5-flash-lite:generateContent$/);
  assert.equal(new URL(requestUrl).search, "");
  assert.equal(
    requestHeaders?.get("x-goog-api-key"),
    "test-key-not-a-real-credential",
  );
  assert.equal(
    (
      requestBody as {
        generationConfig: { maxOutputTokens: number };
      }
    ).generationConfig.maxOutputTokens,
    180,
  );
});

test("GyanSarthi answers in the requested language and strips Markdown", async () => {
  const usageStore = createMemoryUsageStore();
  const languages: GyanSarthiLanguage[] = [];
  const provider: GyanSarthiProvider = {
    async generateAnswer(_question, language) {
      languages.push(language);
      return "**सीधा जवाब**: *चार*";
    },
  };
  const service = createGyanSarthiService(
    usageStore.store,
    provider,
    () => new Date("2026-12-30T06:00:00.000Z"),
  );

  const result = await service.ask(userA, "कितना?", "hindi");

  assert.deepEqual(result, { answer: "सीधा जवाब: चार" });
  assert.deepEqual(languages, ["hindi"]);
  assert.equal(usageStore.count(userA, "2026-12-30"), 1);
});

test("India-local usage date changes exactly at midnight IST", () => {
  assert.equal(
    getIndiaUsageDate(new Date("2026-12-30T18:29:59.999Z")),
    "2026-12-30",
  );
  assert.equal(
    getIndiaUsageDate(new Date("2026-12-30T18:30:00.000Z")),
    "2026-12-31",
  );
});

test("daily reservations are atomic under parallel requests and use the configured limit", async () => {
  const usageStore = createMemoryUsageStore();
  let providerCalls = 0;
  const service = createGyanSarthiService(
    usageStore.store,
    {
      async generateAnswer() {
        providerCalls += 1;
        await Promise.resolve();
        return "Study answer.";
      },
    },
    () => new Date("2026-12-30T06:00:00.000Z"),
    undefined,
    4,
  );

  const results = await Promise.allSettled(
    Array.from({ length: 15 }, () =>
      service.ask(userA, "Question?", "english"),
    ),
  );

  assert.equal(
    results.filter((result) => result.status === "fulfilled").length,
    4,
  );
  assert.equal(
    results.filter((result) => result.status === "rejected").length,
    11,
  );
  assert.equal(providerCalls, 4);
  assert.equal(usageStore.count(userA, "2026-12-30"), 4);
});

test("failed provider calls release the reserved daily question", async () => {
  const usageStore = createMemoryUsageStore();
  let shouldFail = true;
  const service = createGyanSarthiService(
    usageStore.store,
    {
      async generateAnswer() {
        if (shouldFail) throw new Error("Provider failure");
        return "A safe answer.";
      },
    },
    () => new Date("2026-12-30T06:00:00.000Z"),
  );

  await assert.rejects(
    service.ask(userA, "Question?", "english"),
    (error: unknown) =>
      error instanceof HttpError &&
      error.statusCode === 503 &&
      error.message === GYANSARTHI_RETRY_MESSAGE,
  );
  assert.equal(usageStore.count(userA, "2026-12-30"), 0);

  shouldFail = false;
  assert.deepEqual(await service.ask(userA, "Question?", "english"), {
    answer: "A safe answer.",
  });
  assert.equal(usageStore.count(userA, "2026-12-30"), 1);
});

test("provider timeouts release the user's reserved question", async () => {
  const usageStore = createMemoryUsageStore();
  const service = createGyanSarthiService(
    usageStore.store,
    {
      generateAnswer(_question, _language, signal) {
        return new Promise<string>((_resolve, reject) => {
          signal.addEventListener(
            "abort",
            () => reject(new Error("Request timed out")),
            { once: true },
          );
        });
      },
    },
    () => new Date("2026-12-30T06:00:00.000Z"),
    1,
  );

  await assert.rejects(
    service.ask(userA, "Question?", "english"),
    (error: unknown) =>
      error instanceof HttpError &&
      error.statusCode === 503 &&
      error.message === GYANSARTHI_RETRY_MESSAGE,
  );
  assert.equal(usageStore.count(userA, "2026-12-30"), 0);
});

test("service enforces question and answer length limits", async () => {
  const usageStore = createMemoryUsageStore();
  let providerCalls = 0;
  const service = createGyanSarthiService(
    usageStore.store,
    {
      async generateAnswer() {
        providerCalls += 1;
        return "a".repeat(900);
      },
    },
    () => new Date("2026-12-30T06:00:00.000Z"),
  );

  await assert.rejects(
    service.ask(userA, "x".repeat(1001), "english"),
    (error: unknown) => error instanceof HttpError && error.statusCode === 400,
  );
  const result = await service.ask(userA, "Question?", "english");
  assert.equal(result.answer.length, 600);
  assert.equal(providerCalls, 1);
  assert.equal(usageStore.count(userA, "2026-12-30"), 1);
});

test("unauthenticated GyanSarthi requests are rejected before the service", async (t) => {
  let callCount = 0;
  const server = await startTestServer(
    createServices({
      ask: async () => {
        callCount += 1;
        return { answer: "Should not be returned." };
      },
    }),
  );
  t.after(server.close);

  const response = await fetch(`${server.url}/api/gyansarthi/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question: "Explain percentages",
      language: "english",
    }),
  });

  assert.equal(response.status, 401);
  assert.equal(callCount, 0);
});

test("the global per-minute limit is shared across authenticated users", async (t) => {
  let callCount = 0;
  const server = await startTestServer(
    createServices({
      ask: async () => {
        callCount += 1;
        return { answer: "Short answer." };
      },
    }),
  );
  t.after(server.close);
  const tokens = [
    await createAccessToken(userA, jwtSecret),
    await createAccessToken(userB, jwtSecret),
  ];
  const statuses: number[] = [];

  for (let requestNumber = 0; requestNumber < 31; requestNumber += 1) {
    const response = await fetch(`${server.url}/api/gyansarthi/ask`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokens[requestNumber % tokens.length]}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        question: "How do I revise?",
        language: "english",
      }),
    });
    statuses.push(response.status);
  }

  assert.deepEqual(statuses.slice(0, 30), Array(30).fill(200));
  assert.equal(statuses[30], 429);
  assert.equal(callCount, 30);
});

test("client askGyanSarthi posts only to the authenticated API", async () => {
  let capturedPath = "";
  let capturedOptions: RequestInit | undefined;
  const answer = await askGyanSarthi(
    "How should I revise?",
    "english",
    async (path, options) => {
      capturedPath = path;
      capturedOptions = options;
      return new Response(
        JSON.stringify({ answer: "Review one topic daily." }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    },
  );

  assert.equal(answer, "Review one topic daily.");
  assert.equal(capturedPath, "/api/gyansarthi/ask");
  assert.equal(capturedOptions?.method, "POST");
  assert.equal(
    capturedOptions?.body,
    JSON.stringify({ question: "How should I revise?", language: "english" }),
  );
});

test("client maps authentication and quota/server errors to accessible messages", async () => {
  const unauthorized = async () => new Response("{}", { status: 401 });
  const limited = async () => new Response("{}", { status: 429 });
  const answer = async () => new Response("{}", { status: 503 });

  await assert.rejects(
    askGyanSarthi("Question?", "english", unauthorized),
    new RegExp(GYANSARTHI_SIGN_IN_MESSAGE),
  );
  await assert.rejects(
    askGyanSarthi("Question?", "english", limited),
    new RegExp(GYANSARTHI_RETRY_MESSAGE),
  );
  await assert.rejects(
    askGyanSarthi("Question?", "english", answer),
    new RegExp(GYANSARTHI_RETRY_MESSAGE),
  );
});

test("GyanSarthi Hindi controls match only whole commands", () => {
  assert.equal(getGyanSarthiVoiceCommand("भेजो", "hindi"), "send");
  assert.equal(getGyanSarthiVoiceCommand("पूछो", "hindi"), "ask");
  assert.equal(getGyanSarthiVoiceCommand("send", "english"), "send");
  assert.equal(getGyanSarthiVoiceCommand("रुको।", "hindi"), "stop");
  assert.equal(getGyanSarthiVoiceCommand("दोबारा सुनाओ", "hindi"), "replay");
  assert.equal(getGyanSarthiVoiceCommand("मिटाओ", "hindi"), "clear");
  assert.equal(getGyanSarthiVoiceCommand("होम", "hindi"), "home");
  assert.equal(getGyanSarthiVoiceCommand("कृपया भेजो", "hindi"), null);
  assert.equal(getGyanSarthiVoiceCommand("भेजो", "english"), null);
});

test("GyanSarthi status messages follow the selected language", () => {
  assert.equal(
    getGyanSarthiSignInMessage("hindi"),
    "ज्ञान सारथी का उपयोग करने के लिए कृपया साइन इन करें।",
  );
  assert.equal(
    getGyanSarthiRetryMessage("hindi"),
    "कृपया बाद में फिर से प्रयास करें।",
  );
});

test("GyanSarthi quota response uses the selected language", async () => {
  await assert.rejects(
    askGyanSarthi(
      "प्रश्न?",
      "hindi",
      async () => new Response("{}", { status: 429 }),
    ),
    (error: unknown) =>
      error instanceof Error && error.message === "कृपया बाद में फिर से प्रयास करें।",
  );
});

test("client rejects empty and oversized questions before making a request", async () => {
  let callCount = 0;
  const request = async () => {
    callCount += 1;
    return new Response(JSON.stringify({ answer: "Answer." }), { status: 200 });
  };

  await assert.rejects(
    askGyanSarthi("   ", "english", request),
    /question is required/i,
  );
  await assert.rejects(
    askGyanSarthi("x".repeat(1001), "english", request),
    /1000 characters/i,
  );
  assert.equal(callCount, 0);
});
