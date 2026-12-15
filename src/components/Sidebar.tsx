import {
  FileSearch,
  History,
  Plus,
  Scale,
  X,
} from 'lucide-react';
import type { AuditReport } from '../types/audit';

export type ActiveView = 'new' | 'report' | 'history';

interface SidebarProps {
  activeView: ActiveView;
  audits: AuditReport[];
  selectedAuditId: string | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (view: ActiveView) => void;
  onSelectAudit: (auditId: string) => void;
}

function getScoreToneClass(score: number): string {
  if (score >= 65) return 'text-red-500 dark:text-red-400';
  if (score >= 35) return 'text-amber-600 dark:text-amber-400';
  return 'text-emerald-600 dark:text-emerald-400';
}

export function Sidebar({
  activeView,
  audits,
  selectedAuditId,
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onSelectAudit,
}: SidebarProps) {
  const handleNav = (view: ActiveView) => {
    onNavigate(view);
    onCloseMobile();
  };

  const handleSelect = (id: string) => {
    onSelectAudit(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#121418] text-zinc-100 border-r border-zinc-800/80">
      {/* Brand mark: single concise element */}
      <div className="flex h-16 items-center justify-between border-b border-zinc-800/80 px-5">
        <button
          type="button"
          onClick={() => handleNav('report')}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded-md"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white shrink-0">
            <Scale className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
            ClauseGuard
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="flex h-9 w-9 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-800 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Primary navigation */}
      <nav aria-label="Workspace navigation" className="px-3 py-4 space-y-1">
        <button
          type="button"
          onClick={() => handleNav('new')}
          aria-current={activeView === 'new' ? 'page' : undefined}
          className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150 whitespace-nowrap active:scale-[0.99] ${
            activeView === 'new'
              ? 'bg-teal-600 text-white'
              : 'text-zinc-300 hover:bg-zinc-800/80 hover:text-white'
          }`}
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Check Contract</span>
        </button>

        <button
          type="button"
          onClick={() => handleNav('report')}
          disabled={!selectedAuditId}
          aria-current={activeView === 'report' ? 'page' : undefined}
          className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150 whitespace-nowrap active:scale-[0.99] ${
            activeView === 'report'
              ? 'bg-teal-600 text-white'
              : selectedAuditId
                ? 'text-zinc-300 hover:bg-zinc-800/80 hover:text-white'
                : 'cursor-not-allowed text-zinc-600'
          }`}
        >
          <FileSearch className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Active Report</span>
        </button>

        <button
          type="button"
          onClick={() => handleNav('history')}
          aria-current={activeView === 'history' ? 'page' : undefined}
          className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150 whitespace-nowrap active:scale-[0.99] ${
            activeView === 'history'
              ? 'bg-teal-600 text-white'
              : 'text-zinc-300 hover:bg-zinc-800/80 hover:text-white'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <History className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Saved Reviews</span>
          </span>
          <span
            className={`font-mono text-xs tabular-nums ${
              activeView === 'history' ? 'text-teal-100' : 'text-zinc-400'
            }`}
          >
            {audits.length}
          </span>
        </button>
      </nav>

      {/* Recent audits quick switch */}
      <div className="flex-1 overflow-y-auto border-t border-zinc-800/80 px-3 py-4">
        <p className="px-3 pb-2 text-xs font-medium text-zinc-400">
          Recent Reviews
        </p>

        {audits.length === 0 ? (
          <p className="px-3 py-2 text-xs text-zinc-500">
            No saved reviews yet. Scan your first contract to save it here.
          </p>
        ) : (
          <ul className="space-y-1">
            {audits.slice(0, 7).map((audit) => {
              const isSelected = activeView === 'report' && selectedAuditId === audit.id;
              return (
                <li key={audit.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(audit.id)}
                    className={`group flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition-all duration-150 ${
                      isSelected
                        ? 'bg-zinc-800 text-white'
                        : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                    }`}
                  >
                    <span className="truncate font-medium">
                      {audit.documentTitle}
                    </span>
                    <span
                      className={`font-mono font-semibold tabular-nums shrink-0 ${getScoreToneClass(
                        audit.riskScore
                      )}`}
                    >
                      {audit.riskScore}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Quiet informational note */}
      <div className="border-t border-zinc-800/80 px-5 py-4 text-xs leading-relaxed text-zinc-400">
        For informational contract risk review. Consult a qualified attorney for binding legal counsel.
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <button
            type="button"
            aria-label="Dismiss navigation backdrop"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
          />
          <aside className="relative z-10 w-72 max-w-[82vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
