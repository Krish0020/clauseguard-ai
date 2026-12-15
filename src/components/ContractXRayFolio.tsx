import { useMemo, useState, type PointerEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { ClauseFinding, VerdictLevel } from '../types/audit';
import { buildXRayFolioSummary } from '../utils/xrayFolio';

interface ContractXRayFolioProps {
  documentTitle: string;
  counterpartyName: string;
  clauses: ClauseFinding[];
  resolvedClauseIds: string[];
  verdictLevel: VerdictLevel;
  onToggleResolved: (clauseId: string) => void;
}

export function ContractXRayFolio({
  documentTitle,
  counterpartyName,
  clauses,
  resolvedClauseIds,
  verdictLevel,
  onToggleResolved,
}: ContractXRayFolioProps) {
  const summary = useMemo(
    () => buildXRayFolioSummary(clauses, resolvedClauseIds, verdictLevel),
    [clauses, resolvedClauseIds, verdictLevel]
  );

  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const focusedRow =
    summary.rows.find((r) => r.id === focusedId) ?? summary.rows[0] ?? null;

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    // Ultra-subtle tactile paper micro-tilt (±2.2 deg max — architectural, never gimmicky)
    setTilt({
      rx: Number((-ny * 4.2).toFixed(2)),
      ry: Number((nx * 4.8).toFixed(2)),
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  const beamToneClass =
    verdictLevel === 'safe'
      ? 'from-transparent via-emerald-400/55 to-transparent dark:via-emerald-400/40'
      : verdictLevel === 'negotiate'
        ? 'from-transparent via-amber-400/50 to-transparent dark:via-amber-400/35'
        : 'from-transparent via-red-400/50 to-transparent dark:via-red-400/35';

  const beamLineClass =
    verdictLevel === 'safe'
      ? 'bg-emerald-500/70'
      : verdictLevel === 'negotiate'
        ? 'bg-amber-500/70'
        : 'bg-red-500/70';

  return (
    <div
      data-testid="contract-xray-folio"
      data-sealed={summary.isSealedSafe ? 'true' : 'false'}
      data-protection={summary.protectionPercent}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative flex h-full w-full items-center justify-center py-2 [perspective:1100px]"
    >
      {/* Layered Physical Paper Stack (back sheets for quiet spatial depth) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 bottom-1 top-6 rounded-2xl border border-stone-300/70 bg-stone-100/80 dark:border-zinc-800/70 dark:bg-zinc-900/50 transition-transform duration-500 ease-out"
        style={{
          transform: `rotateZ(-2.1deg) translateY(8px)`,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-3 bottom-2 top-4 rounded-2xl border border-stone-300/80 bg-[#f6f3ec] dark:border-zinc-800 dark:bg-[#13161d] transition-transform duration-500 ease-out"
        style={{
          transform: `rotateZ(1.2deg) translateY(4px)`,
        }}
      />

      {/* Primary Interactive X-Ray Contract Folio */}
      <div
        className="relative w-full overflow-hidden rounded-2xl border border-stone-300/90 bg-[#fcfbf8] shadow-[0_18px_50px_-24px_rgba(15,23,42,0.28)] dark:border-zinc-700/80 dark:bg-[#141820] dark:shadow-[0_24px_60px_-24px_rgba(0,0,0,0.75)] transition-transform duration-300 ease-out will-change-transform"
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        }}
      >
        {/* Silky Optical X-Ray Scan Beam */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-20 animate-xray-beam"
        >
          <div className={`h-px w-full ${beamLineClass}`} />
          <div className={`h-full w-full bg-gradient-to-b ${beamToneClass} opacity-45`} />
        </div>

        {/* Folio Document Masthead */}
        <div className="border-b border-stone-200/90 px-5 py-4 dark:border-zinc-800">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-medium text-teal-700 dark:text-teal-400">
                Live Clause X-Ray
              </p>
              <p className="mt-0.5 truncate font-display text-base font-medium text-zinc-900 dark:text-white">
                {documentTitle}
              </p>
            </div>

            {summary.isSealedSafe ? (
              <div
                aria-label="Contract terms balanced and ready to sign"
                className="shrink-0 animate-seal-stamp rounded-lg border border-emerald-600/80 bg-emerald-50 px-2.5 py-1 text-center text-emerald-800 dark:border-emerald-400/80 dark:bg-emerald-950/90 dark:text-emerald-300"
              >
                <p className="font-mono text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  Balanced &amp; Ready
                </p>
              </div>
            ) : (
              <div className="text-right shrink-0">
                <p className="font-mono text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 tabular-nums">
                  {summary.resolvedRisky}/{summary.totalRisky} Fixed
                </p>
                <p className="text-[11px] text-stone-500 dark:text-zinc-400 truncate max-w-[130px]">
                  {counterpartyName}
                </p>
              </div>
            )}
          </div>

          {/* Slim Protection Progress Hairline */}
          <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-zinc-800">
            <div
              className={`h-full rounded-full transition-[width,background-color] duration-500 ease-out ${
                summary.isSealedSafe
                  ? 'bg-emerald-500'
                  : summary.resolvedRisky > 0
                    ? 'bg-teal-500'
                    : 'bg-red-500/80'
              }`}
              style={{
                width: `${Math.max(summary.protectionPercent, summary.isSealedSafe ? 100 : 8)}%`,
              }}
            />
          </div>
        </div>

        {/* Annotated Clause Lines inside the Folio Paper */}
        <div className="divide-y divide-stone-200/75 px-3 py-2 dark:divide-zinc-800/80">
          {summary.rows.map((row) => {
            const isActive = focusedRow?.id === row.id;
            const isProtected = row.resolved || !row.isRisky;
            const isCritical = !isProtected && row.severity === 'critical';

            return (
              <button
                key={row.id}
                type="button"
                onMouseEnter={() => setFocusedId(row.id)}
                onFocus={() => setFocusedId(row.id)}
                onClick={() => {
                  setFocusedId(row.id);
                  if (row.isRisky) {
                    onToggleResolved(row.id);
                  }
                }}
                aria-pressed={row.isRisky ? row.resolved : undefined}
                aria-label={
                  row.isRisky
                    ? `${row.resolved ? 'Undo simulated fix for' : 'Simulate fix for'} ${row.title}`
                    : `${row.title} — favorable term`
                }
                className={`group flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-150 ${
                  isActive
                    ? 'bg-stone-100/95 dark:bg-zinc-800/75'
                    : 'hover:bg-stone-100/60 dark:hover:bg-zinc-800/40'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="font-mono font-medium text-stone-400 dark:text-zinc-500">
                      {row.sectionRef}
                    </span>
                    <span className="text-stone-300 dark:text-zinc-700" aria-hidden="true">
                      ·
                    </span>
                    {isProtected ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{row.isRisky ? 'Fixed in Simulation' : 'Fair Term'}</span>
                      </span>
                    ) : isCritical ? (
                      <span className="inline-flex items-center gap-1 font-medium text-red-600 dark:text-red-400">
                        <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Red Flag</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Clarify</span>
                      </span>
                    )}
                  </div>

                  <p
                    className={`mt-0.5 truncate text-xs font-semibold transition-colors ${
                      row.resolved
                        ? 'text-stone-400 line-through decoration-emerald-500/70 dark:text-zinc-500'
                        : 'text-zinc-900 dark:text-zinc-100'
                    }`}
                  >
                    {row.title}
                  </p>
                </div>

                {row.isRisky ? (
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-all duration-200 ${
                      row.resolved
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-stone-300 bg-white text-stone-400 group-hover:border-teal-500 group-hover:text-teal-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-500 dark:group-hover:border-teal-400 dark:group-hover:text-teal-400'
                    }`}
                    aria-hidden="true"
                  >
                    {row.resolved ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <ArrowRight className="h-3 w-3" />
                    )}
                  </span>
                ) : (
                  <ShieldCheck
                    className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Live Editorial Lens Footer — Morphing Verbatim Trap vs. Fair Rewrite */}
        {focusedRow && (
          <div className="border-t border-stone-200/90 bg-stone-50/90 px-5 py-3.5 dark:border-zinc-800 dark:bg-[#0f131a]">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-mono font-semibold text-teal-700 dark:text-teal-400">
                {focusedRow.resolved
                  ? `${focusedRow.sectionRef} · Protected Rewrite`
                  : `${focusedRow.sectionRef} · Spotted in Fine Print`}
              </span>
              {focusedRow.isRisky && (
                <span className="text-stone-400 dark:text-zinc-500">
                  Click row to {focusedRow.resolved ? 'undo' : 'fix'}
                </span>
              )}
            </div>
            <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-zinc-700 dark:text-zinc-300">
              {focusedRow.resolved ? (
                <span className="text-emerald-700 dark:text-emerald-300">
                  &ldquo;{focusedRow.counterExcerpt}&rdquo;
                </span>
              ) : (
                <span>&ldquo;{focusedRow.excerpt}&rdquo;</span>
              )}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
