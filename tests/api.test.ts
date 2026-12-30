import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import express from "express";
import { z } from "zod";
import { createApp } from "../server/src/app";
import { parseCorsOrigins } from "../server/src/config";
import { errorHandler } from "../server/src/middleware/error-handler";
import {
  boundedString,
  withValidatedBody,
} from "../server/src/middleware/validated-body";

interface TestServer {
  url: string;
  close: () => Promise<void>;
}

function getErrorCode(value: unknown): string | undefined {
  if (typeof value !== "object" || value === null || !("error" in value)) {
    return undefined;
  }
  const error = value.error;
  return typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
    ? error.code
    : undefined;
}

async function startTestServer(app: express.Express): Promise<TestServer> {
  const server = app.listen(0, "127.0.0.1");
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

test("health returns status and uptime", async (t) => {
  const server = await startTestServer(
    createApp({ port: 0, corsOrigins: [], gyanSarthiDailyLimit: 10 }),
  );
  t.after(server.close);

  const response = await fetch(`${server.url}/api/health`);
  const body: unknown = await response.json();

  assert.equal(response.status, 200);
  assert.ok(typeof body === "object" && body !== null);
  assert.deepEqual(Object.keys(body).sort(), ["status", "uptime"]);
  assert.equal("status" in body ? body.status : undefined, "ok");
  assert.equal("uptime" in body && typeof body.uptime === "number", true);
});

test("CORS accepts only configured origins and answers preflight", async (t) => {
  const server = await startTestServer(
    createApp({
      port: 0,
      corsOrigins: ["https://app.example"],
      gyanSarthiDailyLimit: 10,
    }),
  );
  t.after(server.close);

  const allowed = await fetch(`${server.url}/api/health`, {
    headers: { Origin: "https://app.example" },
  });
  assert.equal(
    allowed.headers.get("access-control-allow-origin"),
    "https://app.example",
  );
  assert.equal(allowed.headers.get("access-control-allow-credentials"), "true");

  const blocked = await fetch(`${server.url}/api/health`, {
    headers: { Origin: "https://untrusted.example" },
  });
  assert.equal(blocked.status, 403);
  assert.equal(getErrorCode(await blocked.json()), "ORIGIN_NOT_ALLOWED");

  const preflight = await fetch(`${server.url}/api/health`, {
    method: "OPTIONS",
    headers: {
      Origin: "https://app.example",
      "Access-Control-Request-Method": "POST",
    },
  });
  assert.equal(preflight.status, 204);
  assert.equal(
    preflight.headers.get("access-control-allow-methods"),
    "GET,POST,PUT,PATCH,DELETE,OPTIONS",
  );
});

test("CORS origin configuration rejects wildcards and paths", () => {
  assert.deepEqual(
    parseCorsOrigins("https://app.example, https://staff.example/"),
    ["https://app.example", "https://staff.example"],
  );
  assert.throws(() => parseCorsOrigins("*"));
  assert.throws(() => parseCorsOrigins("https://app.example/path"));
});

test("an empty CORS allowlist denies browser origins", async (t) => {
  const server = await startTestServer(
    createApp({ port: 0, corsOrigins: [], gyanSarthiDailyLimit: 10 }),
  );
  t.after(server.close);

  const response = await fetch(`${server.url}/api/health`, {
    headers: { Origin: "https://app.example" },
  });

  assert.equal(response.status, 403);
  assert.equal(response.headers.get("access-control-allow-origin"), null);
});

test("JSON parser rejects oversized and malformed bodies with central errors", async (t) => {
  const server = await startTestServer(
    createApp({ port: 0, corsOrigins: [], gyanSarthiDailyLimit: 10 }),
  );
  t.after(server.close);

  const oversized = await fetch(`${server.url}/api/missing`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ value: "x".repeat(33 * 1024) }),
  });
  assert.equal(oversized.status, 413);
  assert.equal(getErrorCode(await oversized.json()), "BODY_TOO_LARGE");

  const malformed = await fetch(`${server.url}/api/missing`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '{"unterminated":',
  });
  assert.equal(malformed.status, 400);
  assert.equal(getErrorCode(await malformed.json()), "INVALID_JSON");
});

test("Zod body validation trims strings, enforces limits, and uses the error handler", async (t) => {
  const app = express();
  const schema = z.object({ message: boundedString(5) }).strict();
  app.use(express.json());
  app.post(
    "/validate",
    withValidatedBody(schema, (body, _request, response) => {
      response.json({ message: body.message });
    }),
  );
  app.use(errorHandler);

  const server = await startTestServer(app);
  t.after(server.close);

  const valid = await fetch(`${server.url}/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: " hello " }),
  });
  assert.deepEqual(await valid.json(), { message: "hello" });

  const tooLong = await fetch(`${server.url}/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "longer" }),
  });
  assert.equal(tooLong.status, 400);
  assert.equal(getErrorCode(await tooLong.json()), "VALIDATION_ERROR");
});

test("API rate limits return the standard error shape", async (t) => {
  const server = await startTestServer(
    createApp(
      { port: 0, corsOrigins: [], gyanSarthiDailyLimit: 10 },
      { windowMs: 60_000, limit: 2 },
    ),
  );
  t.after(server.close);

  assert.equal((await fetch(`${server.url}/api/missing`)).status, 404);
  assert.equal((await fetch(`${server.url}/api/missing`)).status, 404);
  const limited = await fetch(`${server.url}/api/missing`);
  assert.equal(limited.status, 429);
  assert.equal(getErrorCode(await limited.json()), "RATE_LIMITED");
});
