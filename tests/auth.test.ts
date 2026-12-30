import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { createApp } from "../server/src/app";
import { createAccessToken } from "../server/src/services/access-tokens";
import type {
  AppServices,
  QuizAttemptRecord,
} from "../server/src/services/contracts";

const userA = "00000000-0000-4000-8000-000000000001";
const userB = "00000000-0000-4000-8000-000000000002";
const secret = new TextEncoder().encode("a-test-secret-that-is-long-enough");

async function startTestServer(services: AppServices) {
  const server = createApp(
    { port: 0, corsOrigins: [], gyanSarthiDailyLimit: 10 },
    { windowMs: 60_000, limit: 100 },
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

function createServices(
  overrides: Partial<AppServices["auth"]> = {},
  listAttempts: (
    userId: string,
  ) => Promise<QuizAttemptRecord[]> = async () => [],
): AppServices {
  return {
    jwtSecret: secret,
    auth: {
      register: async () => {
        throw new Error("Not implemented in test");
      },
      login: async () => null,
      refresh: async () => null,
      logout: async () => {},
      deleteAccount: async () => {},
      getUser: async () => null,
      ...overrides,
    },
    userData: {
      createAttempt: async () => {
        throw new Error("Not implemented in test");
      },
      listAttempts,
      importDeviceProgress: async () => ({ imported: true }),
      listStudyActivity: async () => [],
      replaceStudyActivity: async () => {},
      clearProgress: async () => {},
    },
    gyanSarthi: {
      ask: async () => ({ answer: "Test answer" }),
    },
  };
}

test("authenticated attempt reads are scoped to the token user", async (t) => {
  const requestedUserIds: string[] = [];
  const attemptA = {
    id: "00000000-0000-4000-8000-000000000010",
    category: "quant" as const,
    totalQuestions: 25,
    correct: 20,
    wrong: 3,
    skipped: 2,
    completedAt: "2026-12-29T00:00:00.000Z",
    importedUnverified: false,
    answers: [],
  };
  const attemptB = { ...attemptA, id: "00000000-0000-4000-8000-000000000011" };
  const server = await startTestServer(
    createServices({}, async (userId) => {
      requestedUserIds.push(userId);
      return userId === userA ? [attemptA] : [attemptB];
    }),
  );
  t.after(server.close);

  const tokenA = await createAccessToken(userA, secret);
  const response = await fetch(
    `${server.url}/api/quiz-attempts?userId=${userB}`,
    {
      headers: {
        Authorization: `Bearer ${tokenA}`,
        "X-User-Id": userB,
      },
    },
  );

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { attempts: [attemptA] });
  assert.deepEqual(requestedUserIds, [userA]);
});

test("clearing progress only targets the authenticated user", async (t) => {
  const clearedUserIds: string[] = [];
  const services = createServices();
  services.userData.clearProgress = async (userId) => {
    clearedUserIds.push(userId);
  };
  const server = await startTestServer(services);
  t.after(server.close);

  const tokenA = await createAccessToken(userA, secret);
  const response = await fetch(`${server.url}/api/device-progress`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${tokenA}`,
      "X-User-Id": userB,
    },
  });

  assert.equal(response.status, 204);
  assert.deepEqual(clearedUserIds, [userA]);
});

test("login uses the same error for an unknown email and a wrong password", async (t) => {
  const server = await startTestServer(createServices());
  t.after(server.close);

  const responses = await Promise.all(
    [
      { email: "missing@example.com", password: "password-123" },
      { email: "known@example.com", password: "incorrect-password" },
    ].map((credentials) =>
      fetch(`${server.url}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      }),
    ),
  );
  const bodies: unknown[] = await Promise.all(
    responses.map((response) => response.json() as Promise<unknown>),
  );

  assert.deepEqual(
    responses.map((response) => response.status),
    [401, 401],
  );
  assert.deepEqual(bodies[0], bodies[1]);
  assert.equal(
    typeof bodies[0] === "object" &&
      bodies[0] !== null &&
      "error" in bodies[0] &&
      typeof bodies[0].error === "object" &&
      bodies[0].error !== null &&
      "message" in bodies[0].error
      ? bodies[0].error.message
      : undefined,
    "Email or password is incorrect",
  );
});

test("auth endpoints enforce their stricter rate limit", async (t) => {
  const server = await startTestServer(createServices());
  t.after(server.close);

  const statuses: number[] = [];
  for (let requestNumber = 0; requestNumber < 11; requestNumber += 1) {
    const response = await fetch(`${server.url}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-For": "198.51.100.42",
      },
      body: JSON.stringify({
        email: "missing@example.com",
        password: "password-123",
      }),
    });
    statuses.push(response.status);
  }

  assert.deepEqual(statuses.slice(0, 10), Array(10).fill(401));
  assert.equal(statuses[10], 429);
});

test("refresh responses set a secure, HTTP-only, scoped cookie", async (t) => {
  const services = createServices({
    refresh: async (refreshToken) => {
      assert.equal(refreshToken, "test-refresh-token");
      return {
        user: { id: userA, email: "user@example.com" },
        accessToken: "test-access-token",
        refreshToken: "rotated-refresh-token",
      };
    },
  });
  const server = await startTestServer(services);
  t.after(server.close);

  const response = await fetch(`${server.url}/api/auth/refresh`, {
    method: "POST",
    headers: {
      Cookie: "gyansetu_refresh=test-refresh-token",
      "Content-Type": "application/json",
      "X-Forwarded-For": "203.0.113.58",
    },
    body: "{}",
  });
  const cookie = response.headers.get("set-cookie") ?? "";

  assert.equal(response.status, 200);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /Secure/i);
  assert.match(cookie, /SameSite=Strict/i);
  assert.match(cookie, /Path=\/api\/auth/i);
  assert.match(cookie, /rotated-refresh-token/);
});

test("protected user routes reject requests without an access token", async (t) => {
  const server = await startTestServer(createServices());
  t.after(server.close);

  const response = await fetch(`${server.url}/api/quiz-attempts`);
  assert.equal(response.status, 401);
});

test("device progress imports accept bounded payloads larger than the normal JSON limit", async (t) => {
  const userDataCalls: number[] = [];
  const services = createServices();
  services.userData.importDeviceProgress = async (_userId, progress) => {
    userDataCalls.push(progress.attempts.length, progress.studyActivity.length);
    return { imported: true };
  };
  const server = await startTestServer(services);
  t.after(server.close);

  const token = await createAccessToken(userA, secret);
  const attempts = Array.from({ length: 300 }, (_, index) => ({
    id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    category: "quant",
    totalQuestions: 25,
    correct: 20,
    wrong: 3,
    skipped: 2,
    completedAt: "2026-12-29T00:00:00.000Z",
    importedUnverified: true,
  }));
  const studyActivity = Array.from({ length: 500 }, (_, index) => ({
    date: new Date(Date.UTC(2020, 0, index + 1)).toISOString().slice(0, 10),
    milliseconds: 60_000,
  }));
  const body = JSON.stringify({ attempts, studyActivity });
  assert.ok(Buffer.byteLength(body) > 32 * 1024);
  const response = await fetch(`${server.url}/api/device-progress/import`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body,
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { imported: true });
  assert.deepEqual(userDataCalls, [300, 500]);
});
