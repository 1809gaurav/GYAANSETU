import { createApp } from "./app";
import { loadGeminiConfig, loadServerConfig } from "./config";
import { createDatabase } from "./db/client";
import { getJwtSecret } from "./services/access-tokens";
import { createAuthService } from "./services/auth-service";
import {
  createGyanSarthiService,
  createGyanSarthiUsageStore,
} from "./services/gyansarthi-service";
import { createGeminiProvider } from "./services/gemini-provider";
import { createUserDataService } from "./services/user-data-service";

const config = loadServerConfig();
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to start the API");
}

const jwtSecret = getJwtSecret(process.env.JWT_SECRET);
const geminiConfig = loadGeminiConfig();
const { db, pool } = createDatabase(databaseUrl);
const app = createApp(config, undefined, {
  auth: createAuthService(db, jwtSecret),
  userData: createUserDataService(db),
  gyanSarthi: createGyanSarthiService(
    createGyanSarthiUsageStore(db),
    createGeminiProvider(geminiConfig),
    undefined,
    undefined,
    config.gyanSarthiDailyLimit,
  ),
  jwtSecret,
});

const server = app.listen(config.port, "0.0.0.0", () => {
  console.log(`GyanSetu API listening on port ${config.port}`);
});

process.once("SIGTERM", () => {
  server.close(() => {
    void pool.end();
  });
});
