export type DocumentType =
  | 'employment_offer'
  | 'internship_agreement'
  | 'freelance_contract'
  | 'rental_lease'
  | 'nda_general';

export type UserRole =
  | 'candidate_employee'
  | 'intern'
  | 'freelancer_vendor'
  | 'tenant'
  | 'founder_client';

export type ComplianceJurisdiction =
  | 'india_labor_contract'
  | 'global_cross_border_remote'
  | 'eu_gdpr_ai_governance';

export type ClauseSeverity = 'critical' | 'warning' | 'favorable';

export type VerdictLevel = 'safe' | 'negotiate' | 'high_risk';

export type NegotiationTone = 'collaborative' | 'firm' | 'concise';

export type PiiEntityType =
  | 'email'
  | 'phone'
  | 'aadhaar'
  | 'pan'
  | 'ssn'
  | 'bank_account'
  | 'upi_id';

export interface RedactedEntity {
  type: PiiEntityType;
  label: string;
  placeholder: string;
  maskedSample: string;
  count: number;
}

export interface PromptInjectionAlert {
  id: string;
  severity: 'high' | 'medium';
  patternLabel: string;
  matchedExcerpt: string;
  mitigation: string;
}

/**
 * How much of the submitted document the Stage 1 guard was actually able to inspect.
 *
 * 'text_scanned'     - the document reached the server as text, so PII redaction and
 *                      prompt-injection screening ran over the full contents.
 * 'binary_unscanned' - the document was uploaded as a PDF or image and is passed to the
 *                      model as raw bytes. The guard cannot read those bytes, so NOTHING
 *                      was redacted or screened. This must be surfaced to the user rather
 *                      than reported as a clean scan.
 */
export type SecurityScanCoverage = 'text_scanned' | 'binary_unscanned';

export interface SecurityFirewallReport {
  piiRedactionEnabled: boolean;
  totalPiiRedacted: number;
  redactedEntities: RedactedEntity[];
  promptInjectionDetected: boolean;
  injectionAlerts: PromptInjectionAlert[];
  /** Whether Stage 1 could actually read the document. See SecurityScanCoverage. */
  scanCoverage: SecurityScanCoverage;
}

export interface PipelineStageTrace {
  stageNumber: 1 | 2 | 3;
  agentName: string;
  status: 'completed' | 'warning';
  durationMs: number;
  summary: string;
  metrics: string;
}

export type CitationVerificationStatus =
  | 'exact_verified'
  | 'partial_verified'
  | 'unverified'
  | 'multimodal_unparsed';

export interface GroundingSummary {
  faithfulnessScore: number;
  exactCount: number;
  partialCount: number;
  unverifiedCount: number;
  totalClauses: number;
  mode: 'text_verified' | 'multimodal_review';
}

export type HumanDecisionStatus =
  | 'pending'
  | 'approved'
  | 'overridden'
  | 'dismissed';

export interface HumanReviewAction {
  status: HumanDecisionStatus;
  overriddenSeverity?: ClauseSeverity;
  reviewerNote?: string;
  updatedAt: string;
}

export interface GovernanceLogEntry {
  id: string;
  timestamp: string;
  clauseId: string;
  clauseTitle: string;
  sectionRef: string;
  action: Exclude<HumanDecisionStatus, 'pending'>;
  previousSeverity: ClauseSeverity;
  newSeverity?: ClauseSeverity;
  note: string;
}

export interface ClauseFinding {
  id: string;
  sectionRef: string;
  title: string;
  category: string;
  severity: ClauseSeverity;
  verbatimQuote: string;
  plainExplanation: string;
  financialOrLegalImpact: string;
  suggestedCounterClause: string;
  citationStatus?: CitationVerificationStatus;
  citationMatchRatio?: number;
  humanReview?: HumanReviewAction;
}

export interface KeyObligation {
  label: string;
  value: string;
  note: string;
}

export interface MissingProtection {
  title: string;
  reason: string;
  recommendedText: string;
}

export interface AuditReport {
  id: string;
  documentTitle: string;
  documentType: DocumentType;
  userRole: UserRole;
  jurisdiction?: ComplianceJurisdiction;
  counterpartyName: string;
  createdAt: string;
  sourceKind: 'text' | 'pdf' | 'image' | 'sample';
  sourceFileName?: string;
  wordCount: number;
  riskScore: number;
  verdictLevel: VerdictLevel;
  verdictLabel: string;
  executiveSummary: string;
  topTakeaways: string[];
  keyObligations: KeyObligation[];
  clauses: ClauseFinding[];
  missingProtections: MissingProtection[];
  securityReport?: SecurityFirewallReport;
  pipelineTrace?: PipelineStageTrace[];
  groundingSummary?: GroundingSummary;
  governanceLog?: GovernanceLogEntry[];
  rawTextPreview?: string;
  fullText?: string;
}

export interface SampleContract {
  id: string;
  title: string;
  subtitle: string;
  documentType: DocumentType;
  userRole: UserRole;
  jurisdiction: ComplianceJurisdiction;
  counterpartyName: string;
  text: string;
}

export interface AnalyzeRequestPayload {
  documentTitle: string;
  documentType: DocumentType;
  userRole: UserRole;
  jurisdiction?: ComplianceJurisdiction;
  redactPii?: boolean;
  text?: string;
  fileData?: {
    fileName: string;
    mimeType: string;
    base64: string;
    sizeBytes: number;
  };
}
