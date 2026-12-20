import assert from "node:assert/strict";
import test from "node:test";
import {
  decryptMfaSecret,
  encryptMfaSecret,
  generateRecoveryCodes,
  generateTotpCode,
  hashRecoveryCode,
  verifyTotpCode,
} from "../src/server/mfa";

test("TOTP matches the RFC 6238 SHA-1 six-digit test vector", () => {
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  assert.equal(generateTotpCode(secret, 59_000), "287082");
  assert.equal(verifyTotpCode(secret, "287082", 59_000), true);
  assert.equal(verifyTotpCode(secret, "000000", 59_000), false);
  assert.equal(verifyTotpCode("invalid-secret", "287082", 59_000), false);
});

test("MFA secrets are encrypted with authenticated AES-256-GCM", () => {
  const previous = process.env.MFA_ENCRYPTION_KEY;
  process.env.MFA_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("hex");
  try {
    const secret = "JBSWY3DPEHPK3PXP";
    const encrypted = encryptMfaSecret(secret);
    assert.notEqual(encrypted, secret);
    assert.equal(decryptMfaSecret(encrypted), secret);
    const parts = encrypted.split(".");
    parts[2] = Buffer.alloc(16, 0).toString("base64url");
    assert.equal(decryptMfaSecret(parts.join(".")), null);
  } finally {
    if (previous === undefined) delete process.env.MFA_ENCRYPTION_KEY;
    else process.env.MFA_ENCRYPTION_KEY = previous;
  }
});

test("recovery codes are unique and hashed independent of display separators", () => {
  const codes = generateRecoveryCodes();
  assert.equal(codes.length, 10);
  assert.equal(new Set(codes).size, 10);
  assert.ok(codes.every((code) => /^[A-F0-9]{4}(?:-[A-F0-9]{4}){3}$/.test(code)));
  assert.equal(hashRecoveryCode(codes[0]), hashRecoveryCode(codes[0].replaceAll("-", "")));
});
