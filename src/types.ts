export type MuscleGroup =
  | 'Back'
  | 'Chest'
  | 'Shoulders'
  | 'Biceps'
  | 'Triceps'
  | 'Quads'
  | 'Hamstrings'
  | 'Glutes'
  | 'Calves'
  | 'Adductors';

export type DayType = 'workout' | 'rest' | 'free';
export type SessionStatus = 'active' | 'paused' | 'finished';
export type EnergyLevel = 'Low' | 'Normal' | 'High';
export type SleepQuality = 'Bad' | 'Okay' | 'Good';
export type ThemeMode = 'pure-black' | 'soft-black';
export type WeightUnit = 'kg' | 'lb';
export type PRBadge = 'NEW PR' | 'WEIGHT PR' | 'REP PR' | 'VOLUME PR' | 'BEST SET PR';

export interface WarmupSet {
  id: string;
  weight: string;
  reps: string;
  done: boolean;
  note?: string;
}

export interface WorkingSet {
  id: string;
  weight: string;
  reps: string;
  done: boolean;
  skipped: boolean;
  note?: string;
  prBadges?: PRBadge[];
}

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  secondaryMuscles?: MuscleGroup[];
  equipment?: string;
  workingSets: number;
  repRange: string;
  startingWeight?: string;
  startingReps?: string;
  note?: string;
  formNotes?: string;
  warmupSets?: WarmupSet[];
}

export interface WorkoutDay {
  id: string;
  weekday: string;
  name: string;
  focus: string;
  type: DayType;
  exercises: Exercise[];
  recoveryChecklist?: string[];
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
  days: WorkoutDay[];
}

export interface SessionExercise {
  id: string;
  sourceExerciseId: string;
  name: string;
  muscleGroup: MuscleGroup;
  secondaryMuscles?: MuscleGroup[];
  equipment?: string;
  repRange: string;
  note?: string;
  formNotes?: string;
  warmupSets: WarmupSet[];
  workingSets: WorkingSet[];
  skipped: boolean;
}

export interface RestTimerState {
  selectedSeconds: number;
  remainingSeconds: number;
  running: boolean;
  startedAt?: string;
}

export interface WorkoutNote {
  energy: EnergyLevel;
  sleep: SleepQuality;
  rating: number;
  notes: string;
}

export interface WorkoutSession {
  id: string;
  templateId: string;
  dayId: string;
  dayName: string;
  weekday: string;
  focus: string;
  startedAt: string;
  finishedAt?: string;
  status: SessionStatus;
  durationSeconds: number;
  currentExerciseIndex: number;
  currentSetIndex: number;
  exercises: SessionExercise[];
  restTimer: RestTimerState;
  workoutNote: WorkoutNote;
  bodyWeight?: string;
}

export interface BodyWeightEntry {
  id: string;
  date: string;
  weight: string;
  note?: string;
}

export interface PersonalRecord {
  id: string;
  exerciseName: string;
  type: PRBadge;
  value: number;
  unit: string;
  date: string;
  sessionId: string;
}

export interface AppSettings {
  weightUnit: WeightUnit;
  defaultRestSeconds: number;
  autoStartRestTimer: boolean;
  showWarmups: boolean;
  showPreviousComparison: boolean;
  enablePRDetection: boolean;
  enableWorkoutRemindersUI: boolean;
  themeMode: ThemeMode;
}

export interface BackupMeta {
  lastBackupAt?: string;
}

export interface AppDataExport {
  version: string;
  exportedAt: string;
  templates: WorkoutTemplate[];
  activeTemplateId: string;
  sessions: WorkoutSession[];
  activeSession: WorkoutSession | null;
  bodyWeights: BodyWeightEntry[];
  settings: AppSettings;
  backupMeta: BackupMeta;
}
