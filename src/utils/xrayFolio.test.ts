import test from 'node:test';
import assert from 'node:assert/strict';
import { buildXRayFolioSummary } from './xrayFolio';
import type { ClauseFinding } from '../types/audit';

const sampleClauses: ClauseFinding[] = [
  {
    id: 'c-fav',
    title: 'Annual Leave',
    category: 'Benefits',
    severity: 'favorable',
    sectionRef: 'Clause 6',
    verbatimQuote: 'Employee receives 24 days of paid annual leave.',
    plainExplanation: 'Standard paid leave.',
    financialOrLegalImpact: 'Positive baseline.',
    suggestedCounterClause: 'No change needed.',
  },
  {
    id: 'c-warn',
    title: '90-Day Notice Period',
    category: 'Notice',
    severity: 'warning',
    sectionRef: 'Clause 3',
    verbatimQuote: 'Employee must serve 90 days written notice with no buyout.',
    plainExplanation: 'Long exit notice.',
    financialOrLegalImpact: 'Harder job switch.',
    suggestedCounterClause: 'Mutual 60-day notice with buyout option.',
  },
  {
    id: 'c-crit',
    title: 'INR 2.5L Service Bond',
    category: 'Financial Penalty',
    severity: 'critical',
    sectionRef: 'Clause 2',
    verbatimQuote: 'Employee shall pay INR 2,50,000 if leaving within 24 months.',
    plainExplanation: 'Heavy financial lock-in.',
    financialOrLegalImpact: 'Six months take-home risk.',
    suggestedCounterClause: 'Remove blanket bond; cap only external training costs.',
  },
];

test('buildXRayFolioSummary orders critical before warning and favorable and tracks protection %', () => {
  const initial = buildXRayFolioSummary(sampleClauses, [], 'high_risk');
  assert.equal(initial.rows[0].id, 'c-crit');
  assert.equal(initial.rows[1].id, 'c-warn');
  assert.equal(initial.rows[2].id, 'c-fav');
  assert.equal(initial.totalRisky, 2);
  assert.equal(initial.resolvedRisky, 0);
  assert.equal(initial.protectionPercent, 0);
  assert.equal(initial.isSealedSafe, false);

  const partial = buildXRayFolioSummary(sampleClauses, ['c-crit'], 'negotiate');
  assert.equal(partial.resolvedRisky, 1);
  assert.equal(partial.protectionPercent, 50);
  assert.equal(partial.isSealedSafe, false);

  const fullyFixed = buildXRayFolioSummary(sampleClauses, ['c-crit', 'c-warn'], 'safe');
  assert.equal(fullyFixed.resolvedRisky, 2);
  assert.equal(fullyFixed.protectionPercent, 100);
  assert.equal(fullyFixed.isSealedSafe, true);
});
