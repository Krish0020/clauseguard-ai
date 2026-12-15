import { SEEDED_AUDITS } from '../data/samples';
import type { AuditReport } from '../types/audit';

const STORAGE_KEY = 'clauseguard_audits_v3';
const THEME_KEY = 'clauseguard_theme_v1';
const EXPERIENCE_KEY = 'clauseguard_experience_v1';

export type ThemeMode = 'dark' | 'light';
export type ExperienceMode = 'simple' | 'pro';

export function loadThemeMode(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // fallback
  }
  return 'dark';
}

export function saveThemeMode(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function loadExperienceMode(): ExperienceMode {
  try {
    const saved = window.localStorage.getItem(EXPERIENCE_KEY);
    if (saved === 'simple' || saved === 'pro') return saved;
  } catch {
    // fallback
  }
  return 'simple';
}

export function saveExperienceMode(mode: ExperienceMode): void {
  try {
    window.localStorage.setItem(EXPERIENCE_KEY, mode);
  } catch {
    // ignore
  }
}

export function loadStoredAudits(): AuditReport[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(SEEDED_AUDITS));
      return SEEDED_AUDITS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as AuditReport[];
    }
    return SEEDED_AUDITS;
  } catch {
    return SEEDED_AUDITS;
  }
}

export function saveStoredAudits(audits: AuditReport[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(audits));
  } catch {
    // Ignore quota errors in private browsing modes
  }
}

export function resetToSeededAudits(): AuditReport[] {
  saveStoredAudits(SEEDED_AUDITS);
  return SEEDED_AUDITS;
}
