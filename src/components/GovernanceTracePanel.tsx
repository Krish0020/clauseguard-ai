import {
  CheckCircle2,
  Cpu,
  Download,
  History,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { AuditReport } from '../types/audit';
import { COMPLIANCE_JURISDICTIONS } from '../utils/securityAndGovernance';

interface GovernanceTracePanelProps {
  audit: AuditReport;
}

export function GovernanceTracePanel({ audit }: GovernanceTracePanelProps) {
  const trace = audit.pipelineTrace ?? [];
  const security = audit.securityReport;
  const grounding = audit.groundingSummary;
  const governanceLog = audit.governanceLog ?? [];
  const jurisdictionConfig = audit.jurisdiction
    ? COMPLIANCE_JURISDICTIONS[audit.jurisdiction]
    : COMPLIANCE_JURISDICTIONS.india_labor_contract;

  const totalDurationMs = trace.reduce((sum, stage) => sum + stage.durationMs, 0);

  const handleDownloadGovernanceJson = () => {
    const payload = {
      auditId: audit.id,
      documentTitle: audit.documentTitle,
      complianceFramework: jurisdictionConfig.label,
      exportedAt: new Date().toISOString(),
      groundingSummary: grounding ?? null,
      securityFirewall: security ?? null,
      pipelineTrace: trace,
      humanGovernanceAuditTrail: governanceLog,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${audit.documentTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-governance-log.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-label="AI governance, security firewall and pipeline trace" className="space-y-6">
      {/*
        Honest coverage banner. PDF and image uploads bypass Stage 1 entirely: their bytes
        go straight to the model, so nothing is redacted or screened. Without this banner a
        user sees "0 PII redacted / 0 injection alerts" and reads it as a clean scan.
      */}
      {security?.scanCoverage === 'binary_unscanned' && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/30"
        >
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
            aria-hidden="true"
          />
          <div>
            <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
              Stage 1 did not scan this document
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-amber-800 dark:text-amber-300/90">
              It was uploaded as a PDF or image, so PII redaction and prompt-injection
              screening never read its contents — those checks only run on text input. The
              counters below are therefore zero because nothing was inspected, not because
              the document is clean. Paste the text instead for a full Stage 1 scan.
            </p>
          </div>
        </div>
      )}

      {/* 1. 3-Stage Agentic Orchestration Pipeline Trace */}
      <div className="rounded-2xl border border-stone-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#15181e]">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
                3-Stage Agentic Pipeline Trace
              </h2>
            </div>
            <p className="mt-1 text-xs text-stone-500 dark:text-zinc-400">
              Compliance Profile: {jurisdictionConfig.label} · Total measured execution:{' '}
              <span className="font-mono font-medium text-zinc-700 dark:text-zinc-200 tabular-nums">
                {totalDurationMs} ms
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadGovernanceJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export Governance JSON</span>
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {trace.map((stage) => {
            const isWarn = stage.status === 'warning';
            return (
              <div
                key={stage.stageNumber}
                className="flex flex-col justify-between rounded-xl border border-stone-200 bg-stone-50/70 p-4 dark:border-zinc-800 dark:bg-[#0e1013]/70"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-teal-600 dark:text-teal-400">
                      STAGE 0{stage.stageNumber}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {stage.durationMs} ms
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {stage.agentName}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {stage.summary}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-200 pt-3 text-[11px] dark:border-slate-800">
                  <span className="font-mono text-slate-600 dark:text-slate-400 truncate">
                    {stage.metrics}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-semibold shrink-0 ${
                      isWarn
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {isWarn ? (
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{isWarn ? 'Flagged' : 'Passed'}</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Privacy Firewall + Citation Grounding Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Privacy & Prompt Injection Firewall */}
        <div className="rounded-2xl border border-stone-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#15181e] lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
                Privacy &amp; Digital Trust Firewall
              </h2>
            </div>
            <span className="font-mono text-xs text-stone-500 dark:text-zinc-400 tabular-nums">
              {security?.piiRedactionEnabled ? 'PII Masking ON' : 'PII Masking OFF'}
            </span>
          </div>

          {security && security.redactedEntities.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-500 dark:border-zinc-800 dark:text-zinc-400">
                    <th className="py-2 pr-3 font-medium">Entity Type</th>
                    <th className="py-2 px-3 font-medium">Masked Sample</th>
                    <th className="py-2 px-3 font-medium">Token</th>
                    <th className="py-2 pl-3 text-right font-medium">Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-zinc-800/80">
                  {security.redactedEntities.map((entity) => (
                    <tr key={entity.type}>
                      <td className="py-2.5 pr-3 font-medium text-zinc-800 dark:text-zinc-200">
                        {entity.label}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-stone-600 dark:text-zinc-400">
                        {entity.maskedSample}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-teal-600 dark:text-teal-400">
                        {entity.placeholder}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {entity.count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              No personal identifiers (email, phone, PAN, Aadhaar, SSN, bank/UPI IDs) were detected in this agreement text.
            </p>
          )}

          <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Prompt-Injection Defense
            </p>
            {security?.promptInjectionDetected ? (
              <ul className="mt-2 space-y-2">
                {security.injectionAlerts.map((alert) => (
                  <li
                    key={alert.id}
                    className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs dark:border-amber-900/60 dark:bg-amber-950/30"
                  >
                    <p className="font-semibold text-amber-800 dark:text-amber-300">
                      {alert.patternLabel}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-amber-900 dark:text-amber-200">
                      &ldquo;{alert.matchedExcerpt}&rdquo;
                    </p>
                    <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                      Mitigation: {alert.mitigation}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
                Zero adversarial prompt-override or risk-suppression directives detected.
              </p>
            )}
          </div>
        </div>

        {/* AI Citation Grounding Assurance */}
        <div className="rounded-2xl border border-stone-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#15181e] lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
              AI Assurance &amp; Citation Grounding
            </h2>
            {grounding && grounding.mode === 'text_verified' && (
              <span className="font-mono text-sm font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {grounding.faithfulnessScore}% Faithfulness
              </span>
            )}
          </div>

          <p className="text-xs leading-relaxed text-stone-600 dark:text-zinc-400">
            Every AI-extracted quote is programmatically cross-checked against the source contract text to catch hallucinations before legal review.
          </p>

          {grounding && grounding.mode === 'text_verified' ? (
            <div className="grid grid-cols-3 divide-x divide-stone-200 rounded-xl border border-stone-200 bg-stone-50/70 py-4 text-center dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#0e1013]/70">
              <div>
                <p className="font-mono text-xl font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {grounding.exactCount}
                </p>
                <p className="mt-0.5 text-[11px] text-stone-500 dark:text-zinc-400">
                  Exact Verified
                </p>
              </div>
              <div>
                <p className="font-mono text-xl font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                  {grounding.partialCount}
                </p>
                <p className="mt-0.5 text-[11px] text-stone-500 dark:text-zinc-400">
                  Partial Match
                </p>
              </div>
              <div>
                <p className="font-mono text-xl font-semibold text-red-600 dark:text-red-400 tabular-nums">
                  {grounding.unverifiedCount}
                </p>
                <p className="mt-0.5 text-[11px] text-stone-500 dark:text-zinc-400">
                  Unverified
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 text-xs text-stone-600 dark:border-zinc-800 dark:bg-[#0e1013]/70 dark:text-zinc-300">
              Binary PDF / scanned image upload — automated character-level quote matching is unavailable without extracted plain text. Use the human review controls in the Clause Inspector to verify each finding manually.
            </div>
          )}

          <div className="border-t border-stone-200 pt-3 dark:border-zinc-800">
            <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Compliance Focus Rules Applied
            </p>
            <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-zinc-400">
              {jurisdictionConfig.focusSummary}
            </p>
          </div>
        </div>
      </div>

      {/* 3. Human-in-the-Loop Governance Audit Trail */}
      <div className="rounded-2xl border border-stone-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#15181e]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
              Human-in-the-Loop Governance Audit Trail
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {governanceLog.length} {governanceLog.length === 1 ? 'decision' : 'decisions'} logged
          </span>
        </div>

        {governanceLog.length === 0 ? (
          <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            No human review overrides logged yet. Open the <span className="font-semibold text-slate-700 dark:text-slate-200">Clause Inspector</span> tab to Approve, Override Severity, or Dismiss any AI finding — every human decision is recorded here with a timestamp for accountability.
          </p>
        ) : (
          <ol className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
            {governanceLog.map((entry) => (
              <li key={entry.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`font-mono font-semibold uppercase ${
                        entry.action === 'approved'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : entry.action === 'overridden'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {entry.action}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {entry.clauseTitle}
                    </span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      ({entry.sectionRef})
                    </span>
                    {entry.newSeverity && (
                      <>
                        <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                        <span className="font-mono text-slate-600 dark:text-slate-300">
                          {entry.previousSeverity} → {entry.newSeverity}
                        </span>
                      </>
                    )}
                  </div>
                  <time className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {new Date(entry.timestamp).toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </time>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  {entry.note}
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
