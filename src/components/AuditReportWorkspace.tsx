import { useEffect, useMemo, useState } from 'react';
import { LegalDisclaimer } from './LegalDisclaimer';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  FileDiff,
  Loader2,
  Mail,
  Printer,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type {
  AuditReport,
  CitationVerificationStatus,
  ClauseFinding,
  ClauseSeverity,
  NegotiationTone,
} from '../types/audit';
import {
  DOCUMENT_TYPE_LABELS,
  USER_ROLE_LABELS,
  buildCategoryExposure,
  buildNegotiationEmail,
  calculateRiskScore,
  calculateSimulatedRisk,
  filterClauses,
  formatAuditMarkdown,
} from '../utils/riskEngine';
import {
  COMPLIANCE_JURISDICTIONS,
  createGovernanceLogEntry,
  getEffectiveGovernedClauses,
} from '../utils/securityAndGovernance';
import type { ExperienceMode } from '../utils/storage';
import { GovernanceTracePanel } from './GovernanceTracePanel';
import { ModeSwitcher } from './ModeSwitcher';
import { RedlineDiffViewer } from './RedlineDiffViewer';
import { RiskGauge } from './RiskGauge';
import { SimpleReportView } from './SimpleReportView';

interface AuditReportWorkspaceProps {
  audit: AuditReport;
  experienceMode: ExperienceMode;
  onExperienceModeChange: (mode: ExperienceMode) => void;
  onUpdateAudit: (updated: AuditReport) => void;
}

type ReportTab = 'clauses' | 'redline' | 'missing' | 'negotiate' | 'governance';

function citationBadgeMeta(status?: CitationVerificationStatus) {
  if (status === 'exact_verified') {
    return {
      label: 'Quote Verified',
      textClass: 'text-emerald-600 dark:text-emerald-400',
    };
  }
  if (status === 'partial_verified') {
    return {
      label: 'Partial Quote Match',
      textClass: 'text-amber-600 dark:text-amber-400',
    };
  }
  if (status === 'unverified') {
    return {
      label: 'Unverified — Check Source',
      textClass: 'text-red-600 dark:text-red-400',
    };
  }
  return null;
}

function severityMeta(severity: ClauseSeverity) {
  if (severity === 'critical') {
    return {
      label: 'Critical Risk',
      textClass: 'text-red-600 dark:text-red-400',
      barClass: 'bg-red-500',
      icon: ShieldAlert,
    };
  }
  if (severity === 'warning') {
    return {
      label: 'Warning',
      textClass: 'text-amber-600 dark:text-amber-400',
      barClass: 'bg-amber-500',
      icon: AlertTriangle,
    };
  }
  return {
    label: 'Favorable',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    barClass: 'bg-emerald-500',
    icon: CheckCircle2,
  };
}

export function AuditReportWorkspace({
  audit,
  experienceMode,
  onExperienceModeChange,
  onUpdateAudit,
}: AuditReportWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<ReportTab>('clauses');
  const [severityFilter, setSeverityFilter] = useState<'all' | ClauseSeverity>('all');
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClauseIds, setSelectedClauseIds] = useState<string[]>([]);
  const [resolvedClauseIds, setResolvedClauseIds] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [tone, setTone] = useState<NegotiationTone>('collaborative');
  const [customSubject, setCustomSubject] = useState<string | null>(null);
  const [customBody, setCustomBody] = useState<string | null>(null);
  const [isRefiningEmail, setIsRefiningEmail] = useState(false);
  const [refineError, setRefineError] = useState<string | null>(null);
  const [overrideClauseId, setOverrideClauseId] = useState<string | null>(null);
  const [overrideSeverity, setOverrideSeverity] = useState<ClauseSeverity>('warning');
  const [overrideNote, setOverrideNote] = useState('');

  useEffect(() => {
    const defaultRiskyIds = audit.clauses
      .filter((c) => c.severity === 'critical' || c.severity === 'warning')
      .map((c) => c.id);
    setSelectedClauseIds(defaultRiskyIds);
    setResolvedClauseIds([]);
    setSeverityFilter('all');
    setCategoryFilter(null);
    setSearchQuery('');
    setActiveTab('clauses');
    setCustomSubject(null);
    setCustomBody(null);
    setRefineError(null);
    setOverrideClauseId(null);
    setOverrideNote('');
  }, [audit.id]);

  const effectiveClauses = useMemo(
    () => getEffectiveGovernedClauses(audit.clauses),
    [audit.clauses]
  );

  const simulation = useMemo(
    () =>
      calculateSimulatedRisk(
        effectiveClauses,
        resolvedClauseIds,
        audit.missingProtections.length
      ),
    [effectiveClauses, resolvedClauseIds, audit.missingProtections.length]
  );

  const categoryExposure = useMemo(
    () => buildCategoryExposure(effectiveClauses),
    [effectiveClauses]
  );

  const visibleClauses = useMemo(() => {
    const bySeverityAndSearch = filterClauses(
      audit.clauses,
      severityFilter,
      searchQuery
    );
    if (!categoryFilter) return bySeverityAndSearch;
    return bySeverityAndSearch.filter((c) => c.category === categoryFilter);
  }, [audit.clauses, severityFilter, searchQuery, categoryFilter]);

  const handleGovernanceDecision = (
    clause: ClauseFinding,
    action: 'approved' | 'overridden' | 'dismissed',
    newSeverity?: ClauseSeverity,
    note = ''
  ) => {
    const updatedClauses = audit.clauses.map((item) => {
      if (item.id !== clause.id) return item;
      return {
        ...item,
        humanReview: {
          status: action,
          ...(action === 'overridden' && newSeverity
            ? { overriddenSeverity: newSeverity }
            : {}),
          reviewerNote: note.trim() || undefined,
          updatedAt: new Date().toISOString(),
        },
      };
    });

    const nextEffective = getEffectiveGovernedClauses(updatedClauses);
    const nextRisk = calculateRiskScore(nextEffective, audit.missingProtections.length);
    const logEntry = createGovernanceLogEntry({
      clause,
      action,
      newSeverity,
      note,
    });

    onUpdateAudit({
      ...audit,
      clauses: updatedClauses,
      riskScore: nextRisk.score,
      verdictLevel: nextRisk.verdictLevel,
      verdictLabel: nextRisk.verdictLabel,
      governanceLog: [logEntry, ...(audit.governanceLog ?? [])],
    });
    setOverrideClauseId(null);
    setOverrideNote('');
  };

  const handleRestoreClause = (clause: ClauseFinding) => {
    const updatedClauses = audit.clauses.map((item) =>
      item.id === clause.id ? { ...item, humanReview: undefined } : item
    );
    const nextEffective = getEffectiveGovernedClauses(updatedClauses);
    const nextRisk = calculateRiskScore(nextEffective, audit.missingProtections.length);
    const logEntry = createGovernanceLogEntry({
      clause,
      action: 'approved',
      note: 'Restored original AI severity classification.',
    });
    onUpdateAudit({
      ...audit,
      clauses: updatedClauses,
      riskScore: nextRisk.score,
      verdictLevel: nextRisk.verdictLevel,
      verdictLabel: nextRisk.verdictLabel,
      governanceLog: [logEntry, ...(audit.governanceLog ?? [])],
    });
  };

  const generatedEmail = useMemo(
    () => buildNegotiationEmail(audit, selectedClauseIds, tone),
    [audit, selectedClauseIds, tone]
  );

  const emailSubject = customSubject ?? generatedEmail.subject;
  const emailBody = customBody ?? generatedEmail.body;

  const toggleClauseForNegotiation = (clauseId: string) => {
    setCustomSubject(null);
    setCustomBody(null);
    setSelectedClauseIds((prev) =>
      prev.includes(clauseId)
        ? prev.filter((id) => id !== clauseId)
        : [...prev, clauseId]
    );
  };

  const toggleClauseResolved = (clauseId: string) => {
    setResolvedClauseIds((prev) =>
      prev.includes(clauseId)
        ? prev.filter((id) => id !== clauseId)
        : [...prev, clauseId]
    );
  };

  const handleToneChange = (nextTone: NegotiationTone) => {
    setTone(nextTone);
    setCustomSubject(null);
    setCustomBody(null);
    setRefineError(null);
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(key);
    window.setTimeout(() => {
      setCopiedId((current) => (current === key ? null : current));
    }, 1800);
  };

  const handleDownloadMarkdown = () => {
    const md = formatAuditMarkdown(audit);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${audit.documentTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-audit.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadEmailTxt = () => {
    const content = `Subject: ${emailSubject}\n\n${emailBody}`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `negotiation-email-${audit.id}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleRefineWithAI = async () => {
    setRefineError(null);
    const chosenClauses: ClauseFinding[] = audit.clauses.filter((c) =>
      selectedClauseIds.includes(c.id)
    );
    if (chosenClauses.length === 0) {
      setRefineError('Select at least one clause below to polish the negotiation email.');
      return;
    }

    setIsRefiningEmail(true);
    try {
      const response = await fetch('/api/negotiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentTitle: audit.documentTitle,
          counterpartyName: audit.counterpartyName,
          userRole: USER_ROLE_LABELS[audit.userRole],
          tone,
          clauses: chosenClauses,
        }),
      });
      const data = (await response.json()) as {
        subject?: string;
        body?: string;
        error?: string;
      };
      if (!response.ok || !data.body) {
        setRefineError(data.error || 'Could not refine email right now.');
        return;
      }
      setCustomSubject(data.subject ?? generatedEmail.subject);
      setCustomBody(data.body);
    } catch {
      setRefineError('Network error while polishing the email. Please try again.');
    } finally {
      setIsRefiningEmail(false);
    }
  };

  const formattedDate = new Date(audit.createdAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const displayScore =
    resolvedClauseIds.length > 0 ? simulation.simulated.score : audit.riskScore;
  const displayVerdictLevel =
    resolvedClauseIds.length > 0
      ? simulation.simulated.verdictLevel
      : audit.verdictLevel;
  const displayVerdictLabel =
    resolvedClauseIds.length > 0
      ? simulation.simulated.verdictLabel
      : audit.verdictLabel;

  const handleFixAllRisky = () => {
    const allRiskyIds = effectiveClauses
      .filter((c) => c.severity !== 'favorable')
      .map((c) => c.id);
    setResolvedClauseIds(allRiskyIds);
  };

  return (
    <div className="space-y-6">
      {/* Header Row with Simple / Pro Mode Switcher */}
      <div className="flex flex-col gap-4 border-b border-stone-200 pb-5 dark:border-zinc-800 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white sm:text-3xl">
            {audit.documentTitle}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500 dark:text-zinc-400">
            <span>{DOCUMENT_TYPE_LABELS[audit.documentType]}</span>
            <span aria-hidden="true">·</span>
            <span>{audit.counterpartyName}</span>
            {experienceMode === 'pro' && (
              <>
                <span aria-hidden="true">·</span>
                <span>Perspective: {USER_ROLE_LABELS[audit.userRole]}</span>
                {audit.jurisdiction && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{COMPLIANCE_JURISDICTIONS[audit.jurisdiction].shortLabel}</span>
                  </>
                )}
                {audit.groundingSummary && audit.groundingSummary.mode === 'text_verified' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {audit.groundingSummary.faithfulnessScore}% Quote Grounded
                    </span>
                  </>
                )}
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{formattedDate}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          <ModeSwitcher mode={experienceMode} onChange={onExperienceModeChange} />
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-stone-50 dark:border-zinc-700 dark:bg-[#15181e] dark:text-zinc-200 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-stone-100 dark:text-zinc-950 dark:hover:bg-white transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {experienceMode === 'simple' ? (
        <SimpleReportView
          audit={audit}
          resolvedClauseIds={resolvedClauseIds}
          onToggleResolved={toggleClauseResolved}
          onFixAllRisky={handleFixAllRisky}
          onResetFixes={() => setResolvedClauseIds([])}
          onSwitchToPro={() => onExperienceModeChange('pro')}
        />
      ) : (
        <div className="space-y-6 animate-fade-slide-up">

      {/* Interactive Analytical Deck: Radial Risk Gauge + Clickable Category Exposure Chart */}
      <section
        aria-label="Interactive risk score and category exposure"
        className="grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        {/* Left: Live What-If Radial Risk Gauge */}
        <div className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#15181e] lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
              Live Risk Score &amp; Simulator
            </h2>
            {resolvedClauseIds.length > 0 && (
              <button
                type="button"
                onClick={() => setResolvedClauseIds([])}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 hover:underline dark:text-teal-400 whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="py-3">
            <RiskGauge
              score={displayScore}
              baselineScore={audit.riskScore}
              verdictLevel={displayVerdictLevel}
              verdictLabel={displayVerdictLabel}
              pointsReduced={simulation.pointsReduced}
              resolvedCount={simulation.resolvedCount}
            />
          </div>

          {/* Compact Severity Split Strip */}
          <div className="grid grid-cols-3 divide-x divide-slate-200 border-t border-slate-200 pt-4 text-center dark:divide-slate-800 dark:border-slate-800">
            <div>
              <p className="font-mono text-xl font-semibold text-red-600 dark:text-red-400 tabular-nums">
                {simulation.simulated.counts.critical}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Critical</p>
            </div>
            <div>
              <p className="font-mono text-xl font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                {simulation.simulated.counts.warning}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Warnings</p>
            </div>
            <div>
              <p className="font-mono text-xl font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {simulation.simulated.counts.favorable}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Favorable</p>
            </div>
          </div>
        </div>

        {/* Right: Interactive Category Risk Exposure Breakdown */}
        <div className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#15181e] lg:col-span-7">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
                  Risk Exposure by Category
                </h2>
                <p className="mt-0.5 text-xs text-stone-500 dark:text-zinc-400">
                  Click any category bar to isolate its clauses below.
                </p>
              </div>
              {categoryFilter && (
                <button
                  type="button"
                  onClick={() => setCategoryFilter(null)}
                  className="text-xs font-medium text-teal-600 hover:underline dark:text-teal-400 whitespace-nowrap"
                >
                  Show all categories
                </button>
              )}
            </div>

            <div className="mt-5 space-y-3">
              {categoryExposure.map((item) => {
                const isActive = categoryFilter === item.category;
                const toneBar =
                  item.critical > 0
                    ? 'bg-red-500'
                    : item.warning > 0
                      ? 'bg-amber-500'
                      : 'bg-emerald-500';
                return (
                  <button
                    key={item.category}
                    type="button"
                    onClick={() => {
                      setCategoryFilter((prev) =>
                        prev === item.category ? null : item.category
                      );
                      setActiveTab('clauses');
                    }}
                    aria-pressed={isActive}
                    className={`block w-full rounded-xl p-2 text-left transition-colors ${
                      isActive
                        ? 'bg-teal-50 ring-1 ring-teal-500/50 dark:bg-teal-950/40'
                        : 'hover:bg-stone-50 dark:hover:bg-zinc-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {item.category}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {item.critical > 0 ? `${item.critical} critical` : ''}
                        {item.critical > 0 && item.warning > 0 ? ' · ' : ''}
                        {item.warning > 0 ? `${item.warning} warning` : ''}
                        {item.critical === 0 && item.warning === 0
                          ? `${item.favorable} favorable`
                          : ''}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        style={{ width: `${item.percent}%` }}
                        className={`h-full rounded-full transition-[width] duration-500 ease-out ${toneBar}`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Compact Executive Summary Footer inside right deck */}
          <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {audit.executiveSummary}
            </p>
          </div>
        </div>
      </section>

      {/* Key Obligations Horizontal Strip */}
      {audit.keyObligations.length > 0 && (
        <section
          aria-label="Key obligations and figures"
          className="grid grid-cols-1 divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#15181e] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
        >
          {audit.keyObligations.map((item, idx) => (
            <div key={idx} className="p-4">
              <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">
                {item.label}
              </p>
              <p className="mt-1 font-mono text-base font-semibold text-zinc-900 dark:text-white tabular-nums">
                {item.value}
              </p>
              <p className="mt-0.5 text-xs text-stone-500 dark:text-zinc-400">
                {item.note}
              </p>
            </div>
          ))}
        </section>
      )}

      {/* Workspace Segmented Tabs */}
      <div className="border-b border-stone-200 dark:border-zinc-800 no-print">
        <div
          role="tablist"
          aria-label="Audit report sections"
          className="flex flex-wrap gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'clauses'}
            onClick={() => setActiveTab('clauses')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'clauses'
                ? 'border-teal-600 text-teal-700 dark:border-teal-400 dark:text-teal-400'
                : 'border-transparent text-stone-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            Clause Inspector ({audit.clauses.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'redline'}
            onClick={() => setActiveTab('redline')}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'redline'
                ? 'border-teal-600 text-teal-700 dark:border-teal-400 dark:text-teal-400'
                : 'border-transparent text-stone-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            <FileDiff className="h-4 w-4" aria-hidden="true" />
            <span>Redline Diff</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'missing'}
            onClick={() => setActiveTab('missing')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'missing'
                ? 'border-teal-600 text-teal-700 dark:border-teal-400 dark:text-teal-400'
                : 'border-transparent text-stone-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            Missing Safeguards ({audit.missingProtections.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'negotiate'}
            onClick={() => setActiveTab('negotiate')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'negotiate'
                ? 'border-teal-600 text-teal-700 dark:border-teal-400 dark:text-teal-400'
                : 'border-transparent text-stone-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            Negotiation Email ({selectedClauseIds.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'governance'}
            onClick={() => setActiveTab('governance')}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'governance'
                ? 'border-teal-600 text-teal-700 dark:border-teal-400 dark:text-teal-400'
                : 'border-transparent text-stone-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            <Cpu className="h-4 w-4" aria-hidden="true" />
            <span>
              Governance &amp; Trace
              {(audit.governanceLog?.length ?? 0) > 0
                ? ` (${audit.governanceLog?.length})`
                : ''}
            </span>
          </button>
        </div>
      </div>

      {/* TAB 1: Interactive Clause Inspector */}
      {activeTab === 'clauses' && (
        <section aria-label="Clause findings inspector" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between no-print">
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 self-start dark:bg-slate-800/80">
              {(
                [
                  { id: 'all', label: `All (${audit.clauses.length})` },
                  {
                    id: 'critical',
                    label: `Critical (${simulation.baseline.counts.critical})`,
                  },
                  {
                    id: 'warning',
                    label: `Warning (${simulation.baseline.counts.warning})`,
                  },
                  {
                    id: 'favorable',
                    label: `Favorable (${simulation.baseline.counts.favorable})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSeverityFilter(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    severityFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search clause findings"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search clauses or quotes..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {visibleClauses.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                No clauses match the current filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSeverityFilter('all');
                  setCategoryFilter(null);
                  setSearchQuery('');
                }}
                className="mt-3 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleClauses.map((clause) => {
                const effectiveSeverity =
                  clause.humanReview?.status === 'overridden' &&
                  clause.humanReview.overriddenSeverity
                    ? clause.humanReview.overriddenSeverity
                    : clause.severity;
                const isDismissed = clause.humanReview?.status === 'dismissed';
                const meta = severityMeta(effectiveSeverity);
                const SeverityIcon = meta.icon;
                const citationMeta = citationBadgeMeta(clause.citationStatus);
                const isSelectedForEmail = selectedClauseIds.includes(clause.id);
                const isResolved = resolvedClauseIds.includes(clause.id);
                const isCopied = copiedId === clause.id;
                const isEditingOverride = overrideClauseId === clause.id;

                return (
                  <article
                    key={clause.id}
                    className={`rounded-2xl border p-6 transition-colors duration-200 ${
                      isDismissed
                        ? 'border-stone-200 bg-stone-50/70 opacity-75 dark:border-zinc-800 dark:bg-[#15181e]/50'
                        : isResolved
                          ? 'border-emerald-300 bg-emerald-50/40 dark:border-emerald-900/70 dark:bg-emerald-950/20'
                          : 'border-stone-200 bg-white dark:border-zinc-800 dark:bg-[#15181e]'
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {isDismissed ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-slate-500 dark:text-slate-400">
                              <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Dismissed by Reviewer</span>
                            </span>
                          ) : isResolved ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Simulated Fixed</span>
                            </span>
                          ) : (
                            <span className={`inline-flex items-center gap-1 font-semibold ${meta.textClass}`}>
                              <SeverityIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>
                                {meta.label}
                                {clause.humanReview?.status === 'overridden'
                                  ? ' (Overridden)'
                                  : ''}
                              </span>
                            </span>
                          )}
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                          <span className="font-mono font-medium text-slate-600 dark:text-slate-400">
                            {clause.sectionRef}
                          </span>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {clause.category}
                          </span>
                          {citationMeta && (
                            <>
                              <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                              <span
                                title="Programmatic citation verification against source document text"
                                className={`inline-flex items-center gap-1 font-mono text-[11px] font-medium ${citationMeta.textClass}`}
                              >
                                <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span>{citationMeta.label}</span>
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="mt-1.5 font-display text-lg font-semibold text-slate-900 dark:text-white">
                          {clause.title}
                        </h3>
                      </div>

                      {effectiveSeverity !== 'favorable' && !isDismissed && (
                        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
                          <button
                            type="button"
                            aria-pressed={isResolved}
                            onClick={() => toggleClauseResolved(clause.id)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                              isResolved
                                ? 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                            }`}
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isResolved ? 'Fix Simulated' : 'Simulate Fix'}</span>
                          </button>

                          <button
                            type="button"
                            aria-pressed={isSelectedForEmail}
                            onClick={() => toggleClauseForNegotiation(clause.id)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                              isSelectedForEmail
                                ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500/60 dark:bg-teal-950/60 dark:text-teal-300'
                                : 'border-stone-300 bg-white text-zinc-700 hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
                            }`}
                          >
                            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isSelectedForEmail ? 'In Email' : 'Add to Email'}</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Verbatim Quote */}
                    <blockquote
                      className={`mt-4 rounded-lg bg-slate-50 px-4 py-3 font-mono text-xs leading-relaxed text-slate-700 dark:bg-slate-950/70 dark:text-slate-300 ${
                        isResolved || isDismissed ? 'line-through opacity-65' : ''
                      }`}
                    >
                      &ldquo;{clause.verbatimQuote}&rdquo;
                    </blockquote>

                    {/* Explanation & Impact */}
                    <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Plain-Language Breakdown
                        </p>
                        <p className="mt-1 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                          {clause.plainExplanation}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Practical Impact
                        </p>
                        <p className="mt-1 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                          {clause.financialOrLegalImpact}
                        </p>
                      </div>
                    </div>

                    {/* Suggested Counter-Clause */}
                    <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          Suggested Fairer Counter-Clause
                        </p>
                        <p className="mt-1 text-sm leading-relaxed text-slate-900 dark:text-slate-100">
                          {clause.suggestedCounterClause}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(clause.id, clause.suggestedCounterClause)}
                        aria-label={`Copy counter-clause for ${clause.title}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 no-print"
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Copy Wording</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Human-in-the-Loop Governance Action Strip */}
                    <div className="mt-4 border-t border-slate-100 pt-3.5 dark:border-slate-800 no-print">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2 text-slate-500 dark:text-slate-400">
                          <UserCheck className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            Human Governance:
                          </span>
                          {clause.humanReview && clause.humanReview.status !== 'pending' ? (
                            <span className="text-slate-600 dark:text-slate-300">
                              <strong className="uppercase">{clause.humanReview.status}</strong>
                              {clause.humanReview.reviewerNote
                                ? ` — ${clause.humanReview.reviewerNote}`
                                : ''}
                            </span>
                          ) : (
                            <span>Awaiting human sign-off</span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {isDismissed ? (
                            <button
                              type="button"
                              onClick={() => handleRestoreClause(clause)}
                              aria-label={`Restore finding ${clause.title}`}
                              className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400 whitespace-nowrap"
                            >
                              Restore Finding
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleGovernanceDecision(
                                    clause,
                                    'approved',
                                    undefined,
                                    'Human reviewer verified AI finding.'
                                  )
                                }
                                aria-label={`Approve AI finding ${clause.title}`}
                                className={`text-xs font-medium hover:underline whitespace-nowrap ${
                                  clause.humanReview?.status === 'approved'
                                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                    : 'text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {clause.humanReview?.status === 'approved' ? 'Approved' : 'Approve'}
                              </button>
                              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setOverrideClauseId(isEditingOverride ? null : clause.id);
                                  setOverrideSeverity(
                                    effectiveSeverity === 'critical' ? 'warning' : 'favorable'
                                  );
                                  setOverrideNote(clause.humanReview?.reviewerNote ?? '');
                                }}
                                aria-label={`Override severity for ${clause.title}`}
                                className="text-xs font-medium text-amber-700 hover:underline dark:text-amber-400 whitespace-nowrap"
                              >
                                Override Severity
                              </button>
                              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleGovernanceDecision(
                                    clause,
                                    'dismissed',
                                    undefined,
                                    'Reviewer dismissed finding as acceptable or waived.'
                                  )
                                }
                                aria-label={`Dismiss finding ${clause.title}`}
                                className="text-xs font-medium text-slate-500 hover:text-red-600 hover:underline dark:text-slate-400 dark:hover:text-red-400 whitespace-nowrap"
                              >
                                Dismiss
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {isEditingOverride && (
                        <div className="mt-3 flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/70 sm:flex-row sm:items-center">
                          <select
                            aria-label={`Select override severity for ${clause.title}`}
                            value={overrideSeverity}
                            onChange={(e) => setOverrideSeverity(e.target.value as ClauseSeverity)}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          >
                            <option value="critical">Critical Risk</option>
                            <option value="warning">Warning</option>
                            <option value="favorable">Favorable</option>
                          </select>
                          <input
                            type="text"
                            aria-label={`Reviewer note for ${clause.title}`}
                            value={overrideNote}
                            onChange={(e) => setOverrideNote(e.target.value)}
                            placeholder="Reason for overriding AI severity..."
                            className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                handleGovernanceDecision(
                                  clause,
                                  'overridden',
                                  overrideSeverity,
                                  overrideNote
                                )
                              }
                              className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 whitespace-nowrap"
                            >
                              Save Override
                            </button>
                            <button
                              type="button"
                              onClick={() => setOverrideClauseId(null)}
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 whitespace-nowrap"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: Live Document Redline & Diff Simulator */}
      {activeTab === 'redline' && (
        <RedlineDiffViewer
          audit={audit}
          resolvedClauseIds={resolvedClauseIds}
          onToggleResolved={toggleClauseResolved}
          onResetSimulation={() => setResolvedClauseIds([])}
        />
      )}

      {/* TAB 3: Missing Safeguards */}
      {activeTab === 'missing' && (
        <section aria-label="Missing protective clauses" className="space-y-4">
          {audit.missingProtections.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                No critical missing safeguards were flagged for this document.
              </p>
            </div>
          ) : (
            audit.missingProtections.map((item, idx) => {
              const key = `missing-${idx}`;
              const isCopied = copiedId === key;
              return (
                <article
                  key={key}
                  className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">
                        Missing Safeguard 0{idx + 1}
                      </p>
                      <h3 className="mt-1 font-display text-lg font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                        {item.reason}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(key, item.recommendedText)}
                      aria-label={`Copy recommended clause for ${item.title}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy Addition</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-800 dark:bg-slate-950/70 dark:text-slate-200">
                    &ldquo;{item.recommendedText}&rdquo;
                  </div>
                </article>
              );
            })
          )}
        </section>
      )}

      {/* TAB 4: Negotiation Email Composer */}
      {activeTab === 'negotiate' && (
        <section
          aria-label="Negotiation email composer"
          className="grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Clauses to Negotiate
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Toggle the provisions you want included in your counter-proposal email.
            </p>

            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {audit.clauses.map((clause) => {
                const checked = selectedClauseIds.includes(clause.id);
                const meta = severityMeta(clause.severity);
                return (
                  <label
                    key={clause.id}
                    className="flex cursor-pointer items-start gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleClauseForNegotiation(clause.id)}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-800"
                    />
                    <span className="min-w-0 text-xs">
                      <span className="block font-semibold text-slate-900 dark:text-slate-100">
                        {clause.title}
                      </span>
                      <span className="mt-0.5 block text-slate-500 dark:text-slate-400">
                        <span className={meta.textClass}>{meta.label}</span>
                        {' · '}
                        <span className="font-mono">{clause.sectionRef}</span>
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Counter-Proposal Draft
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tailored for {audit.counterpartyName}
                </p>
              </div>

              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                {(
                  [
                    { id: 'collaborative', label: 'Collaborative' },
                    { id: 'firm', label: 'Firm' },
                    { id: 'concise', label: 'Concise' },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => handleToneChange(option.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      tone === option.id
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="negotiation-subject"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Subject Line
              </label>
              <input
                id="negotiation-subject"
                type="text"
                value={emailSubject}
                onChange={(e) => setCustomSubject(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="negotiation-body"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Email Body
              </label>
              <textarea
                id="negotiation-body"
                rows={13}
                value={emailBody}
                onChange={(e) => setCustomBody(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm leading-relaxed text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            {refineError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                <span>{refineError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                disabled={isRefiningEmail}
                onClick={handleRefineWithAI}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                {isRefiningEmail ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600 dark:text-blue-400" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                )}
                <span>{isRefiningEmail ? 'Polishing Draft...' : 'Polish with AI'}</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadEmailTxt}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save .txt</span>
                </button>
                <button
                  type="button"
                  onClick={() => copyText('full-email', `Subject: ${emailSubject}\n\n${emailBody}`)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white hover:bg-teal-500 whitespace-nowrap"
                >
                  {copiedId === 'full-email' ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copied Email</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy Email</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 5: AI Governance, Privacy Firewall & 3-Stage Pipeline Trace */}
      {activeTab === 'governance' && <GovernanceTracePanel audit={audit} />}

          <LegalDisclaimer />
        </div>
      )}
    </div>
  );
}
