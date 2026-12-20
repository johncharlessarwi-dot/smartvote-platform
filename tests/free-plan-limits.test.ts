import test from "node:test";
import assert from "node:assert/strict";
import { PLAN_LIMITS, PLAN_LIMIT_LABELS } from "../src/config/plans";
test("FREE limits match the launch policy", () => {
 assert.deepEqual(PLAN_LIMITS.FREE, { electionsPerCalendarMonth: 2, activeElections: 1, votersPerElection: 200, positionsPerElection: 5, candidatesPerElection: 20, adminAccountsPerOrganization: 3 });
 assert.equal(Object.keys(PLAN_LIMIT_LABELS).length, 6);
});
test("future paid plan schema values are preserved as independent placeholders", () => {
 for (const plan of ["STARTER", "GROWTH", "ENTERPRISE"] as const) assert.ok(Object.values(PLAN_LIMITS[plan]).every(v => v === null));
});
