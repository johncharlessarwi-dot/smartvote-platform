import test from "node:test";
import assert from "node:assert/strict";
import { PLAN_LIMITS, PLAN_LIMIT_LABELS } from "../src/config/plans";
import { wouldExceedPlanLimit } from "../src/server/plan-limits";
test("FREE plan limits match launch policy",()=>{assert.deepEqual(PLAN_LIMITS.FREE,{electionsPerCalendarMonth:2,activeElections:1,votersPerElection:200,positionsPerElection:5,candidatesPerElection:20,adminAccountsPerOrganization:3});assert.equal(Object.keys(PLAN_LIMIT_LABELS).length,6);});
test("STARTER, GROWTH and ENTERPRISE remain separate future plan placeholders",()=>{for(const plan of ["STARTER","GROWTH","ENTERPRISE"] as const)assert.ok(Object.values(PLAN_LIMITS[plan]).every(v=>v===null));});

test("each FREE limit permits usage up to the cap and blocks the next unit", () => {
 const limits = PLAN_LIMITS.FREE;
 for (const [name, maximum] of Object.entries(limits) as [keyof typeof limits, number][]) {
  assert.equal(wouldExceedPlanLimit(name, maximum - 1), false, `${name} should allow its final available unit`);
  assert.equal(wouldExceedPlanLimit(name, maximum), true, `${name} should block one unit over the cap`);
 }
});
