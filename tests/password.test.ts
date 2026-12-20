import assert from "node:assert/strict";
import test from "node:test";
import { hashPassword, validatePasswordPolicy, verifyPassword } from "../src/server/password";

test("password policy requires a long password without control characters", () => {
  assert.equal(validatePasswordPolicy("short"), false);
  assert.equal(validatePasswordPolicy(""), false);
  assert.equal(validatePasswordPolicy("a".repeat(257)), false);
  assert.equal(validatePasswordPolicy("ValidPassword123!"), true);
  assert.equal(validatePasswordPolicy("Invalid\nPassword123!"), false);
});

test("scrypt password hashes verify without storing the original password", async () => {
  const password = "A-long-random-password-2026!";
  const encoded = await hashPassword(password);

  assert.notEqual(encoded, password);
  assert.match(encoded, /^scrypt\$16384\$8\$1\$/);
  assert.equal(await verifyPassword(password, encoded), true);
  assert.equal(await verifyPassword("a-different-password-2026!", encoded), false);
});

test("password verification rejects malformed or unsupported hashes", async () => {
  assert.equal(await verifyPassword("ValidPassword123!", "plaintext"), false);
  assert.equal(await verifyPassword("ValidPassword123!", "bcrypt$12$bad"), false);
  assert.equal(await verifyPassword("short", "scrypt$16384$8$1$bad$bad"), false);
});
