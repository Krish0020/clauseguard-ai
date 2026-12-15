import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileSearch,
  History,
  Moon,
  Plus,
  Search,
  Sun,
  X,
} from 'lucide-react';
import type { AuditReport } from '../types/audit';
import type { ActiveView } from './Sidebar';
import type { ThemeMode } from '../utils/storage';

interface CommandPaletteProps {
  open: boolean;
  audits: AuditReport[];
  theme: ThemeMode;
  onClose: () => void;
  onNavigate: (view: ActiveView) => void;
  onSelectAudit: (auditId: string) => void;
  onToggleTheme: () => void;
}

interface CommandItem {
  id: string;
  group: string;
  label: string;
  meta?: string;
  action: () => void;
  icon: typeof Plus;
}

export function CommandPalette({
  open,
  audits,
  theme,
  onClose,
  onNavigate,
  onSelectAudit,
  onToggleTheme,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const items = useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      {
        id: 'nav-new',
        group: 'Actions',
        label: 'Start a New Contract Audit',
        meta: 'Upload PDF, image, or text',
        icon: Plus,
        action: () => {
          onNavigate('new');
          onClose();
        },
      },
      {
        id: 'nav-history',
        group: 'Actions',
        label: 'Open Audit History Ledger',
        meta: `${audits.length} saved`,
        icon: History,
        action: () => {
          onNavigate('history');
          onClose();
        },
      },
      {
        id: 'toggle-theme',
        group: 'Preferences',
        label:
          theme === 'dark'
            ? 'Switch to Light Workspace Theme'
            : 'Switch to Dark Studio Theme',
        meta: theme === 'dark' ? 'Currently Dark' : 'Currently Light',
        icon: theme === 'dark' ? Sun : Moon,
        action: () => {
          onToggleTheme();
          onClose();
        },
      },
    ];

    const auditItems: CommandItem[] = audits.map((audit) => ({
      id: `audit-${audit.id}`,
      group: 'Saved Reports',
      label: audit.documentTitle,
      meta: `${audit.riskScore}/100 · ${audit.counterpartyName}`,
      icon: FileSearch,
      action: () => {
        onSelectAudit(audit.id);
        onClose();
      },
    }));

    const all = [...auditItems, ...base];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.meta ?? '').toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [audits, theme, query, onNavigate, onSelectAudit, onToggleTheme, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
    >
      <button
        type="button"
        aria-label="Close command palette"
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs"
      />
      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            aria-label="Search reports and actions"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a report, start an audit, or switch theme..."
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick jump"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No matching reports or commands.
            </p>
          ) : (
            <ul className="space-y-1">
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={item.action}
                      className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className="h-4 w-4 text-slate-400 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.label}
                        </span>
                      </span>
                      {item.meta && (
                        <span className="font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
                          {item.meta}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
