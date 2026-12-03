import test from 'node:test';
import assert from 'node:assert/strict';
import {isElectionOpen} from '../src/utils/electionWindow.ts';
test('electionWindow integrity check',()=>{ assert.equal(isElectionOpen('2026-11-01','2026-11-05','2026-11-04'),true); });

test('rejects non-string election time',()=>{assert.equal(isElectionOpen(0 as unknown as string,'2026-11-05','2026-11-04'),false);});

test('rejects ambiguous date format',()=>{assert.equal(isElectionOpen('11/01/2026','2026-11-05','2026-11-04'),false);});

test('rejects impossible calendar dates instead of accepting Date.parse normalization',()=>{
 assert.equal(isElectionOpen('2026-02-30','2026-03-05','2026-03-01'),false);
 assert.equal(isElectionOpen('2026-02-01','2026-02-30','2026-02-10'),false);
 assert.equal(isElectionOpen('2026-02-01','2026-03-05','2026-02-30'),false);
});
test('accepts valid UTC timestamps with fractional seconds',()=>{
 assert.equal(isElectionOpen('2026-11-01T10:00:00.1Z','2026-11-01T11:00:00.123Z','2026-11-01T10:30:00.500Z'),true);
});
test('rejects timestamps with offsets or invalid clock components',()=>{
 assert.equal(isElectionOpen('2026-11-01T10:00:00+03:00','2026-11-01T11:00:00Z','2026-11-01T10:30:00Z'),false);
 assert.equal(isElectionOpen('2026-11-01T25:00:00Z','2026-11-01T26:00:00Z','2026-11-01T25:30:00Z'),false);
});
