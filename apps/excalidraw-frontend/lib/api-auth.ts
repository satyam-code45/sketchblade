import { createHash } from "node:crypto";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET ?? "secret123";

export function getUserId(req: Request): string | null {
  const token = req.headers.get("authorization") ?? "";
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as jwt.JwtPayload;
    return decoded.userId ?? null;
  } catch {
    return null;
  }
}

export function signToken(userId: string): string {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: "30d" });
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
