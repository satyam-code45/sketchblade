import { test } from "node:test";
import assert from "node:assert/strict";
import { readResetToken, signResetToken, signToken } from "./lib/api-auth.ts";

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
  assert.equal(readResetToken(signToken("user-1")), null);
  assert.equal(readResetToken("not-a-jwt"), null);
});
