import { AppSettings, BackupMeta, BodyWeightEntry, WorkoutSession, WorkoutTemplate } from '../types';
import { createDefaultTemplate, defaultSettings } from '../data/defaultPlan';

export const STORAGE_KEYS = {
  templates: 'workout_app_templates',
  activeTemplate: 'workout_app_active_template',
  sessions: 'workout_app_sessions',
  activeSession: 'workout_app_active_session',
  bodyWeight: 'workout_app_bodyweight',
  settings: 'workout_app_settings',
  backupMeta: 'workout_app_backup_meta',
} as const;

const canUseStorage = () => typeof window !== 'undefined' && !!window.localStorage;

export function readStorage<T>(key: string, fallback: T): T {
  if (!canUseStorage()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T) {
  if (!canUseStorage()) return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

export function loadInitialData() {
  const initialTemplate = createDefaultTemplate();
  const templates = readStorage<WorkoutTemplate[]>(STORAGE_KEYS.templates, [initialTemplate]);
  const activeTemplateId = readStorage<string>(STORAGE_KEYS.activeTemplate, templates[0]?.id ?? initialTemplate.id);
  const sessions = readStorage<WorkoutSession[]>(STORAGE_KEYS.sessions, []);
  const activeSession = readStorage<WorkoutSession | null>(STORAGE_KEYS.activeSession, null);
  const bodyWeights = readStorage<BodyWeightEntry[]>(STORAGE_KEYS.bodyWeight, []);
  const settings = readStorage<AppSettings>(STORAGE_KEYS.settings, defaultSettings);
  const backupMeta = readStorage<BackupMeta>(STORAGE_KEYS.backupMeta, {});
  return { templates, activeTemplateId, sessions, activeSession, bodyWeights, settings, backupMeta };
}
