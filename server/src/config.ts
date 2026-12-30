export interface ServerConfig {
  port: number;
  corsOrigins: readonly string[];
  gyanSarthiDailyLimit: number;
}

export interface GeminiConfig {
  apiKey: string;
  model: string;
}

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_GYANSARTHI_DAILY_LIMIT = 10;

export function loadGeminiConfig(
  env: NodeJS.ProcessEnv = process.env,
): GeminiConfig {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is required to start the API");
  }

  const model = env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  if (!/^[a-z0-9][a-z0-9.-]{0,80}$/i.test(model)) {
    throw new Error("GEMINI_MODEL is invalid");
  }

  return { apiKey, model };
}

export function parseCorsOrigins(value: string): string[] {
  const origins = new Set<string>();

  for (const rawOrigin of value.split(",")) {
    const candidate = rawOrigin.trim();
    if (!candidate) continue;

    let url: URL;
    try {
      url = new URL(candidate);
    } catch {
      throw new Error(`CORS_ORIGIN contains an invalid origin: ${candidate}`);
    }

    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      url.username.length > 0 ||
      url.password.length > 0 ||
      url.pathname !== "/" ||
      url.search.length > 0 ||
      url.hash.length > 0
    ) {
      throw new Error(`CORS_ORIGIN must contain only HTTP(S) origins`);
    }

    origins.add(url.origin);
  }

  return Array.from(origins);
}

function parsePort(value: string | undefined): number {
  if (value === undefined || value.trim() === "") return 5000;

  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }
  return port;
}

function parseGyanSarthiDailyLimit(value: string | undefined): number {
  if (value === undefined || value.trim() === "") {
    return DEFAULT_GYANSARTHI_DAILY_LIMIT;
  }

  const limit = Number(value);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 2_147_483_647) {
    throw new Error("GYANSARTHI_DAILY_LIMIT must be a positive 32-bit integer");
  }
  return limit;
}

export function loadServerConfig(
  env: NodeJS.ProcessEnv = process.env,
): ServerConfig {
  return {
    port: parsePort(env.PORT),
    corsOrigins: parseCorsOrigins(env.CORS_ORIGIN ?? ""),
    gyanSarthiDailyLimit: parseGyanSarthiDailyLimit(env.GYANSARTHI_DAILY_LIMIT),
  };
}
