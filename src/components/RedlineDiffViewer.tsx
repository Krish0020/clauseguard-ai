import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import type { AuditReport, ClauseFinding, ClauseSeverity } from '../types/audit';
import { segmentDocumentWithHighlights } from '../utils/riskEngine';

interface RedlineDiffViewerProps {
  audit: AuditReport;
  resolvedClauseIds: string[];
  onToggleResolved: (clauseId: string) => void;
  onResetSimulation: () => void;
}

function highlightClassFor(severity: ClauseSeverity, isActive: boolean, isResolved: boolean): string {
  if (isResolved) {
    return isActive
      ? 'bg-emerald-500/30 text-emerald-950 dark:text-emerald-100 ring-2 ring-emerald-500'
      : 'bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-500/25';
  }
  if (severity === 'critical') {
    return isActive
      ? 'bg-red-500/30 text-red-950 dark:text-red-100 ring-2 ring-red-500'
      : 'bg-red-500/15 text-red-900 dark:text-red-200 hover:bg-red-500/25';
  }
  if (severity === 'warning') {
    return isActive
      ? 'bg-amber-500/30 text-amber-950 dark:text-amber-100 ring-2 ring-amber-500'
      : 'bg-amber-500/15 text-amber-900 dark:text-amber-200 hover:bg-amber-500/25';
  }
  return isActive
    ? 'bg-emerald-500/25 text-emerald-950 dark:text-emerald-100 ring-2 ring-emerald-500'
    : 'bg-emerald-500/10 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-500/20';
}

export function RedlineDiffViewer({
  audit,
  resolvedClauseIds,
  onToggleResolved,
  onResetSimulation,
}: RedlineDiffViewerProps) {
  const [activeClauseId, setActiveClauseId] = useState<string>(
    audit.clauses[0]?.id ?? ''
  );
  const [copied, setCopied] = useState(false);

  const activeClause: ClauseFinding | undefined =
    audit.clauses.find((c) => c.id === activeClauseId) ?? audit.clauses[0];

  const documentBodyText = useMemo(() => {
    if (audit.fullText && audit.fullText.trim().length > 0) {
      return audit.fullText;
    }
    return audit.clauses
      .map((c) => `${c.sectionRef.toUpperCase()} — ${c.title}\n${c.verbatimQuote}`)
      .join('\n\n');
  }, [audit.fullText, audit.clauses]);

  const segments = useMemo(
    () => segmentDocumentWithHighlights(documentBodyText, audit.clauses),
    [documentBodyText, audit.clauses]
  );

  const isResolved = activeClause
    ? resolvedClauseIds.includes(activeClause.id)
    : false;

  const copyCounter = async () => {
    if (!activeClause) return;
    try {
      await navigator.clipboard.writeText(activeClause.suggestedCounterClause);
    } catch {
      // fallback ignored
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Interactive Highlighted Agreement Document */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Interactive Document Redline
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any highlighted excerpt to inspect its Before / After revision.
            </p>
          </div>
          {resolvedClauseIds.length > 0 && (
            <button
              type="button"
              onClick={onResetSimulation}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Simulation</span>
            </button>
          )}
        </div>

        <div className="mt-4 max-h-[520px] overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-5 font-mono text-xs leading-7 text-slate-700 whitespace-pre-wrap dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-300">
          {segments.map((seg, idx) => {
            if (!seg.clauseId || !seg.severity) {
              return <span key={idx}>{seg.text}</span>;
            }
            const segResolved = resolvedClauseIds.includes(seg.clauseId);
            const segActive = activeClause?.id === seg.clauseId;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveClauseId(seg.clauseId!)}
                className={`inline rounded px-1 py-0.5 text-left transition-colors cursor-pointer ${highlightClassFor(
                  seg.severity,
                  segActive,
                  segResolved
                )}`}
              >
                {seg.text}
              </button>
            );
          })}
        </div>

        {/* Quick Clause Selector Bar under document */}
        <div className="mt-4 flex flex-wrap gap-2">
          {audit.clauses.map((clause) => {
            const active = activeClause?.id === clause.id;
            const resolved = resolvedClauseIds.includes(clause.id);
            return (
              <button
                key={clause.id}
                type="button"
                onClick={() => setActiveClauseId(clause.id)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                <span className="font-mono">{clause.sectionRef}</span>
                {resolved ? ' · Fixed' : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Before vs. After Clause Diff & What-If Simulator Control */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
        {activeClause ? (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  {activeClause.sectionRef} · {activeClause.category}
                </p>
                <h3 className="mt-1 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {activeClause.title}
                </h3>
              </div>
              {activeClause.severity === 'critical' ? (
                <ShieldAlert className="h-5 w-5 text-red-500 shrink-0" aria-hidden="true" />
              ) : activeClause.severity === 'warning' ? (
                <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" aria-hidden="true" />
              )}
            </div>

            {/* Before: Risky Verbatim Text */}
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-red-700 dark:text-red-400">
                Original Draft Language
              </p>
              <div className="rounded-lg border border-red-200 bg-red-50/70 p-3.5 text-xs leading-relaxed text-red-950 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
                <span className={isResolved ? 'line-through opacity-70' : ''}>
                  &ldquo;{activeClause.verbatimQuote}&rdquo;
                </span>
              </div>
            </div>

            {/* After: Fairer Suggested Counter-Clause */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Proposed Redline Replacement
                </p>
                <button
                  type="button"
                  onClick={copyCounter}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs leading-relaxed text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
                &ldquo;{activeClause.suggestedCounterClause}&rdquo;
              </div>
            </div>

            {/* Why this matters */}
            <div className="border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
              <p className="font-semibold text-slate-800 dark:text-slate-100">
                Impact if left unchanged
              </p>
              <p className="mt-1">{activeClause.financialOrLegalImpact}</p>
            </div>

            {/* Interactive What-If Risk Toggle */}
            {activeClause.severity !== 'favorable' && (
              <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  aria-pressed={isResolved}
                  onClick={() => onToggleResolved(activeClause.id)}
                  className={`flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    isResolved
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isResolved
                      ? 'Fix Applied in Risk Simulation (Click to Undo)'
                      : 'Simulate Accepting This Counter-Clause'}
                  </span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Select a highlighted clause to inspect its redline diff.
          </p>
        )}
      </div>
    </div>
  );
}
