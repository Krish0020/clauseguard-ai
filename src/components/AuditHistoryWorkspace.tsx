import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSearch,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type { AuditReport, VerdictLevel } from '../types/audit';
import { DOCUMENT_TYPE_LABELS, USER_ROLE_LABELS } from '../utils/riskEngine';

interface AuditHistoryWorkspaceProps {
  audits: AuditReport[];
  onOpenAudit: (auditId: string) => void;
  onDeleteAudit: (auditId: string) => void;
  onRestoreSamples: () => void;
  onNewAudit: () => void;
}

export function AuditHistoryWorkspace({
  audits,
  onOpenAudit,
  onDeleteAudit,
  onRestoreSamples,
  onNewAudit,
}: AuditHistoryWorkspaceProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [verdictFilter, setVerdictFilter] = useState<'all' | VerdictLevel>('all');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return audits.filter((audit) => {
      if (verdictFilter !== 'all' && audit.verdictLevel !== verdictFilter) {
        return false;
      }
      if (!q) return true;
      return (
        audit.documentTitle.toLowerCase().includes(q) ||
        audit.counterpartyName.toLowerCase().includes(q) ||
        DOCUMENT_TYPE_LABELS[audit.documentType].toLowerCase().includes(q)
      );
    });
  }, [audits, searchQuery, verdictFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white sm:text-3xl">
          Saved Reviews
        </h1>
        <p className="mt-1.5 text-sm text-stone-600 dark:text-zinc-400">
          Reopen past contract checks, compare safety scores, or jump back into any draft reply.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex items-center gap-1 rounded-xl bg-stone-200/75 p-1 self-start dark:bg-zinc-900/90">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'high_risk', label: 'High Risk' },
              { id: 'negotiate', label: 'Moderate' },
              { id: 'safe', label: 'Low Risk' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setVerdictFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                verdictFilter === tab.id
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
            aria-label="Search audit history"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by document or counterparty..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {audits.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
          <FileSearch className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
            No saved audits yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
            Completed contract audits will appear here with their risk scores, clause counts, and downloadable reports.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onNewAudit}
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-500 whitespace-nowrap"
            >
              Check Your First Contract
            </button>
            <button
              type="button"
              onClick={onRestoreSamples}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Restore Sample Contracts</span>
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white px-6 py-10 text-center dark:border-zinc-800 dark:bg-[#15181e]">
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            No saved reviews match your search or filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setVerdictFilter('all');
            }}
            className="mt-2.5 text-xs font-semibold text-teal-600 hover:underline dark:text-teal-400"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white dark:border-zinc-800 dark:bg-[#15181e]">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50/70 text-xs font-medium text-stone-500 dark:border-zinc-800 dark:bg-[#0e1013]/70 dark:text-zinc-400">
                <th scope="col" className="px-5 py-3">Document</th>
                <th scope="col" className="px-4 py-3">Category &amp; Role</th>
                <th scope="col" className="px-4 py-3 text-right">Risk Score</th>
                <th scope="col" className="px-4 py-3">Verdict</th>
                <th scope="col" className="px-4 py-3 text-right">Date</th>
                <th scope="col" className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 dark:divide-zinc-800">
              {filtered.map((audit) => {
                const criticalCount = audit.clauses.filter(
                  (c) => c.severity === 'critical'
                ).length;
                const VerdictIcon =
                  audit.verdictLevel === 'high_risk'
                    ? ShieldAlert
                    : audit.verdictLevel === 'negotiate'
                      ? AlertTriangle
                      : CheckCircle2;
                const verdictTextClass =
                  audit.verdictLevel === 'high_risk'
                    ? 'text-red-600 dark:text-red-400'
                    : audit.verdictLevel === 'negotiate'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400';

                return (
                  <tr
                    key={audit.id}
                    className="hover:bg-stone-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => onOpenAudit(audit.id)}
                        className="text-left font-medium text-zinc-900 hover:text-teal-600 hover:underline dark:text-white dark:hover:text-teal-400"
                      >
                        {audit.documentTitle}
                      </button>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {audit.counterpartyName}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        {DOCUMENT_TYPE_LABELS[audit.documentType]}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400">
                        {USER_ROLE_LABELS[audit.userRole]}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums">
                      <span className={verdictTextClass}>{audit.riskScore}</span>
                      <span className="text-xs font-normal text-slate-400">/100</span>
                      <p className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                        {criticalCount} critical
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${verdictTextClass}`}
                      >
                        <VerdictIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {audit.verdictLevel === 'high_risk'
                            ? 'High Risk'
                            : audit.verdictLevel === 'negotiate'
                              ? 'Moderate Risk'
                              : 'Low Risk'}
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {new Date(audit.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenAudit(audit.id)}
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAudit(audit.id)}
                          aria-label={`Delete '${audit.documentTitle}'`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/60 dark:hover:text-red-400 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
