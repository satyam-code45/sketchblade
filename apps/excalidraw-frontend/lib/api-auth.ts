import { createHash } from "node:crypto";
import jwt from "jsonwebtoken";

if (process.env.NODE_ENV === "production" && !process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET must be set in production");
}
export const JWT_SECRET = process.env.JWT_SECRET ?? "secret123";

// A login token carries a fingerprint of the password hash it was issued
// against, so changing or resetting the password signs out every other
// session. Costs one indexed lookup per request.
export async function getUserId(req: Request): Promise<string | null> {
  const token = req.headers.get("authorization") ?? "";
  let d: jwt.JwtPayload;
  try {
    d = jwt.verify(token, JWT_SECRET) as jwt.JwtPayload;
  } catch {
    return null;
  }
  // Reset links and room passes are signed with the same secret; neither is a login.
  if (d.purpose || typeof d.userId !== "string" || typeof d.pw !== "string") return null;
  // Loaded here, not at the top, so the token helpers import without a database (tests).
  const { prismaClient } = await import("@/lib/prisma");
  const user = await prismaClient.user.findUnique({ where: { id: d.userId }, select: { password: true } });
  return user && passwordFingerprint(user.password) === d.pw ? d.userId : null;
}

export function signToken(userId: string, passwordHash: string): string {
  return jwt.sign({ userId, pw: passwordFingerprint(passwordHash) }, JWT_SECRET, { expiresIn: "30d" });
}

// Body of a JSON request, or null when it is missing or malformed, so a bad
// body is a 400 rather than an unhandled 500.
export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  const body = await req.json().catch(() => null);
  return body && typeof body === "object" && !Array.isArray(body) ? body : null;
}

// A reset token carries a fingerprint of the password hash it was issued
// against. Setting a new password changes the hash, so the token dies with its
// first use, and any older emailed link dies with it. No table needed.
function passwordFingerprint(passwordHash: string): string {
  return createHash("sha256").update(passwordHash).digest("base64url").slice(0, 16);
}

export function signResetToken(email: string, passwordHash: string): string {
  return jwt.sign({ email, purpose: "reset", pw: passwordFingerprint(passwordHash) }, JWT_SECRET, {
    expiresIn: "1h",
  });
}

// Returns the email the token was issued for, and the check the caller runs
// against the user's current hash.
export function readResetToken(token: string): { email: string; fresh: (hash: string) => boolean } | null {
  try {
    const d = jwt.verify(token, JWT_SECRET) as jwt.JwtPayload;
    if (d.purpose !== "reset" || typeof d.email !== "string" || typeof d.pw !== "string") return null;
    return { email: d.email, fresh: (hash) => passwordFingerprint(hash) === d.pw };
  } catch {
    return null;
  }
}
