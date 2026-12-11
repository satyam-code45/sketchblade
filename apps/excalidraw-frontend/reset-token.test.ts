import { test } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { getUserId, readResetToken, signResetToken, signToken, JWT_SECRET } from "./lib/api-auth.ts";

// A reset token is bound to the password hash it was issued against, so it
// stops working the moment the password changes: single use, no table.
test("reset token works for its own password hash only", () => {
  const token = signResetToken("a@b.co", "$2b$10$hashBefore");
  const claim = readResetToken(token);
  assert.ok(claim);
  assert.equal(claim.email, "a@b.co");
  assert.equal(claim.fresh("$2b$10$hashBefore"), true);
  assert.equal(claim.fresh("$2b$10$hashAfter"), false);
});

test("a sign-in token or garbage is not a reset token", () => {
  assert.equal(readResetToken(signToken("user-1", "$2b$10$hash")), null);
  assert.equal(readResetToken("not-a-jwt"), null);
});

const withAuth = (token: string) => new Request("http://x", { headers: { authorization: token } });

// These are refused before any database lookup, which is what lets them run here.
test("a reset link or a room pass is never a login", async () => {
  assert.equal(await getUserId(withAuth(signResetToken("a@b.co", "$2b$10$hash"))), null);
  const roomPass = jwt.sign({ purpose: "room", roomId: 1, userId: "user-1" }, JWT_SECRET);
  assert.equal(await getUserId(withAuth(roomPass)), null);
});

test("a login token without a password fingerprint is refused", async () => {
  assert.equal(await getUserId(withAuth(jwt.sign({ userId: "user-1" }, JWT_SECRET))), null);
  assert.equal(await getUserId(withAuth("not-a-jwt")), null);
});
