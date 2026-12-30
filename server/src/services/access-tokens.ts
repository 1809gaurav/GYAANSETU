import { SignJWT, jwtVerify } from "jose";

const ACCESS_TOKEN_TTL = "10m";
const TOKEN_ISSUER = "gyansetu";
const TOKEN_AUDIENCE = "gyansetu-app";

export function getJwtSecret(value: string | undefined): Uint8Array {
  if (!value || Buffer.byteLength(value, "utf8") < 32) {
    throw new Error("JWT_SECRET must contain at least 32 bytes");
  }
  return new TextEncoder().encode(value);
}

export async function createAccessToken(
  userId: string,
  secret: Uint8Array,
): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer(TOKEN_ISSUER)
    .setAudience(TOKEN_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(ACCESS_TOKEN_TTL)
    .sign(secret);
}

export async function verifyAccessToken(
  token: string,
  secret: Uint8Array,
): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ["HS256"],
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
    });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}
