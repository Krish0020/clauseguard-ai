import { Sliders, Sparkles } from 'lucide-react';
import type { ExperienceMode } from '../utils/storage';

interface ModeSwitcherProps {
  mode: ExperienceMode;
  onChange: (mode: ExperienceMode) => void;
}

export function ModeSwitcher({ mode, onChange }: ModeSwitcherProps) {
  return (
    <div
      role="group"
      aria-label="Workspace complexity mode"
      className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-100/90 p-1 dark:border-zinc-800 dark:bg-zinc-900/90 shrink-0"
    >
      <button
        type="button"
        aria-pressed={mode === 'simple'}
        onClick={() => onChange('simple')}
        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-150 whitespace-nowrap ${
          mode === 'simple'
            ? 'bg-white text-zinc-900 shadow-xs dark:bg-teal-600 dark:text-white'
            : 'text-stone-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
        }`}
      >
        <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Simple View</span>
      </button>
      <button
        type="button"
        aria-pressed={mode === 'pro'}
        onClick={() => onChange('pro')}
        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-150 whitespace-nowrap ${
          mode === 'pro'
            ? 'bg-white text-zinc-900 shadow-xs dark:bg-teal-600 dark:text-white'
            : 'text-stone-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
        }`}
      >
        <Sliders className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Pro Studio</span>
      </button>
    </div>
  );
}
