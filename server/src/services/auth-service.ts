import * as argon2 from "argon2";
import type { HashOptions } from "argon2";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { AppDatabase } from "../db/client";
import { refreshTokens, settings, users } from "../db/schema";
import { HttpError } from "../errors/http-error";
import type { AuthService, AuthSession, AuthUser } from "./contracts";
import { createAccessToken } from "./access-tokens";

const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} satisfies HashOptions;
const DUMMY_PASSWORD = "not-a-valid-user-password";

function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function createRefreshToken(): {
  token: string;
  tokenHash: string;
  id: string;
  familyId: string;
} {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: hashRefreshToken(token),
    id: randomUUID(),
    familyId: randomUUID(),
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}

export function createAuthService(
  db: AppDatabase,
  jwtSecret: Uint8Array,
): AuthService {
  let dummyHash: Promise<string> | undefined;

  async function getDummyHash(): Promise<string> {
    const currentHash = dummyHash;
    if (currentHash) return currentHash;

    const generatedHash = argon2.hash(DUMMY_PASSWORD, {
      ...ARGON2_OPTIONS,
      raw: false,
    });
    dummyHash = generatedHash;
    return generatedHash;
  }

  async function finishSession(
    user: AuthUser,
    refreshToken: string,
  ): Promise<AuthSession> {
    return {
      user,
      refreshToken,
      accessToken: await createAccessToken(user.id, jwtSecret),
    };
  }

  return {
    async register(emailInput, password) {
      const email = emailInput.trim().toLowerCase();
      const passwordHash = await argon2.hash(password, {
        ...ARGON2_OPTIONS,
        raw: false,
      });
      const tokens = createRefreshToken();
      const user = await db
        .transaction(async (transaction) => {
          const [createdUser] = await transaction
            .insert(users)
            .values({ email, passwordHash })
            .returning({ id: users.id, email: users.email });

          if (!createdUser) {
            throw new Error("User insert returned no row");
          }

          await transaction.insert(settings).values({ userId: createdUser.id });
          await transaction.insert(refreshTokens).values({
            id: tokens.id,
            userId: createdUser.id,
            tokenHash: tokens.tokenHash,
            familyId: tokens.familyId,
            expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
          });

          return createdUser;
        })
        .catch((error: unknown) => {
          if (isUniqueViolation(error)) {
            throw new HttpError(
              409,
              "ACCOUNT_EXISTS",
              "An account with this email already exists",
            );
          }
          throw error;
        });

      return finishSession(user, tokens.token);
    },

    async login(emailInput, password) {
      const email = emailInput.trim().toLowerCase();
      const [user] = await db
        .select({
          id: users.id,
          email: users.email,
          passwordHash: users.passwordHash,
        })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      const validPassword = await argon2.verify(
        user?.passwordHash ?? (await getDummyHash()),
        password,
      );
      if (!user || !validPassword) return null;

      const tokens = createRefreshToken();
      await db.insert(refreshTokens).values({
        id: tokens.id,
        userId: user.id,
        tokenHash: tokens.tokenHash,
        familyId: tokens.familyId,
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      });

      return finishSession({ id: user.id, email: user.email }, tokens.token);
    },

    async refresh(token) {
      if (!token) return null;
      const tokenHash = hashRefreshToken(token);
      const nextToken = createRefreshToken();
      const rotated = await db.transaction(async (transaction) => {
        const [current] = await transaction
          .select()
          .from(refreshTokens)
          .where(eq(refreshTokens.tokenHash, tokenHash))
          .for("update")
          .limit(1);

        if (!current) return null;

        const now = new Date();
        if (
          current.revokedAt ||
          current.replacedByTokenId ||
          current.expiresAt <= now
        ) {
          await transaction
            .update(refreshTokens)
            .set({ revokedAt: now })
            .where(eq(refreshTokens.familyId, current.familyId));
          return null;
        }

        const [user] = await transaction
          .select({ id: users.id, email: users.email })
          .from(users)
          .where(eq(users.id, current.userId))
          .limit(1);
        if (!user) return null;

        await transaction.insert(refreshTokens).values({
          id: nextToken.id,
          userId: current.userId,
          tokenHash: nextToken.tokenHash,
          familyId: current.familyId,
          expiresAt: new Date(now.getTime() + REFRESH_TOKEN_TTL_MS),
        });
        await transaction
          .update(refreshTokens)
          .set({ revokedAt: now, replacedByTokenId: nextToken.id })
          .where(eq(refreshTokens.id, current.id));

        return { user, refreshToken: nextToken.token };
      });

      return rotated ? finishSession(rotated.user, rotated.refreshToken) : null;
    },

    async logout(token) {
      if (!token) return;
      const tokenHash = hashRefreshToken(token);
      await db.transaction(async (transaction) => {
        const [storedToken] = await transaction
          .select({ familyId: refreshTokens.familyId })
          .from(refreshTokens)
          .where(eq(refreshTokens.tokenHash, tokenHash))
          .for("update")
          .limit(1);
        if (!storedToken) return;

        await transaction
          .update(refreshTokens)
          .set({ revokedAt: new Date() })
          .where(eq(refreshTokens.familyId, storedToken.familyId));
      });
    },

    async deleteAccount(userId) {
      await db.delete(users).where(eq(users.id, userId));
    },

    async getUser(userId) {
      const [user] = await db
        .select({ id: users.id, email: users.email })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      return user ?? null;
    },
  };
}
