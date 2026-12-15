import type { ClauseFinding, VerdictLevel } from '../types/audit';

export interface XRayFolioRow {
  id: string;
  sectionRef: string;
  title: string;
  category: string;
  severity: ClauseFinding['severity'];
  resolved: boolean;
  isRisky: boolean;
  excerpt: string;
  counterExcerpt: string;
}

export interface XRayFolioSummary {
  rows: XRayFolioRow[];
  totalRisky: number;
  resolvedRisky: number;
  protectionPercent: number;
  isSealedSafe: boolean;
}

function truncateClean(text: string, maxLen: number): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLen) return normalized;
  return `${normalized.slice(0, maxLen - 1).trimEnd()}…`;
}

/**
 * Pure transformation mapping effective clauses + resolved simulation IDs
 * into deterministic X-Ray Contract Folio document annotations & protection progress.
 */
export function buildXRayFolioSummary(
  clauses: ClauseFinding[],
  resolvedClauseIds: string[],
  verdictLevel: VerdictLevel
): XRayFolioSummary {
  const resolvedSet = new Set(resolvedClauseIds);
  const riskyClauses = clauses.filter((c) => c.severity !== 'favorable');
  const resolvedRisky = riskyClauses.filter((c) => resolvedSet.has(c.id)).length;
  const totalRisky = riskyClauses.length;

  const protectionPercent =
    totalRisky === 0 ? 100 : Math.round((resolvedRisky / totalRisky) * 100);

  // Order critical first, then warning, then favorable so the visual folio reads top-to-bottom by urgency
  const weight = (s: ClauseFinding['severity']) =>
    s === 'critical' ? 0 : s === 'warning' ? 1 : 2;

  const sorted = [...clauses].sort((a, b) => weight(a.severity) - weight(b.severity));

  const rows: XRayFolioRow[] = sorted.slice(0, 5).map((clause) => ({
    id: clause.id,
    sectionRef: clause.sectionRef,
    title: clause.title,
    category: clause.category,
    severity: clause.severity,
    resolved: resolvedSet.has(clause.id),
    isRisky: clause.severity !== 'favorable',
    excerpt: truncateClean(clause.verbatimQuote, 108),
    counterExcerpt: truncateClean(clause.suggestedCounterClause, 114),
  }));

  return {
    rows,
    totalRisky,
    resolvedRisky,
    protectionPercent,
    isSealedSafe: verdictLevel === 'safe' || (totalRisky > 0 && resolvedRisky === totalRisky),
  };
}
