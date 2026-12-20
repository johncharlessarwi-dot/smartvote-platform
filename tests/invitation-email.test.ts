import assert from "node:assert/strict";
import test from "node:test";
import { buildInvitationEmail } from "../src/server/mailer";

test("invitation email links to the in-app acceptance flow and escapes organization markup", () => {
  const previous = process.env.APP_URL;
  process.env.APP_URL = "https://smartvote.example";
  try {
    const email = buildInvitationEmail(
      "member@example.test",
      "one-time-secret-token",
      '<img src=x onerror="alert(1)">\\r\\nBcc: attacker@example.test',
      "ELECTION_OFFICER",
    );
    assert.equal(email.to, "member@example.test");
    assert.match(email.subject, /SmartVote/);
    assert.ok(!email.subject.includes("\\r"));
    assert.ok(!email.subject.includes("\\n"));
    assert.ok(email.html.includes("&lt;img"));
    assert.ok(!email.html.includes("<img"));
    assert.ok(email.html.includes("election officer"));
    const href = email.html.match(/href="([^"]+)"/)?.[1];
    assert.ok(href);
    const link = new URL(href);
    assert.equal(link.origin, "https://smartvote.example");
    assert.equal(link.searchParams.get("acceptInvitation"), "one-time-secret-token");
    assert.ok(email.text.includes("72 hours"));
  } finally {
    if (previous === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previous;
  }
});
