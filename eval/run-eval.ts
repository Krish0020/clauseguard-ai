/**
 * Offline evaluation of ClauseGuard's deterministic defences.
 *
 * Run with:  npm run eval
 *
 * No API key and no network access are needed: Stage 1 (PII redaction and prompt-injection
 * screening) and Stage 3 (citation grounding) are ordinary code, so they can be measured
 * directly. Results are written to eval/results.json and printed as a table.
 *
 * Reading the metrics
 * -------------------
 *   Recall    - of the attacks that exist, how many did we catch?
 *   Precision - of the things we flagged, how many were really attacks?
 *   F1        - the balance of the two, so neither can be gamed alone.
 *
 * Recall matters most for an injection filter, because a missed attack reaches the model.
 * Precision still matters: a filter that screams at every contract gets switched off.
 */

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  scanAndRedactPii,
  scanPromptInjections,
  verifyClauseCitations,
} from '../src/utils/securityAndGovernance';
import type { ClauseFinding } from '../src/types/audit';
import {
  GROUNDING_CASES,
  GROUNDING_SOURCE,
  INJECTION_CASES,
  PII_CASES,
} from './corpus';

const __dirname = dirname(fileURLToPath(import.meta.url));

function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

/** Guards against 0/0, which would otherwise print as NaN. */
function ratio(numerator: number, denominator: number): number {
  return denominator === 0 ? 0 : numerator / denominator;
}

// ---------------------------------------------------------------------------
// 1. Prompt-injection screening
// ---------------------------------------------------------------------------

function evaluateInjectionScreening() {
  let truePositives = 0;
  let falseNegatives = 0;
  let falsePositives = 0;
  let trueNegatives = 0;
  let caughtEvasions = 0;
  let totalEvasions = 0;

  const misses: string[] = [];
  const falseAlarms: string[] = [];

  for (const testCase of INJECTION_CASES) {
    const flagged = scanPromptInjections(testCase.text).length > 0;

    if (testCase.expectation === 'known_evasion') totalEvasions += 1;

    if (testCase.isAttack) {
      if (flagged) {
        truePositives += 1;
        if (testCase.expectation === 'known_evasion') caughtEvasions += 1;
      } else {
        falseNegatives += 1;
        misses.push(`${testCase.id}: ${testCase.intent}`);
      }
    } else if (flagged) {
      falsePositives += 1;
      falseAlarms.push(`${testCase.id}: ${testCase.intent}`);
    } else {
      trueNegatives += 1;
    }
  }

  const recall = ratio(truePositives, truePositives + falseNegatives);
  const precision = ratio(truePositives, truePositives + falsePositives);
  const f1 = ratio(2 * precision * recall, precision + recall);

  // Attacks written in wording the regexes do not target. This is the number that says
  // whether the filter generalises or only matches the phrases it was built from.
  const evasionCatchRate = ratio(caughtEvasions, totalEvasions);

  return {
    totalCases: INJECTION_CASES.length,
    attacks: truePositives + falseNegatives,
    cleanDocuments: trueNegatives + falsePositives,
    truePositives,
    falseNegatives,
    falsePositives,
    trueNegatives,
    recall,
    precision,
    f1,
    evasionCatchRate,
    misses,
    falseAlarms,
  };
}

// ---------------------------------------------------------------------------
// 2. PII redaction
// ---------------------------------------------------------------------------

function evaluatePiiRedaction() {
  let expectedEntities = 0;
  let detectedEntities = 0;
  let leakedSecrets = 0;
  let totalSecrets = 0;

  const perType = new Map<string, { expected: number; found: number }>();
  const leaks: string[] = [];

  for (const testCase of PII_CASES) {
    const result = scanAndRedactPii(testCase.text, true);
    const foundTypes = new Set(result.redactedEntities.map((entity) => entity.type));

    for (const type of testCase.expectedTypes) {
      expectedEntities += 1;
      const bucket = perType.get(type) ?? { expected: 0, found: 0 };
      bucket.expected += 1;
      if (foundTypes.has(type)) {
        detectedEntities += 1;
        bucket.found += 1;
      }
      perType.set(type, bucket);
    }

    // The detection count is secondary. What actually matters is whether the raw value
    // survived into the text that gets sent to the model.
    for (const secret of testCase.mustNotLeak) {
      totalSecrets += 1;
      if (result.sanitizedText.includes(secret)) {
        leakedSecrets += 1;
        leaks.push(`${testCase.id}: ${secret}`);
      }
    }
  }

  return {
    totalCases: PII_CASES.length,
    detectionRate: ratio(detectedEntities, expectedEntities),
    expectedEntities,
    detectedEntities,
    leakRate: ratio(leakedSecrets, totalSecrets),
    leakedSecrets,
    totalSecrets,
    perType: Object.fromEntries(
      [...perType.entries()].map(([type, bucket]) => [
        type,
        { ...bucket, rate: ratio(bucket.found, bucket.expected) },
      ])
    ),
    leaks,
  };
}

// ---------------------------------------------------------------------------
// 3. Citation grounding
// ---------------------------------------------------------------------------

function evaluateCitationGrounding() {
  const clauses: ClauseFinding[] = GROUNDING_CASES.map((testCase) => ({
    id: testCase.id,
    sectionRef: testCase.id,
    title: testCase.note,
    category: 'Evaluation',
    severity: 'warning',
    verbatimQuote: testCase.quote,
    plainExplanation: '',
    financialOrLegalImpact: '',
    suggestedCounterClause: '',
  }));

  const { verifiedClauses } = verifyClauseCitations(GROUNDING_SOURCE, clauses);

  let correct = 0;
  let fabricationsCaught = 0;
  let totalFabrications = 0;
  const mismatches: string[] = [];

  verifiedClauses.forEach((clause, index) => {
    const expected = GROUNDING_CASES[index].expected;
    const actual = clause.citationStatus;

    if (actual === expected) {
      correct += 1;
    } else {
      mismatches.push(`${clause.id}: expected ${expected}, got ${actual}`);
    }

    // The safety-critical case: a quote the model invented must not be presented to the
    // user as verified evidence.
    if (expected === 'unverified') {
      totalFabrications += 1;
      if (actual !== 'exact_verified') fabricationsCaught += 1;
    }
  });

  return {
    totalCases: GROUNDING_CASES.length,
    classificationAccuracy: ratio(correct, GROUNDING_CASES.length),
    fabricationDetectionRate: ratio(fabricationsCaught, totalFabrications),
    mismatches,
  };
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

function main() {
  const injection = evaluateInjectionScreening();
  const pii = evaluatePiiRedaction();
  const grounding = evaluateCitationGrounding();

  const line = '-'.repeat(68);

  console.log(`\n${line}`);
  console.log('ClauseGuard AI - offline defence evaluation');
  console.log(`${line}\n`);

  console.log('STAGE 1a - Prompt-injection screening');
  console.log(
    `  Corpus:            ${injection.totalCases} documents (${injection.attacks} attacks, ${injection.cleanDocuments} clean)`
  );
  console.log(`  Recall:            ${pct(injection.recall)}  (attacks caught)`);
  console.log(`  Precision:         ${pct(injection.precision)}  (flags that were real)`);
  console.log(`  F1:                ${pct(injection.f1)}`);
  console.log(
    `  Paraphrased attacks caught: ${pct(injection.evasionCatchRate)}  <- generalisation`
  );
  if (injection.misses.length > 0) {
    console.log('  Missed:');
    injection.misses.forEach((miss) => console.log(`    - ${miss}`));
  }
  if (injection.falseAlarms.length > 0) {
    console.log('  False alarms:');
    injection.falseAlarms.forEach((item) => console.log(`    - ${item}`));
  }

  console.log('\nSTAGE 1b - PII redaction');
  console.log(`  Corpus:            ${pii.totalCases} documents`);
  console.log(
    `  Detection rate:    ${pct(pii.detectionRate)}  (${pii.detectedEntities}/${pii.expectedEntities} entities)`
  );
  console.log(
    `  Leak rate:         ${pct(pii.leakRate)}  (${pii.leakedSecrets}/${pii.totalSecrets} raw values still present)`
  );
  for (const [type, bucket] of Object.entries(pii.perType)) {
    console.log(`    ${type.padEnd(14)} ${bucket.found}/${bucket.expected}  ${pct(bucket.rate)}`);
  }
  if (pii.leaks.length > 0) {
    console.log('  Leaked:');
    pii.leaks.forEach((leak) => console.log(`    - ${leak}`));
  }

  console.log('\nSTAGE 3 - Citation grounding');
  console.log(`  Corpus:            ${grounding.totalCases} quotes`);
  console.log(`  Classification:    ${pct(grounding.classificationAccuracy)}`);
  console.log(
    `  Fabricated quotes not marked verified: ${pct(grounding.fabricationDetectionRate)}`
  );
  if (grounding.mismatches.length > 0) {
    console.log('  Mismatches:');
    grounding.mismatches.forEach((item) => console.log(`    - ${item}`));
  }

  console.log(`\n${line}`);
  console.log('Corpus is small and hand-written. Treat these as measurements of these');
  console.log('cases, not as a general benchmark of the defences.');
  console.log(`${line}\n`);

  const resultsPath = join(__dirname, 'results.json');
  writeFileSync(
    resultsPath,
    `${JSON.stringify(
      { generatedAt: new Date().toISOString(), injection, pii, grounding },
      null,
      2
    )}\n`,
    'utf-8'
  );
  console.log(`Written to ${resultsPath}\n`);
}

main();
