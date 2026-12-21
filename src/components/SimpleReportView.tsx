import { useMemo, useState, type PointerEvent } from 'react';
import { LegalDisclaimer } from './LegalDisclaimer';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Mail,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Wand2,
} from 'lucide-react';
import type {
  AuditReport,
  ClauseFinding,
  NegotiationTone,
} from '../types/audit';
import {
  buildNegotiationEmail,
  calculateSimulatedRisk,
} from '../utils/riskEngine';
import { getEffectiveGovernedClauses } from '../utils/securityAndGovernance';
import { ContractXRayFolio } from './ContractXRayFolio';
import { RiskGauge } from './RiskGauge';

interface SimpleReportViewProps {
  audit: AuditReport;
  resolvedClauseIds: string[];
  onToggleResolved: (clauseId: string) => void;
  onFixAllRisky: () => void;
  onResetFixes: () => void;
  onSwitchToPro: () => void;
}

function simpleSeverityLabel(severity: ClauseFinding['severity']) {
  if (severity === 'critical') {
    return {
      label: 'Big Red Flag',
      textClass: 'text-red-600 dark:text-red-400',
      icon: ShieldAlert,
    };
  }
  if (severity === 'warning') {
    return {
      label: 'Worth Clarifying',
      textClass: 'text-amber-600 dark:text-amber-400',
      icon: AlertTriangle,
    };
  }
  return {
    label: 'Good Term',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    icon: CheckCircle2,
  };
}

function updateSpotlight(e: PointerEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
}

export function SimpleReportView({
  audit,
  resolvedClauseIds,
  onToggleResolved,
  onFixAllRisky,
  onResetFixes,
  onSwitchToPro,
}: SimpleReportViewProps) {
  const [expandedQuotes, setExpandedQuotes] = useState<Record<string, boolean>>({});
  const [tone, setTone] = useState<NegotiationTone>('collaborative');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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

  const riskyClauses = useMemo(
    () => effectiveClauses.filter((c) => c.severity !== 'favorable'),
    [effectiveClauses]
  );

  const goodClauses = useMemo(
    () => effectiveClauses.filter((c) => c.severity === 'favorable'),
    [effectiveClauses]
  );

  const allRiskyFixed =
    riskyClauses.length > 0 &&
    riskyClauses.every((c) => resolvedClauseIds.includes(c.id));

  // Reply email automatically uses toggled fixes (or all risky clauses if none toggled yet)
  const replyClauseIds =
    resolvedClauseIds.length > 0
      ? resolvedClauseIds
      : riskyClauses.map((c) => c.id);

  const replyDraft = useMemo(
    () => buildNegotiationEmail(audit, replyClauseIds, tone),
    [audit, replyClauseIds, tone]
  );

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

  const remainingRedFlags = simulation.simulated.counts.critical;
  const remainingWarnings = simulation.simulated.counts.warning;

  const ambientGlowClass =
    displayVerdictLevel === 'safe'
      ? 'bg-emerald-500/14 dark:bg-emerald-500/16'
      : displayVerdictLevel === 'negotiate'
        ? 'bg-amber-500/14 dark:bg-amber-500/14'
        : 'bg-red-500/12 dark:bg-red-500/15';

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 1800);
  };

  const toggleQuote = (id: string) => {
    setExpandedQuotes((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-10 animate-fade-slide-up">
      {/* 1. Editorial Legal Atelier Hero Stage + Interactive Contract X-Ray Folio */}
      <section
        aria-label="Contract X-Ray and sign-readiness verdict"
        onPointerMove={updateSpotlight}
        className="spotlight-surface relative overflow-hidden rounded-3xl border border-stone-200/90 bg-white dark:border-zinc-800/90 dark:bg-[#11141b]"
      >
        {/* Subtle Architectural Drafting Grid + Reactive Atmospheric Wash */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-atelier-grid opacity-75"
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -right-16 top-1/2 h-[380px] w-[380px] -translate-y-1/2 rounded-full blur-3xl transition-colors duration-700 ${ambientGlowClass}`}
        />

        <div className="relative z-10 grid grid-cols-1 gap-8 p-6 sm:p-9 lg:grid-cols-12 lg:items-center">
          {/* Left: Expressive Editorial Verdict, Live Risk Dial & 1-Click Action */}
          <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
            <div>
              <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                Before You Sign · Plain-English Verdict
              </p>

              <h2 className="mt-2.5 font-display text-3xl font-medium tracking-tight text-zinc-900 dark:text-white sm:text-[2.35rem] leading-[1.12]">
                {displayVerdictLevel === 'safe' ? (
                  <>
                    Looking much safer —{' '}
                    <em className="italic font-medium text-emerald-700 dark:text-emerald-400">
                      ready to send
                    </em>{' '}
                    these updates.
                  </>
                ) : remainingRedFlags > 0 ? (
                  <>
                    Hold on —{' '}
                    <em className="italic font-medium text-red-600 dark:text-red-400">
                      {remainingRedFlags} big red flag
                      {remainingRedFlags === 1 ? '' : 's'}
                    </em>{' '}
                    hidden in this agreement.
                  </>
                ) : (
                  <>
                    <em className="italic font-medium text-amber-600 dark:text-amber-400">
                      {remainingWarnings} clause
                      {remainingWarnings === 1 ? '' : 's'}
                    </em>{' '}
                    worth clarifying before you sign.
                  </>
                )}
              </h2>
            </div>

            {/* Clean Integrated Risk Gauge + Summary Strip */}
            <div className="flex flex-col gap-5 border-y border-stone-200/80 py-5 dark:border-zinc-800/80 sm:flex-row sm:items-center">
              <div className="shrink-0 flex justify-center sm:justify-start">
                <RiskGauge
                  score={displayScore}
                  baselineScore={audit.riskScore}
                  verdictLevel={displayVerdictLevel}
                  verdictLabel={displayVerdictLabel}
                  pointsReduced={simulation.pointsReduced}
                  resolvedCount={simulation.resolvedCount}
                  compact
                />
              </div>
              <p className="text-sm leading-relaxed text-stone-600 dark:text-zinc-300">
                {audit.executiveSummary}
              </p>
            </div>

            {/* Primary CTA & Quiet Navigation */}
            <div className="flex flex-wrap items-center gap-3">
              {!allRiskyFixed ? (
                <button
                  type="button"
                  onClick={onFixAllRisky}
                  className="cta-sheen inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 active:scale-[0.98] transition-all duration-150 whitespace-nowrap"
                >
                  <Wand2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Simulate Fixing All {riskyClauses.length} Risks</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onResetFixes}
                  className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-800 hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Reset Simulation</span>
                </button>
              )}

              <a
                href="#simple-reply-composer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300/90 bg-white/80 px-4 py-2.5 text-sm font-medium text-zinc-800 hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900/80 dark:text-zinc-200 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
              >
                <Mail className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                <span>Jump to Polite Reply</span>
                <ArrowDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Right: Interactive Layered Contract X-Ray Folio */}
          <div className="lg:col-span-6">
            <ContractXRayFolio
              documentTitle={audit.documentTitle}
              counterpartyName={audit.counterpartyName}
              clauses={effectiveClauses}
              resolvedClauseIds={resolvedClauseIds}
              verdictLevel={displayVerdictLevel}
              onToggleResolved={onToggleResolved}
            />
          </div>
        </div>
      </section>

      {/* 2. Open Architectural Ledger Strip (Breaks Boxed SaaS Monotony) */}
      {audit.keyObligations.length > 0 && (
        <section
          aria-label="Important numbers to notice"
          className="grid grid-cols-1 gap-y-6 border-y border-stone-200/90 py-6 dark:border-zinc-800 sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-4 lg:divide-x lg:divide-stone-200/80 lg:gap-x-0 dark:lg:divide-zinc-800"
        >
          {audit.keyObligations.map((item, idx) => (
            <div key={idx} className="lg:px-6 lg:first:pl-1 lg:last:pr-1">
              <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">
                {item.label}
              </p>
              <p className="mt-1.5 font-display text-2xl font-medium tracking-tight text-zinc-900 dark:text-white tabular-nums">
                {item.value}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-stone-500 dark:text-zinc-400">
                {item.note}
              </p>
            </div>
          ))}
        </section>
      )}

      {/* 3. Editorial Clause Folios (Interactive Before → After Morph) */}
      <section aria-label="Key points to negotiate" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
              Clause-by-Clause Breakdown
            </p>
            <h2 className="mt-1 font-display text-2xl font-medium tracking-tight text-zinc-900 dark:text-white">
              What You Should Negotiate ({riskyClauses.length})
            </h2>
            <p className="mt-1 text-xs text-stone-500 dark:text-zinc-400">
              Flip any switch to preview the safer rewrite and add it straight into your reply email.
            </p>
          </div>
          {audit.securityReport && audit.securityReport.totalPiiRedacted > 0 && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {audit.securityReport.totalPiiRedacted} personal detail
                {audit.securityReport.totalPiiRedacted === 1 ? '' : 's'} auto-protected
              </span>
            </span>
          )}
        </div>

        <div className="space-y-4">
          {riskyClauses.map((clause, idx) => {
            const isFixed = resolvedClauseIds.includes(clause.id);
            const meta = simpleSeverityLabel(clause.severity);
            const SeverityIcon = meta.icon;
            const quoteOpen = Boolean(expandedQuotes[clause.id]);
            const staggerClass = idx < 5 ? `stagger-${idx + 1}` : '';
            const editorialNumber = String(idx + 1).padStart(2, '0');

            return (
              <article
                key={clause.id}
                onPointerMove={updateSpotlight}
                className={`spotlight-surface card-kinetic rounded-2xl border p-6 animate-fade-slide-up ${staggerClass} ${
                  isFixed
                    ? 'border-emerald-300/90 bg-emerald-50/50 dark:border-emerald-800/80 dark:bg-emerald-950/20'
                    : 'border-stone-200/90 bg-white hover:border-stone-300 dark:border-zinc-800/90 dark:bg-[#11141b] dark:hover:border-zinc-700'
                }`}
              >
                <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-start">
                  {/* Editorial Index Numeral */}
                  <span
                    aria-hidden="true"
                    className={`hidden sm:block font-display text-2xl font-medium leading-none pt-0.5 tabular-nums transition-colors ${
                      isFixed
                        ? 'text-emerald-600/70 dark:text-emerald-400/70'
                        : 'text-stone-300 dark:text-zinc-700'
                    }`}
                  >
                    {editorialNumber}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {isFixed ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Fix Selected — Added to Reply</span>
                            </span>
                          ) : (
                            <span className={`inline-flex items-center gap-1 font-semibold ${meta.textClass}`}>
                              <SeverityIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>{meta.label}</span>
                            </span>
                          )}
                          <span className="text-stone-300 dark:text-zinc-700" aria-hidden="true">·</span>
                          <span className="text-stone-500 dark:text-zinc-400">
                            {clause.category}
                          </span>
                          <span className="text-stone-300 dark:text-zinc-700" aria-hidden="true">·</span>
                          <span className="font-mono text-[11px] text-stone-400 dark:text-zinc-500">
                            {clause.sectionRef}
                          </span>
                        </div>

                        <h3 className="mt-1.5 font-display text-xl font-medium tracking-tight text-zinc-900 dark:text-white">
                          {clause.title}
                        </h3>
                      </div>

                      {/* Tactile Toggle Switch */}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isFixed}
                        aria-label={`Ask to fix ${clause.title}`}
                        onClick={() => onToggleResolved(clause.id)}
                        className="inline-flex items-center gap-2.5 self-start rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>{isFixed ? 'Fix Turned On' : 'Ask to Fix This'}</span>
                        <span
                          aria-hidden="true"
                          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 ${
                            isFixed ? 'bg-emerald-600' : 'bg-stone-300 dark:bg-zinc-700'
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                              isFixed ? 'translate-x-4.5' : 'translate-x-1'
                            }`}
                          />
                        </span>
                      </button>
                    </div>

                    {/* Interactive Before → After Morph Body */}
                    {isFixed ? (
                      <div className="mt-4 space-y-3 animate-soft-scale">
                        <p className="text-xs leading-relaxed text-stone-500 line-through decoration-red-400/70 dark:text-zinc-500">
                          {clause.plainExplanation}
                        </p>
                        <div className="rounded-xl border border-emerald-200/80 bg-white/95 p-4 dark:border-emerald-900/70 dark:bg-[#0d1218]">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                              Fairer Replacement to Request
                            </p>
                            <button
                              type="button"
                              onClick={() => copyText(clause.id, clause.suggestedCounterClause)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
                            >
                              {copiedKey === clause.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Copy wording</span>
                                </>
                              )}
                            </button>
                          </div>
                          <p className="mt-1.5 text-sm leading-relaxed text-zinc-900 dark:text-zinc-100">
                            {clause.suggestedCounterClause}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2">
                        <div>
                          <p className="text-xs font-semibold text-stone-500 dark:text-zinc-400">
                            In Simple Words
                          </p>
                          <p className="mt-1 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
                            {clause.plainExplanation}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-stone-500 dark:text-zinc-400">
                            How It Affects You
                          </p>
                          <p className="mt-1 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
                            {clause.financialOrLegalImpact}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Collapsible Original Legal Quote */}
                    <div className="mt-4 border-t border-stone-200/75 pt-3 dark:border-zinc-800/80">
                      <button
                        type="button"
                        aria-expanded={quoteOpen}
                        onClick={() => toggleQuote(clause.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200 transition-colors"
                      >
                        {quoteOpen ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {quoteOpen
                            ? 'Hide original contract wording'
                            : `See original wording (${clause.sectionRef})`}
                        </span>
                      </button>

                      {quoteOpen && (
                        <blockquote className="mt-2.5 rounded-xl bg-stone-100/80 px-4 py-3 font-mono text-xs leading-relaxed text-stone-700 dark:bg-zinc-950/80 dark:text-zinc-300 animate-soft-scale">
                          &ldquo;{clause.verbatimQuote}&rdquo;
                        </blockquote>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Good Terms (Quiet Positive Editorial Strip) */}
      {goodClauses.length > 0 && (
        <section
          aria-label="Fair terms already included"
          className="border-t border-stone-200/90 pt-6 dark:border-zinc-800"
        >
          <h2 className="font-display text-lg font-medium text-zinc-900 dark:text-white">
            What Looks Good Already ({goodClauses.length})
          </h2>
          <div className="mt-3 divide-y divide-stone-200/70 dark:divide-zinc-800/80">
            {goodClauses.map((clause) => (
              <div key={clause.id} className="py-3 first:pt-1 last:pb-0">
                <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{clause.title}</span>
                </p>
                <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-zinc-300">
                  {clause.plainExplanation}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. 1-Click Polite Reply Stationery Composer */}
      <section
        id="simple-reply-composer"
        aria-label="Ready-to-send counter-proposal reply"
        className="rounded-3xl border border-stone-200/90 bg-white p-6 sm:p-8 dark:border-zinc-800/90 dark:bg-[#11141b] space-y-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
              Instant Counter-Proposal
            </p>
            <h2 className="mt-1 font-display text-2xl font-medium tracking-tight text-zinc-900 dark:text-white">
              Ready-to-Send Reply to {audit.counterpartyName}
            </h2>
            <p className="mt-1 text-xs text-stone-500 dark:text-zinc-400">
              Includes {replyClauseIds.length} requested update
              {replyClauseIds.length === 1 ? '' : 's'}. Pick your tone and copy in one click.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 rounded-xl bg-stone-100 p-1 self-start dark:bg-zinc-900">
            {(
              [
                { id: 'collaborative', label: 'Polite' },
                { id: 'firm', label: 'Direct' },
                { id: 'concise', label: 'Short' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTone(opt.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tone === opt.id
                    ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-white'
                    : 'text-stone-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200/80 bg-[#f9f7f2] p-5 dark:border-zinc-800 dark:bg-[#0c0f14] space-y-2.5">
          <p className="text-xs font-semibold text-stone-500 dark:text-zinc-400">
            Subject: <span className="text-zinc-900 dark:text-zinc-100">{replyDraft.subject}</span>
          </p>
          <pre className="max-h-64 overflow-y-auto font-sans text-sm leading-relaxed whitespace-pre-wrap text-zinc-800 dark:text-zinc-200">
            {replyDraft.body}
          </pre>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onSwitchToPro}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-teal-700 dark:text-zinc-400 dark:hover:text-teal-400 transition-colors"
          >
            <span>Need Redline Diff, AI Governance or Pipeline Trace? Open Pro Studio</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() =>
              copyText('simple-reply', `Subject: ${replyDraft.subject}\n\n${replyDraft.body}`)
            }
            className="cta-sheen inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 active:scale-[0.99] transition-all duration-150 whitespace-nowrap"
          >
            {copiedKey === 'simple-reply' ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Copied to Clipboard!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Copy Ready-to-Send Email</span>
              </>
            )}
          </button>
        </div>
      </section>

      <LegalDisclaimer />
    </div>
  );
}
