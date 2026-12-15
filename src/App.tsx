import { useEffect, useState } from 'react';
import { Command, Menu, Moon, Plus, Sun } from 'lucide-react';
import { AuditHistoryWorkspace } from './components/AuditHistoryWorkspace';
import { AuditReportWorkspace } from './components/AuditReportWorkspace';
import { CommandPalette } from './components/CommandPalette';
import { NewAuditWorkspace } from './components/NewAuditWorkspace';
import { Sidebar, type ActiveView } from './components/Sidebar';
import type { AuditReport } from './types/audit';
import {
  loadExperienceMode,
  loadStoredAudits,
  loadThemeMode,
  resetToSeededAudits,
  saveExperienceMode,
  saveStoredAudits,
  saveThemeMode,
  type ExperienceMode,
  type ThemeMode,
} from './utils/storage';

export default function App() {
  const [audits, setAudits] = useState<AuditReport[]>(() => loadStoredAudits());
  const [selectedAuditId, setSelectedAuditId] = useState<string | null>(
    () => loadStoredAudits()[0]?.id ?? null
  );
  const [activeView, setActiveView] = useState<ActiveView>(() =>
    loadStoredAudits().length > 0 ? 'report' : 'new'
  );
  const [theme, setTheme] = useState<ThemeMode>(() => loadThemeMode());
  const [experienceMode, setExperienceMode] = useState<ExperienceMode>(() =>
    loadExperienceMode()
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  useEffect(() => {
    saveStoredAudits(audits);
  }, [audits]);

  useEffect(() => {
    saveExperienceMode(experienceMode);
  }, [experienceMode]);

  useEffect(() => {
    saveThemeMode(theme);
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeAudit = audits.find((a) => a.id === selectedAuditId) ?? audits[0] ?? null;

  const handleAuditComplete = (report: AuditReport) => {
    setAudits((prev) => [report, ...prev]);
    setSelectedAuditId(report.id);
    setActiveView('report');
  };

  const handleSelectAudit = (auditId: string) => {
    setSelectedAuditId(auditId);
    setActiveView('report');
  };

  const handleUpdateAudit = (updated: AuditReport) => {
    setAudits((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
  };

  const handleDeleteAudit = (auditId: string) => {
    setAudits((prev) => {
      const next = prev.filter((item) => item.id !== auditId);
      if (selectedAuditId === auditId) {
        setSelectedAuditId(next[0]?.id ?? null);
        if (activeView === 'report' && next.length === 0) {
          setActiveView('history');
        }
      }
      return next;
    });
  };

  const handleRestoreSamples = () => {
    const restored = resetToSeededAudits();
    setAudits(restored);
    setSelectedAuditId(restored[0]?.id ?? null);
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const breadcrumbCurrent =
    activeView === 'new'
      ? 'Check Contract'
      : activeView === 'history'
        ? 'Saved Reviews'
        : activeAudit?.documentTitle ?? 'Active Report';

  return (
    <div className="min-h-screen bg-[#f8f6f1] text-zinc-900 dark:bg-[#0b0d11] dark:text-zinc-100">
      <Sidebar
        activeView={activeView}
        audits={audits}
        selectedAuditId={selectedAuditId}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNavigate={setActiveView}
        onSelectAudit={handleSelectAudit}
      />

      <div className="lg:pl-64 flex min-h-screen flex-col">
        {/* Clean 3-zone Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-stone-200/90 bg-[#f8f6f1]/90 px-4 backdrop-blur-xs dark:border-zinc-800/80 dark:bg-[#0b0d11]/90 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-stone-200 text-zinc-700 hover:bg-stone-100 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-800 lg:hidden shrink-0"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-stone-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
                ClauseGuard
              </span>
              <span className="text-stone-300 dark:text-zinc-700" aria-hidden="true">/</span>
              <span className="truncate font-medium text-zinc-900 dark:text-white">
                {breadcrumbCurrent}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open quick jump command palette"
              className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 dark:border-zinc-800 dark:bg-[#15181e] dark:text-zinc-300 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
            >
              <Command className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Quick Jump</span>
              <span className="font-mono text-[10px] text-stone-400 dark:text-zinc-500">⌘K</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-zinc-700 hover:bg-stone-100 dark:border-zinc-800 dark:bg-[#15181e] dark:text-zinc-200 dark:hover:bg-zinc-800 transition-colors shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {activeView !== 'new' && (
              <button
                type="button"
                onClick={() => setActiveView('new')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 active:scale-[0.99] transition-all whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Check Contract</span>
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8">
          {activeView === 'new' && (
            <NewAuditWorkspace
              seededAudits={audits}
              experienceMode={experienceMode}
              onExperienceModeChange={setExperienceMode}
              onAuditComplete={handleAuditComplete}
              onOpenSeededAudit={handleSelectAudit}
            />
          )}

          {activeView === 'report' && activeAudit && (
            <AuditReportWorkspace
              audit={activeAudit}
              experienceMode={experienceMode}
              onExperienceModeChange={setExperienceMode}
              onUpdateAudit={handleUpdateAudit}
            />
          )}

          {activeView === 'history' && (
            <AuditHistoryWorkspace
              audits={audits}
              onOpenAudit={handleSelectAudit}
              onDeleteAudit={handleDeleteAudit}
              onRestoreSamples={handleRestoreSamples}
              onNewAudit={() => setActiveView('new')}
            />
          )}
        </main>
      </div>

      <CommandPalette
        open={commandOpen}
        audits={audits}
        theme={theme}
        onClose={() => setCommandOpen(false)}
        onNavigate={setActiveView}
        onSelectAudit={handleSelectAudit}
        onToggleTheme={toggleTheme}
      />
    </div>
  );
}
