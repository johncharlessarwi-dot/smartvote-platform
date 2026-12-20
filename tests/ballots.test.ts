import assert from "node:assert/strict";
import test from "node:test";
import { decryptBallot, encryptBallot } from "../src/server/ballots";

test("ballots are AES-GCM encrypted and integrity checked with a separate HMAC key", () => {
  const previousEncryption = process.env.BALLOT_ENCRYPTION_KEY;
  const previousIntegrity = process.env.BALLOT_INTEGRITY_KEY;
  process.env.BALLOT_ENCRYPTION_KEY = Buffer.alloc(32, 3).toString("hex");
  process.env.BALLOT_INTEGRITY_KEY = Buffer.alloc(32, 4).toString("hex");
  try {
    const ballot = {
      version: 1,
      selections: [
        { positionId: "president", candidateId: "candidate-1" },
        { positionId: "treasurer", candidateId: "candidate-2" },
      ],
    };
    const encrypted = encryptBallot(ballot, "election-1");
    assert.ok(encrypted);
    assert.notEqual(encrypted.encryptedPayload.includes("candidate-1"), true);
    assert.deepEqual(decryptBallot("election-1", encrypted.encryptedPayload, encrypted.integrityDigest), ballot);
    assert.equal(decryptBallot("election-2", encrypted.encryptedPayload, encrypted.integrityDigest), null);
    assert.equal(decryptBallot("election-1", encrypted.encryptedPayload, "0".repeat(64)), null);

    const [version, iv, tag, ciphertext] = encrypted.encryptedPayload.split(".");
    assert.equal(version, "v1");
    assert.ok(iv && tag && ciphertext);
    const changed = ciphertext.slice(0, -1) + (ciphertext.endsWith("A") ? "B" : "A");
    assert.equal(decryptBallot("election-1", [version, iv, tag, changed].join("."), encrypted.integrityDigest), null);
  } finally {
    if (previousEncryption === undefined) delete process.env.BALLOT_ENCRYPTION_KEY;
    else process.env.BALLOT_ENCRYPTION_KEY = previousEncryption;
    if (previousIntegrity === undefined) delete process.env.BALLOT_INTEGRITY_KEY;
    else process.env.BALLOT_INTEGRITY_KEY = previousIntegrity;
  }
});

test("ballot encryption fails closed when keys are missing or reused", () => {
  const previousEncryption = process.env.BALLOT_ENCRYPTION_KEY;
  const previousIntegrity = process.env.BALLOT_INTEGRITY_KEY;
  try {
    delete process.env.BALLOT_ENCRYPTION_KEY;
    delete process.env.BALLOT_INTEGRITY_KEY;
    assert.equal(encryptBallot({ selections: [] }, "election-1"), null);

    process.env.BALLOT_ENCRYPTION_KEY = "a".repeat(64);
    process.env.BALLOT_INTEGRITY_KEY = "a".repeat(64);
    assert.equal(encryptBallot({ selections: [] }, "election-1"), null);
  } finally {
    if (previousEncryption === undefined) delete process.env.BALLOT_ENCRYPTION_KEY;
    else process.env.BALLOT_ENCRYPTION_KEY = previousEncryption;
    if (previousIntegrity === undefined) delete process.env.BALLOT_INTEGRITY_KEY;
    else process.env.BALLOT_INTEGRITY_KEY = previousIntegrity;
  }
});
