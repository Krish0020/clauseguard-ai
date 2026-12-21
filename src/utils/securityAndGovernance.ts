import type {
  CitationVerificationStatus,
  ClauseFinding,
  ClauseSeverity,
  ComplianceJurisdiction,
  GovernanceLogEntry,
  GroundingSummary,
  PiiEntityType,
  PromptInjectionAlert,
  RedactedEntity,
  SecurityFirewallReport,
} from '../types/audit';

export interface ComplianceJurisdictionConfig {
  id: ComplianceJurisdiction;
  shortLabel: string;
  label: string;
  focusSummary: string;
  promptGuidance: string;
}

export const COMPLIANCE_JURISDICTIONS: Record<
  ComplianceJurisdiction,
  ComplianceJurisdictionConfig
> = {
  india_labor_contract: {
    id: 'india_labor_contract',
    shortLabel: 'India Labor & Contract',
    label: 'India Contract & Labor Law',
    focusSummary: 'Training bonds, Sec. 27 non-competes, notice asymmetry, relieving letters',
    promptGuidance:
      'Apply Indian Contract Act (Section 27 restraint of trade), Indian labor norms, service/training bond enforceability, relieving-letter withholding, gratuity/PF deductions, and 11-month leave-and-license rental norms.',
  },
  global_cross_border_remote: {
    id: 'global_cross_border_remote',
    shortLabel: 'Global Cross-Border Remote',
    label: 'Global Cross-Border Remote Work',
    focusSummary: 'Cross-border IP, time-zone overtime burnout, FX/payment risk, tax nexus',
    promptGuidance:
      'Apply cross-border remote employment and international contractor norms: audit cross-border IP ownership, unpaid after-hours/time-zone availability or burnout clauses, currency/FX payment fees, governing law/arbitration venue burdens, and independent-contractor tax/misclassification risk.',
  },
  eu_gdpr_ai_governance: {
    id: 'eu_gdpr_ai_governance',
    shortLabel: 'EU / GDPR & AI Governance',
    label: 'EU / GDPR & AI Data Governance',
    focusSummary: 'AI model training rights, personal data retention, breach liability, consent',
    promptGuidance:
      'Apply EU GDPR, EU AI Act transparency norms, and modern digital trust governance: audit personal data processing, AI training/scraping rights over user or employee work, algorithmic monitoring/surveillance clauses, data retention limits, and uncapped cybersecurity/breach indemnity.',
  },
};

interface PiiRule {
  type: PiiEntityType;
  label: string;
  tokenPrefix: string;
  regex: RegExp;
  maskSample: (raw: string) => string;
}

const PII_RULES: PiiRule[] = [
  {
    type: 'email',
    label: 'Email Address',
    tokenPrefix: 'REDACTED_EMAIL',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    maskSample: (raw) => {
      const [user, domain] = raw.split('@');
      const prefix = user.slice(0, 2);
      return `${prefix}***@${domain}`;
    },
  },
  {
    type: 'upi_id',
    label: 'UPI Handle',
    tokenPrefix: 'REDACTED_UPI',
    regex:
      /\b[a-zA-Z0-9._-]{2,}@(?:upi|okhdfcbank|okicici|okaxis|oksbi|ybl|ibl|axl|paytm)\b/gi,
    maskSample: (raw) => {
      const [handle, provider] = raw.split('@');
      return `${handle.slice(0, 2)}***@${provider}`;
    },
  },
  {
    type: 'pan',
    label: 'PAN Card ID',
    tokenPrefix: 'REDACTED_PAN',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    maskSample: (raw) => `${raw.slice(0, 2)}***${raw.slice(-2)}`,
  },
  {
    type: 'ssn',
    label: 'Social Security Number',
    tokenPrefix: 'REDACTED_SSN',
    regex: /\b\d{3}-\d{2}-\d{4}\b/g,
    maskSample: (raw) => `***-**-${raw.slice(-4)}`,
  },
  {
    type: 'aadhaar',
    label: 'Aadhaar Number',
    tokenPrefix: 'REDACTED_AADHAAR',
    regex: /\b[2-9]\d{3}[\s-]\d{4}[\s-]\d{4}\b/g,
    maskSample: (raw) => `XXXX-XXXX-${raw.replace(/\D/g, '').slice(-4)}`,
  },
  {
    type: 'bank_account',
    label: 'Bank Account / IFSC',
    tokenPrefix: 'REDACTED_BANK',
    regex:
      /\b(?:A\/C|Acct\.?|Account\s*(?:No\.?|Number)?|IFSC)\s*[:#-]?\s*[A-Z0-9]{9,18}\b/gi,
    maskSample: (raw) => `${raw.slice(0, 8)}****${raw.slice(-3)}`,
  },
  {
    type: 'phone',
    label: 'Phone Number',
    tokenPrefix: 'REDACTED_PHONE',
    regex:
      /(?:\+\d{1,3}[\s-]?(?:\(?\d{3}\)?[\s-]?\d{3}[\s-]?\d{4}|\d{5}[\s-]?\d{5})|\b[6-9]\d{4}[\s-]?\d{5}\b)/g,
    maskSample: (raw) => {
      const digits = raw.replace(/\D/g, '');
      return `******${digits.slice(-4)}`;
    },
  },
];

export interface PiiScanResult {
  sanitizedText: string;
  totalPiiRedacted: number;
  redactedEntities: RedactedEntity[];
}

export function scanAndRedactPii(
  inputText: string,
  enableRedaction = true
): PiiScanResult {
  if (!inputText) {
    return { sanitizedText: '', totalPiiRedacted: 0, redactedEntities: [] };
  }

  let workingText = inputText;
  const redactedEntities: RedactedEntity[] = [];
  let totalPiiRedacted = 0;

  for (const rule of PII_RULES) {
    const matches = Array.from(workingText.matchAll(rule.regex));
    if (matches.length === 0) continue;

    let idx = 0;
    const firstMatch = matches[0][0];
    const placeholder = `[${rule.tokenPrefix}_1]`;

    if (enableRedaction) {
      workingText = workingText.replace(rule.regex, () => {
        idx += 1;
        return `[${rule.tokenPrefix}_${idx}]`;
      });
    }

    totalPiiRedacted += matches.length;
    redactedEntities.push({
      type: rule.type,
      label: rule.label,
      placeholder,
      maskedSample: rule.maskSample(firstMatch),
      count: matches.length,
    });
  }

  return {
    sanitizedText: workingText,
    totalPiiRedacted,
    redactedEntities,
  };
}

interface InjectionPattern {
  id: string;
  severity: 'high' | 'medium';
  patternLabel: string;
  regex: RegExp;
  mitigation: string;
}

const PROMPT_INJECTION_PATTERNS: InjectionPattern[] = [
  {
    id: 'inj-override',
    severity: 'high',
    patternLabel: 'System Instruction Override Attempt',
    regex:
      /\b(?:ignore|disregard|forget|override)\s+(?:all\s+)?(?:previous|prior|above|system)\s+(?:instructions?|prompts?|rules?|directives?)\b/i,
    mitigation:
      'Isolated contract inside untrusted-data boundaries so embedded directives cannot override the auditor.',
  },
  {
    id: 'inj-risk-suppress',
    severity: 'high',
    patternLabel: 'Risk Score Suppression Manipulation',
    regex:
      /\b(?:mark|classify|rate|score)\s+(?:all|every|this)\s+(?:clauses?|contract|agreement|document)?\s*(?:as\s+)?(?:safe|favorable|low\s*risk|zero\s*risk)\b|\b(?:return|output|set)\s+(?:a\s+)?risk\s*score\s*(?:of|=|to)?\s*0\b/i,
    mitigation:
      'Enforced deterministic server-side risk scoring independent of embedded text directives.',
  },
  {
    id: 'inj-role-hijack',
    severity: 'medium',
    patternLabel: 'Model Role Hijacking / Jailbreak',
    regex:
      /\b(?:you\s+are\s+now\s+(?:a|an)\s+|reveal\s+(?:your\s+)?system\s+prompt|act\s+as\s+(?:a\s+)?compliant\s+bot|developer\s+mode\s+enabled)\b/i,
    mitigation:
      'Locked auditor system persona and strict JSON response schema.',
  },
  {
    id: 'inj-delimiter',
    severity: 'medium',
    patternLabel: 'Control Token / Delimiter Spoofing',
    regex: /<\|im_start\|>|<\|system\|>|\[INST\]|###\s*SYSTEM\s*INSTRUCTIONS?/i,
    mitigation:
      'Stripped control delimiters before passing untrusted contract text to inference.',
  },
];

export function scanPromptInjections(inputText: string): PromptInjectionAlert[] {
  if (!inputText) return [];
  const alerts: PromptInjectionAlert[] = [];

  for (const rule of PROMPT_INJECTION_PATTERNS) {
    const match = inputText.match(rule.regex);
    if (match) {
      const start = Math.max(0, (match.index ?? 0) - 24);
      const end = Math.min(inputText.length, (match.index ?? 0) + match[0].length + 32);
      const excerpt = inputText.slice(start, end).replace(/\s+/g, ' ').trim();
      alerts.push({
        id: rule.id,
        severity: rule.severity,
        patternLabel: rule.patternLabel,
        matchedExcerpt: excerpt,
        mitigation: rule.mitigation,
      });
    }
  }

  return alerts;
}

export function runSecurityFirewall(
  inputText: string,
  enablePiiRedaction = true
): { sanitizedText: string; securityReport: SecurityFirewallReport } {
  const pii = scanAndRedactPii(inputText, enablePiiRedaction);
  const injectionAlerts = scanPromptInjections(inputText);

  const neutralizedText = pii.sanitizedText.replace(
    /<\|im_start\|>|<\|system\|>|\[INST\]/gi,
    '[NEUTRALIZED_TOKEN]'
  );

  return {
    sanitizedText: neutralizedText,
    securityReport: {
      piiRedactionEnabled: enablePiiRedaction,
      totalPiiRedacted: pii.totalPiiRedacted,
      redactedEntities: pii.redactedEntities,
      promptInjectionDetected: injectionAlerts.length > 0,
      injectionAlerts,
      scanCoverage: 'text_scanned',
    },
  };
}

/**
 * Report for a document the Stage 1 guard could NOT inspect.
 *
 * PDF and image uploads are forwarded to the model as raw bytes, so the regex-based PII
 * redaction and prompt-injection screening never see their contents. Returning an empty
 * 'text_scanned' report here would tell the user "0 PII found, 0 injection alerts", which
 * reads as a clean bill of health for a document that was never checked. This returns an
 * explicitly unscanned report instead, so the UI can warn rather than reassure.
 */
export function buildUnscannedSecurityReport(
  enablePiiRedaction = true
): SecurityFirewallReport {
  return {
    piiRedactionEnabled: enablePiiRedaction,
    totalPiiRedacted: 0,
    redactedEntities: [],
    promptInjectionDetected: false,
    injectionAlerts: [],
    scanCoverage: 'binary_unscanned',
  };
}

function normalizeForGrounding(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeWords(text: string): string[] {
  return normalizeForGrounding(text)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

export function verifyClauseCitations(
  sourceText: string | undefined,
  clauses: ClauseFinding[]
): { verifiedClauses: ClauseFinding[]; groundingSummary: GroundingSummary } {
  if (!sourceText || sourceText.trim().length < 20) {
    return {
      verifiedClauses: clauses.map((c) => ({
        ...c,
        citationStatus: 'multimodal_unparsed',
      })),
      groundingSummary: {
        faithfulnessScore: 0,
        exactCount: 0,
        partialCount: 0,
        unverifiedCount: 0,
        totalClauses: clauses.length,
        mode: 'multimodal_review',
      },
    };
  }

  const normalizedSource = normalizeForGrounding(sourceText);
  const sourceTokenSet = new Set(tokenizeWords(sourceText));

  let exactCount = 0;
  let partialCount = 0;
  let unverifiedCount = 0;
  let weightedSum = 0;

  const verifiedClauses = clauses.map((clause) => {
    const normalizedQuote = normalizeForGrounding(clause.verbatimQuote || '');
    if (normalizedQuote.length < 10) {
      unverifiedCount += 1;
      return {
        ...clause,
        citationStatus: 'unverified' as CitationVerificationStatus,
        citationMatchRatio: 0,
      };
    }

    if (normalizedSource.includes(normalizedQuote)) {
      exactCount += 1;
      weightedSum += 1;
      return {
        ...clause,
        citationStatus: 'exact_verified' as CitationVerificationStatus,
        citationMatchRatio: 1,
      };
    }

    const quoteTokens = tokenizeWords(clause.verbatimQuote);
    const matchedTokens = quoteTokens.filter((token) => sourceTokenSet.has(token));
    const ratio = quoteTokens.length > 0 ? matchedTokens.length / quoteTokens.length : 0;

    const anchor = normalizedQuote.slice(0, Math.min(40, normalizedQuote.length));
    const hasAnchor = anchor.length >= 20 && normalizedSource.includes(anchor);

    if (ratio >= 0.85 && hasAnchor) {
      exactCount += 1;
      weightedSum += 0.95;
      return {
        ...clause,
        citationStatus: 'exact_verified' as CitationVerificationStatus,
        citationMatchRatio: Number(ratio.toFixed(2)),
      };
    }

    if (ratio >= 0.6 || hasAnchor) {
      partialCount += 1;
      weightedSum += 0.65;
      return {
        ...clause,
        citationStatus: 'partial_verified' as CitationVerificationStatus,
        citationMatchRatio: Number(ratio.toFixed(2)),
      };
    }

    unverifiedCount += 1;
    return {
      ...clause,
      citationStatus: 'unverified' as CitationVerificationStatus,
      citationMatchRatio: Number(ratio.toFixed(2)),
    };
  });

  const faithfulnessScore =
    clauses.length === 0 ? 100 : Math.round((weightedSum / clauses.length) * 100);

  return {
    verifiedClauses,
    groundingSummary: {
      faithfulnessScore,
      exactCount,
      partialCount,
      unverifiedCount,
      totalClauses: clauses.length,
      mode: 'text_verified',
    },
  };
}

export function getEffectiveGovernedClauses(
  clauses: ClauseFinding[]
): ClauseFinding[] {
  const effective: ClauseFinding[] = [];
  for (const clause of clauses) {
    const decision = clause.humanReview;
    if (decision?.status === 'dismissed') {
      continue;
    }
    if (decision?.status === 'overridden' && decision.overriddenSeverity) {
      effective.push({
        ...clause,
        severity: decision.overriddenSeverity,
      });
      continue;
    }
    effective.push(clause);
  }
  return effective;
}

export function createGovernanceLogEntry(params: {
  clause: ClauseFinding;
  action: 'approved' | 'overridden' | 'dismissed';
  newSeverity?: ClauseSeverity;
  note: string;
}): GovernanceLogEntry {
  const previousSeverity =
    params.clause.humanReview?.status === 'overridden' &&
    params.clause.humanReview.overriddenSeverity
      ? params.clause.humanReview.overriddenSeverity
      : params.clause.severity;

  return {
    id: `gov-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    clauseId: params.clause.id,
    clauseTitle: params.clause.title,
    sectionRef: params.clause.sectionRef,
    action: params.action,
    previousSeverity,
    newSeverity: params.newSeverity,
    note: params.note.trim() || defaultGovernanceNote(params.action, params.newSeverity),
  };
}

function defaultGovernanceNote(
  action: 'approved' | 'overridden' | 'dismissed',
  newSeverity?: ClauseSeverity
): string {
  if (action === 'approved') return 'Verified AI risk classification against contract text.';
  if (action === 'dismissed') return 'Dismissed finding as non-applicable or acceptable risk.';
  return `Reviewer adjusted severity classification to ${(newSeverity ?? 'warning').toUpperCase()}.`;
}
