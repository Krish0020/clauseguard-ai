import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCategoryExposure,
  buildNegotiationEmail,
  calculateRiskScore,
  calculateSimulatedRisk,
  countWords,
  filterClauses,
  formatAuditMarkdown,
  segmentDocumentWithHighlights,
  validateDocumentInput,
} from './riskEngine';
import type { AuditReport, ClauseFinding } from '../types/audit';

const SAMPLE_CLAUSES: ClauseFinding[] = [
  {
    id: 'c1',
    sectionRef: 'Clause 4.2',
    title: 'Two-Year Employment Training Bond',
    category: 'Financial Penalty',
    severity: 'critical',
    verbatimQuote: 'Employee shall pay INR 2,50,000 if resigning before 24 months.',
    plainExplanation: 'Locks you in for 2 years with a steep cash penalty.',
    financialOrLegalImpact: 'Immediate ₹2.5L exit liability.',
    suggestedCounterClause: 'Training cost recovery capped at actual documented third-party certification fees, pro-rated over 12 months.',
  },
  {
    id: 'c2',
    sectionRef: 'Clause 7.1',
    title: 'Asymmetric Notice Period',
    category: 'Termination',
    severity: 'warning',
    verbatimQuote: 'Employee must serve 90 days notice; Company may terminate with 15 days notice.',
    plainExplanation: 'Company can let you go in 15 days while holding you for 90 days.',
    financialOrLegalImpact: 'Harder to switch jobs while carrying layoff exposure.',
    suggestedCounterClause: 'Both parties agree to a mutual 30-day written notice period after probation.',
  },
  {
    id: 'c3',
    sectionRef: 'Clause 2.1',
    title: 'Health Insurance & Paid Leave',
    category: 'Benefits',
    severity: 'favorable',
    verbatimQuote: 'Company provides INR 5,00,000 medical cover and 24 paid leaves per year.',
    plainExplanation: 'Standard employee health and leave protection.',
    financialOrLegalImpact: 'Reduces out-of-pocket medical expense.',
    suggestedCounterClause: 'No changes needed — standard favorable provision.',
  },
];

const SAMPLE_AUDIT: AuditReport = {
  id: 'audit-test-1',
  documentTitle: 'Software Engineer Offer Letter',
  documentType: 'employment_offer',
  userRole: 'candidate_employee',
  counterpartyName: 'TechNova Solutions',
  createdAt: '2026-12-10T10:00:00.000Z',
  sourceKind: 'sample',
  wordCount: 420,
  riskScore: 68,
  verdictLevel: 'high_risk',
  verdictLabel: 'High Risk — Revise Before Signing',
  executiveSummary: 'This offer includes a steep 2-year bond and asymmetric notice.',
  topTakeaways: ['Negotiate the ₹2.5L bond down.', 'Request mutual 30-day notice.'],
  keyObligations: [{ label: 'Lock-in Bond', value: '24 Months', note: '₹2,50,000 exit penalty' }],
  clauses: SAMPLE_CLAUSES,
  missingProtections: [
    {
      title: 'Overtime / On-Call Compensation Policy',
      reason: 'Weekend support expectations are not bounded.',
      recommendedText: 'Compensatory off or overtime pay applies to approved weekend work.',
    },
  ],
};

test('calculateRiskScore weights critical and warning clauses accurately', () => {
  const highRisk = calculateRiskScore(
    [SAMPLE_CLAUSES[0], { ...SAMPLE_CLAUSES[0], id: 'c1b' }, SAMPLE_CLAUSES[1]],
    2
  );
  assert.equal(highRisk.verdictLevel, 'high_risk');
  assert.ok(highRisk.score >= 70);
  assert.equal(highRisk.counts.critical, 2);
  assert.equal(highRisk.counts.warning, 1);

  const safeResult = calculateRiskScore([SAMPLE_CLAUSES[2]], 0);
  assert.equal(safeResult.verdictLevel, 'safe');
  assert.ok(safeResult.score < 35);
});

test('filterClauses filters by severity and keyword query', () => {
  const onlyCritical = filterClauses(SAMPLE_CLAUSES, 'critical', '');
  assert.equal(onlyCritical.length, 1);
  assert.equal(onlyCritical[0].id, 'c1');

  const noticeMatches = filterClauses(SAMPLE_CLAUSES, 'all', '90 days');
  assert.equal(noticeMatches.length, 1);
  assert.equal(noticeMatches[0].id, 'c2');

  const emptyMatches = filterClauses(SAMPLE_CLAUSES, 'favorable', 'bond');
  assert.equal(emptyMatches.length, 0);
});

test('validateDocumentInput rejects empty text, short text, and invalid files', () => {
  assert.equal(validateDocumentInput({ text: '' }).valid, false);
  assert.equal(validateDocumentInput({ text: 'Too short clause' }).valid, false);
  assert.equal(
    validateDocumentInput({
      text: 'This agreement is made between Company and Candidate regarding employment terms, notice periods, and compensation.',
    }).valid,
    true
  );

  assert.equal(
    validateDocumentInput({
      file: { fileName: 'malware.exe', mimeType: 'application/x-msdownload', sizeBytes: 1024 },
    }).valid,
    false
  );
  assert.equal(
    validateDocumentInput({
      file: { fileName: 'huge.pdf', mimeType: 'application/pdf', sizeBytes: 15 * 1024 * 1024 },
    }).valid,
    false
  );
  assert.equal(
    validateDocumentInput({
      file: { fileName: 'offer.pdf', mimeType: 'application/pdf', sizeBytes: 51200 },
    }).valid,
    true
  );
});

test('buildNegotiationEmail includes selected clauses and adapts to tone', () => {
  const collaborative = buildNegotiationEmail(SAMPLE_AUDIT, ['c1', 'c2'], 'collaborative');
  assert.match(collaborative.subject, /Proposed Adjustments/);
  assert.match(collaborative.body, /Two-Year Employment Training Bond/);
  assert.match(collaborative.body, /Asymmetric Notice Period/);

  const firm = buildNegotiationEmail(SAMPLE_AUDIT, ['c1'], 'firm');
  assert.match(firm.subject, /Requested Revisions/);
  assert.match(firm.body, /disproportionate risk/);

  const empty = buildNegotiationEmail(SAMPLE_AUDIT, [], 'concise');
  assert.match(empty.body, /Select one or more clauses/);
});

test('formatAuditMarkdown and countWords produce structured outputs', () => {
  assert.equal(countWords('one   two\nthree'), 3);
  assert.equal(countWords('   '), 0);

  const markdown = formatAuditMarkdown(SAMPLE_AUDIT);
  assert.match(markdown, /# ClauseGuard AI Audit Report: Software Engineer Offer Letter/);
  assert.match(markdown, /\[CRITICAL\] Two-Year Employment Training Bond/);
  assert.match(markdown, /## Missing Protections/);
});

test('calculateSimulatedRisk lowers risk score as risky clauses are resolved', () => {
  const noneResolved = calculateSimulatedRisk(SAMPLE_CLAUSES, [], 1);
  const allRiskyResolved = calculateSimulatedRisk(SAMPLE_CLAUSES, ['c1', 'c2'], 1);

  assert.equal(noneResolved.pointsReduced, 0);
  assert.equal(allRiskyResolved.resolvedCount, 2);
  assert.ok(allRiskyResolved.simulated.score < noneResolved.baseline.score);
  assert.equal(allRiskyResolved.simulated.verdictLevel, 'safe');
});

test('buildCategoryExposure orders categories by severity weight', () => {
  const exposure = buildCategoryExposure(SAMPLE_CLAUSES);
  assert.equal(exposure.length, 3);
  assert.equal(exposure[0].category, 'Financial Penalty');
  assert.equal(exposure[0].percent, 100);
});

test('segmentDocumentWithHighlights extracts highlighted verbatim clause spans', () => {
  const doc =
    'Header text. Employee shall pay INR 2,50,000 if resigning before 24 months. Footer text.';
  const segments = segmentDocumentWithHighlights(doc, SAMPLE_CLAUSES);
  assert.equal(segments.length, 3);
  assert.equal(segments[1].clauseId, 'c1');
  assert.equal(segments[1].severity, 'critical');
});
