import assert from "node:assert/strict";
import test from "node:test";
import { inspectRuntimeConfiguration } from "../src/config/runtime-readiness";

const validEnvironment = {
  DATABASE_URL: "postgresql://smartvote:secret@db.example.test:5432/smartvote?schema=public",
  APP_URL: "https://smartvote.example.test",
  APP_ORIGIN: "https://smartvote.example.test",
  RESEND_API_KEY: "re_test_key",
  EMAIL_FROM: "SmartVote <no-reply@smartvote.example.test>",
  MFA_ENCRYPTION_KEY: "a".repeat(64),
  BALLOT_ENCRYPTION_KEY: "b".repeat(64),
  BALLOT_INTEGRITY_KEY: "c".repeat(64),
  REQUIRE_ADMIN_MFA: "true",
};

test("production configuration passes when all required settings are valid", () => {
  const result = inspectRuntimeConfiguration(validEnvironment);
  assert.deepEqual(result.missing, []);
  assert.equal(result.checks.databaseUrl, true);
  assert.equal(result.checks.applicationOriginsMatch, true);
  assert.equal(result.checks.ballotKeysAreDistinct, true);
});

test("missing production settings are reported by name without exposing values", () => {
  const result = inspectRuntimeConfiguration({});
  assert.ok(result.missing.includes("databaseUrl"));
  assert.ok(result.missing.includes("transactionalEmailConfigured"));
  assert.ok(result.missing.includes("adminMfaRequired"));
  assert.equal(JSON.stringify(result).includes("secret"), false);
});

test("HTTP origins and mismatched application origins fail the production gate", () => {
  const result = inspectRuntimeConfiguration({
    ...validEnvironment,
    APP_URL: "http://smartvote.example.test",
    APP_ORIGIN: "https://other.example.test",
  });
  assert.equal(result.checks.appUrlHttps, false);
  assert.equal(result.checks.applicationOriginsMatch, false);
  assert.ok(result.missing.includes("transactionalEmailConfigured"));
});

test("invalid or reused cryptographic keys fail the production gate", () => {
  const result = inspectRuntimeConfiguration({
    ...validEnvironment,
    BALLOT_INTEGRITY_KEY: "b".repeat(64),
    MFA_ENCRYPTION_KEY: "not-a-hex-key",
  });
  assert.equal(result.checks.mfaEncryptionKey, false);
  assert.equal(result.checks.ballotKeysAreDistinct, false);
  assert.equal(result.checks.ballotIntegrityKey, true);
});

test("non-PostgreSQL database URLs and disabled admin MFA fail the production gate", () => {
  const result = inspectRuntimeConfiguration({
    ...validEnvironment,
    DATABASE_URL: "mysql://user:pass@db.example.test/smartvote",
    REQUIRE_ADMIN_MFA: "false",
  });
  assert.equal(result.checks.databaseUrl, false);
  assert.equal(result.checks.adminMfaRequired, false);
});
