import type {
  AuditReport,
  ClauseFinding,
  ClauseSeverity,
  DocumentType,
  NegotiationTone,
  UserRole,
  VerdictLevel,
} from '../types/audit';

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  employment_offer: 'Job Offer & Employment',
  internship_agreement: 'Internship Agreement',
  freelance_contract: 'Freelance / Client Contract',
  rental_lease: 'Rent & Lease Agreement',
  nda_general: 'NDA / General Agreement',
};

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  candidate_employee: 'Candidate / Employee',
  intern: 'Intern',
  freelancer_vendor: 'Freelancer / Vendor',
  tenant: 'Tenant',
  founder_client: 'Founder / Client',
};

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'text/markdown',
]);

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export interface RiskScoreSummary {
  score: number;
  verdictLevel: VerdictLevel;
  verdictLabel: string;
  counts: {
    critical: number;
    warning: number;
    favorable: number;
    total: number;
  };
}

/**
 * Deterministically calculates an overall 0-100 risk score and verdict
 * from clause findings and missing protections.
 */
export function calculateRiskScore(
  clauses: ClauseFinding[],
  missingProtectionCount = 0
): RiskScoreSummary {
  const counts = {
    critical: 0,
    warning: 0,
    favorable: 0,
    total: clauses.length,
  };

  for (const clause of clauses) {
    counts[clause.severity] += 1;
  }

  if (counts.total === 0 && missingProtectionCount === 0) {
    return {
      score: 12,
      verdictLevel: 'safe',
      verdictLabel: 'Low Risk — Safe to Sign',
      counts,
    };
  }

  const rawPoints =
    15 +
    counts.critical * 23 +
    counts.warning * 10 +
    Math.min(missingProtectionCount, 5) * 4 -
    counts.favorable * 5;

  const score = Math.max(5, Math.min(98, Math.round(rawPoints)));

  let verdictLevel: VerdictLevel = 'safe';
  let verdictLabel = 'Low Risk — Safe to Sign';

  if (score >= 65 || counts.critical >= 2) {
    verdictLevel = 'high_risk';
    verdictLabel = 'High Risk — Revise Before Signing';
  } else if (score >= 35 || counts.critical === 1 || counts.warning >= 2) {
    verdictLevel = 'negotiate';
    verdictLabel = 'Moderate Risk — Negotiate Terms';
  }

  return {
    score,
    verdictLevel,
    verdictLabel,
    counts,
  };
}

/**
 * Filters clause findings by severity tab and search text.
 */
export function filterClauses(
  clauses: ClauseFinding[],
  severity: 'all' | ClauseSeverity,
  searchQuery: string
): ClauseFinding[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return clauses.filter((clause) => {
    if (severity !== 'all' && clause.severity !== severity) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    const haystack = [
      clause.title,
      clause.category,
      clause.sectionRef,
      clause.verbatimQuote,
      clause.plainExplanation,
      clause.suggestedCounterClause,
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });
}

export interface DocumentInputValidation {
  valid: boolean;
  error?: string;
}

/**
 * Validates contract text or uploaded file metadata before invoking the AI API.
 */
export function validateDocumentInput(input: {
  text?: string;
  file?: {
    fileName: string;
    mimeType: string;
    sizeBytes: number;
  } | null;
}): DocumentInputValidation {
  const trimmedText = (input.text ?? '').trim();

  if (input.file) {
    if (!ALLOWED_UPLOAD_MIME_TYPES.has(input.file.mimeType)) {
      return {
        valid: false,
        error:
          'Unsupported file format. Upload a PDF, PNG, JPG, WebP, or plain text file.',
      };
    }
    if (input.file.sizeBytes <= 0) {
      return {
        valid: false,
        error: 'The selected file is empty. Please choose a readable document.',
      };
    }
    if (input.file.sizeBytes > MAX_UPLOAD_BYTES) {
      return {
        valid: false,
        error: 'File exceeds the 10 MB limit. Please upload a smaller document.',
      };
    }
    return { valid: true };
  }

  if (!trimmedText) {
    return {
      valid: false,
      error:
        'Paste contract text or upload a PDF/image file before running an audit.',
    };
  }

  if (trimmedText.length < 60) {
    return {
      valid: false,
      error:
        'Please provide at least a short clause or paragraph (60+ characters) for a meaningful risk audit.',
    };
  }

  return { valid: true };
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

/**
 * Generates a structured negotiation email from selected clauses and chosen tone.
 */
export function buildNegotiationEmail(
  audit: AuditReport,
  selectedClauseIds: string[],
  tone: NegotiationTone
): { subject: string; body: string } {
  const selected = audit.clauses.filter((c) => selectedClauseIds.includes(c.id));
  const counterparty = audit.counterpartyName || 'Team';

  const subjectPrefix =
    tone === 'firm'
      ? 'Requested Revisions Before Signing'
      : tone === 'concise'
        ? 'Quick Clarifications'
        : 'Follow-up & Proposed Adjustments';

  const subject = `${subjectPrefix}: ${audit.documentTitle}`;

  if (selected.length === 0) {
    return {
      subject,
      body: `Hi ${counterparty},\n\nThank you for sharing ${audit.documentTitle}. Select one or more clauses from the audit findings to populate specific revision requests here.\n\nBest regards,\n[Your Name]`,
    };
  }

  const openingByTone: Record<NegotiationTone, string> = {
    collaborative: `Hi ${counterparty},\n\nThank you for sending over ${audit.documentTitle}. I am excited to move forward and reviewed the terms carefully. Before signing, could we align on a few specific clauses to make sure expectations are clear and fair for both sides?`,
    firm: `Hi ${counterparty},\n\nI have completed a review of ${audit.documentTitle}. While I would like to proceed, there are ${selected.length} specific provisions that create disproportionate risk and will need adjustment prior to execution:`,
    concise: `Hi ${counterparty},\n\nThanks for sharing ${audit.documentTitle}. Could we update the following ${selected.length} item${selected.length === 1 ? '' : 's'} before I sign?`,
  };

  const itemsText = selected
    .map((clause, index) => {
      if (tone === 'concise') {
        return `${index + 1}. ${clause.title} (${clause.sectionRef}): Proposed wording — "${clause.suggestedCounterClause}"`;
      }
      return `${index + 1}. ${clause.title} (${clause.sectionRef})\n   • Concern: ${clause.plainExplanation}\n   • Suggested Revision: "${clause.suggestedCounterClause}"`;
    })
    .join('\n\n');

  const closingByTone: Record<NegotiationTone, string> = {
    collaborative:
      'Happy to hop on a quick 10-minute call to finalize these edits so I can return the signed copy promptly.\n\nBest regards,\n[Your Name]',
    firm: 'Once these updates are reflected in a revised draft, I will be ready to sign immediately. Please let me know if you have any questions on the proposed language.\n\nRegards,\n[Your Name]',
    concise:
      'Let me know if these revisions work on your end and I will sign right away.\n\nThanks,\n[Your Name]',
  };

  return {
    subject,
    body: `${openingByTone[tone]}\n\n${itemsText}\n\n${closingByTone[tone]}`,
  };
}

/**
 * Formats an AuditReport into a clean downloadable Markdown document.
 */
export function formatAuditMarkdown(audit: AuditReport): string {
  const dateLabel = new Date(audit.createdAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const criticalCount = audit.clauses.filter((c) => c.severity === 'critical').length;
  const warningCount = audit.clauses.filter((c) => c.severity === 'warning').length;
  const favorableCount = audit.clauses.filter((c) => c.severity === 'favorable').length;

  const lines: string[] = [
    `# ClauseGuard AI Audit Report: ${audit.documentTitle}`,
    '',
    `- **Document Type:** ${DOCUMENT_TYPE_LABELS[audit.documentType]}`,
    `- **Audited Perspective:** ${USER_ROLE_LABELS[audit.userRole]}`,
    ...(audit.jurisdiction
      ? [`- **Compliance Framework:** ${audit.jurisdiction.replace(/_/g, ' ').toUpperCase()}`]
      : []),
    `- **Counterparty:** ${audit.counterpartyName}`,
    `- **Audit Date:** ${dateLabel}`,
    `- **Risk Score:** ${audit.riskScore}/100 (${audit.verdictLabel})`,
    `- **Findings:** ${criticalCount} Critical · ${warningCount} Warning · ${favorableCount} Favorable`,
    ...(audit.groundingSummary && audit.groundingSummary.mode === 'text_verified'
      ? [
          `- **AI Citation Faithfulness:** ${audit.groundingSummary.faithfulnessScore}% (${audit.groundingSummary.exactCount}/${audit.groundingSummary.totalClauses} verbatim quotes verified)`,
        ]
      : []),
    ...(audit.securityReport
      ? [
          `- **Privacy & Digital Trust Firewall:** ${audit.securityReport.totalPiiRedacted} PII entities masked · Prompt Injection: ${audit.securityReport.promptInjectionDetected ? `${audit.securityReport.injectionAlerts.length} alert(s) isolated` : 'Clean'}`,
        ]
      : []),
    '',
    '## Executive Summary',
    audit.executiveSummary,
    '',
    '## Key Takeaways',
    ...audit.topTakeaways.map((t) => `- ${t}`),
    '',
    '## Key Obligations & Deadlines',
    ...audit.keyObligations.map((o) => `- **${o.label}:** ${o.value} — ${o.note}`),
    '',
    '## Clause-by-Clause Findings',
  ];

  for (const clause of audit.clauses) {
    const citationLabel =
      clause.citationStatus === 'exact_verified'
        ? ' · Quote Verified'
        : clause.citationStatus === 'partial_verified'
          ? ' · Partial Quote Match'
          : clause.citationStatus === 'unverified'
            ? ' · Unverified Quote (Manual Check)'
            : '';
    const reviewLabel =
      clause.humanReview && clause.humanReview.status !== 'pending'
        ? `\n\n**Human Governance Review:** ${clause.humanReview.status.toUpperCase()}${clause.humanReview.overriddenSeverity ? ` -> ${clause.humanReview.overriddenSeverity.toUpperCase()}` : ''}${clause.humanReview.reviewerNote ? ` — ${clause.humanReview.reviewerNote}` : ''}`
        : '';

    lines.push(
      '',
      `### [${clause.severity.toUpperCase()}] ${clause.title} (${clause.sectionRef} · ${clause.category}${citationLabel})`,
      `> "${clause.verbatimQuote}"`,
      '',
      `**Plain-Language Risk:** ${clause.plainExplanation}`,
      '',
      `**Impact:** ${clause.financialOrLegalImpact}`,
      '',
      `**Suggested Counter-Clause:** ${clause.suggestedCounterClause}${reviewLabel}`
    );
  }

  if (audit.missingProtections.length > 0) {
    lines.push('', '## Missing Protections');
    for (const item of audit.missingProtections) {
      lines.push(
        '',
        `### ${item.title}`,
        `- **Why it matters:** ${item.reason}`,
        `- **Suggested Addition:** "${item.recommendedText}"`
      );
    }
  }

  if (audit.governanceLog && audit.governanceLog.length > 0) {
    lines.push('', '## Human-in-the-Loop Governance Audit Trail');
    for (const entry of audit.governanceLog) {
      lines.push(
        `- **${new Date(entry.timestamp).toLocaleString('en-US')}** · [${entry.action.toUpperCase()}] ${entry.clauseTitle} (${entry.sectionRef}): ${entry.note}`
      );
    }
  }

  lines.push(
    '',
    '---',
    '*Generated by ClauseGuard AI for informational risk review. Consult a qualified attorney for binding legal advice.*'
  );

  return lines.join('\n');
}

export interface SimulatedRiskResult {
  baseline: RiskScoreSummary;
  simulated: RiskScoreSummary;
  pointsReduced: number;
  resolvedCount: number;
}

/**
 * Simulates how the agreement risk score drops when the user negotiates
 * (resolves) selected critical or warning clauses into fairer terms.
 */
export function calculateSimulatedRisk(
  clauses: ClauseFinding[],
  resolvedClauseIds: string[],
  missingProtectionCount = 0
): SimulatedRiskResult {
  const resolvedSet = new Set(resolvedClauseIds);
  const baseline = calculateRiskScore(clauses, missingProtectionCount);

  let resolvedCount = 0;
  const adjustedClauses: ClauseFinding[] = clauses.map((clause) => {
    if (resolvedSet.has(clause.id) && clause.severity !== 'favorable') {
      resolvedCount += 1;
      return { ...clause, severity: 'favorable' };
    }
    return clause;
  });

  const simulated = calculateRiskScore(adjustedClauses, missingProtectionCount);
  return {
    baseline,
    simulated,
    pointsReduced: Math.max(0, baseline.score - simulated.score),
    resolvedCount,
  };
}

export interface CategoryExposureItem {
  category: string;
  critical: number;
  warning: number;
  favorable: number;
  weight: number;
  percent: number;
}

/**
 * Aggregates clause findings by risk category for interactive exposure visualization.
 */
export function buildCategoryExposure(
  clauses: ClauseFinding[]
): CategoryExposureItem[] {
  const map = new Map<
    string,
    { critical: number; warning: number; favorable: number; weight: number }
  >();

  for (const clause of clauses) {
    const entry = map.get(clause.category) ?? {
      critical: 0,
      warning: 0,
      favorable: 0,
      weight: 0,
    };
    entry[clause.severity] += 1;
    entry.weight +=
      clause.severity === 'critical' ? 3 : clause.severity === 'warning' ? 2 : 1;
    map.set(clause.category, entry);
  }

  const items = Array.from(map.entries()).map(([category, stats]) => ({
    category,
    ...stats,
    percent: 0,
  }));

  const maxWeight = Math.max(1, ...items.map((item) => item.weight));
  return items
    .map((item) => ({
      ...item,
      percent: Math.round((item.weight / maxWeight) * 100),
    }))
    .sort((a, b) => b.weight - a.weight);
}

export interface DocumentHighlightSegment {
  text: string;
  clauseId?: string;
  severity?: ClauseSeverity;
  sectionRef?: string;
}

/**
 * Splits full agreement text into plain spans and highlighted verbatim clause spans
 * for the interactive Live Redline Document Viewer.
 */
export function segmentDocumentWithHighlights(
  fullText: string,
  clauses: ClauseFinding[]
): DocumentHighlightSegment[] {
  if (!fullText) return [];

  const lowerFull = fullText.toLowerCase();
  const matches: Array<{
    start: number;
    end: number;
    clauseId: string;
    severity: ClauseSeverity;
    sectionRef: string;
  }> = [];

  for (const clause of clauses) {
    const quote = clause.verbatimQuote.trim();
    if (quote.length < 15) continue;

    // Exact or case-insensitive substring match, falling back to first 55 chars if slightly paraphrased
    let idx = lowerFull.indexOf(quote.toLowerCase());
    let matchLen = quote.length;

    if (idx === -1) {
      const prefix = quote.slice(0, Math.min(55, quote.length)).toLowerCase();
      idx = lowerFull.indexOf(prefix);
      matchLen = Math.min(quote.length, fullText.length - Math.max(0, idx));
    }

    if (idx >= 0) {
      matches.push({
        start: idx,
        end: idx + matchLen,
        clauseId: clause.id,
        severity: clause.severity,
        sectionRef: clause.sectionRef,
      });
    }
  }

  matches.sort((a, b) => a.start - b.start);

  // Deduplicate overlapping spans
  const nonOverlapping: typeof matches = [];
  for (const m of matches) {
    const last = nonOverlapping[nonOverlapping.length - 1];
    if (!last || m.start >= last.end) {
      nonOverlapping.push(m);
    }
  }

  if (nonOverlapping.length === 0) {
    return [{ text: fullText }];
  }

  const segments: DocumentHighlightSegment[] = [];
  let cursor = 0;

  for (const m of nonOverlapping) {
    if (m.start > cursor) {
      segments.push({ text: fullText.slice(cursor, m.start) });
    }
    segments.push({
      text: fullText.slice(m.start, m.end),
      clauseId: m.clauseId,
      severity: m.severity,
      sectionRef: m.sectionRef,
    });
    cursor = m.end;
  }

  if (cursor < fullText.length) {
    segments.push({ text: fullText.slice(cursor) });
  }

  return segments;
}

