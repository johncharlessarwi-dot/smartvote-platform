export const PLAN_LIMITS = {
  FREE: { electionsPerCalendarMonth: 2, activeElections: 1, votersPerElection: 200, positionsPerElection: 5, candidatesPerElection: 20, adminAccountsPerOrganization: 3 },
  STARTER: { electionsPerCalendarMonth: null, activeElections: null, votersPerElection: null, positionsPerElection: null, candidatesPerElection: null, adminAccountsPerOrganization: null },
  GROWTH: { electionsPerCalendarMonth: null, activeElections: null, votersPerElection: null, positionsPerElection: null, candidatesPerElection: null, adminAccountsPerOrganization: null },
  ENTERPRISE: { electionsPerCalendarMonth: null, activeElections: null, votersPerElection: null, positionsPerElection: null, candidatesPerElection: null, adminAccountsPerOrganization: null },
} as const;
export type PlanLimitName = keyof typeof PLAN_LIMITS.FREE;
export const PLAN_LIMIT_LABELS: Record<PlanLimitName, string> = {
  electionsPerCalendarMonth: "Elections created this calendar month",
  activeElections: "Active elections",
  votersPerElection: "Voters per election",
  positionsPerElection: "Positions per election",
  candidatesPerElection: "Candidates per election",
  adminAccountsPerOrganization: "Admin/manager accounts",
};
