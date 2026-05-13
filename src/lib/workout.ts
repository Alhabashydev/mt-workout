import {
  AppSettings,
  BodyWeightEntry,
  Exercise,
  MuscleGroup,
  PersonalRecord,
  PRBadge,
  SessionExercise,
  WorkingSet,
  WorkoutDay,
  WorkoutSession,
} from '../types';
import { uid } from '../data/defaultPlan';

export const muscleGroups: MuscleGroup[] = ['Back', 'Chest', 'Shoulders', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Adductors'];

export const formatDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
export const formatFullDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
export const dateKey = (date = new Date()) => date.toISOString().slice(0, 10);
export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function numberValue(value?: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function setVolume(set: WorkingSet) {
  if (!set.done || set.skipped) return 0;
  return numberValue(set.weight) * numberValue(set.reps);
}

export function exerciseVolume(exercise: SessionExercise) {
  return exercise.workingSets.reduce((total, set) => total + setVolume(set), 0);
}

export function sessionVolume(session: WorkoutSession) {
  return session.exercises.reduce((total, exercise) => total + exerciseVolume(exercise), 0);
}

export function plannedWorkingSets(dayOrSession: WorkoutDay | WorkoutSession) {
  if ('startedAt' in dayOrSession) return dayOrSession.exercises.reduce((sum, exercise) => sum + exercise.workingSets.length, 0);
  return dayOrSession.exercises.reduce((sum, exercise) => sum + exercise.workingSets, 0);
}

export function completedWorkingSets(session: WorkoutSession) {
  return session.exercises.reduce((sum, exercise) => sum + exercise.workingSets.filter((set) => set.done && !set.skipped).length, 0);
}

export function skippedExercises(session: WorkoutSession) {
  return session.exercises.filter((exercise) => exercise.skipped).length;
}

export function completedExercises(session: WorkoutSession) {
  return session.exercises.filter((exercise) => exercise.workingSets.length > 0 && exercise.workingSets.every((set) => set.done || set.skipped) && !exercise.skipped).length;
}

export function sessionProgress(session: WorkoutSession) {
  const total = plannedWorkingSets(session);
  if (!total) return 0;
  return Math.round((completedWorkingSets(session) / total) * 100);
}

export function getTodayWeekday() {
  return new Date().toLocaleDateString(undefined, { weekday: 'long' });
}

export function getTodayWorkout(days: WorkoutDay[]) {
  const weekday = getTodayWeekday();
  return days.find((day) => day.weekday === weekday) ?? days.find((day) => day.type === 'workout') ?? days[0];
}

export function getNextWorkout(days: WorkoutDay[]) {
  const week = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const todayIndex = new Date().getDay();
  for (let offset = 1; offset <= 7; offset += 1) {
    const weekday = week[(todayIndex + offset) % 7];
    const day = days.find((item) => item.weekday === weekday && item.type === 'workout');
    if (day) return day;
  }
  return days.find((day) => day.type === 'workout');
}

export function createSessionFromDay(day: WorkoutDay, templateId: string, settings: AppSettings): WorkoutSession {
  return {
    id: uid('session'),
    templateId,
    dayId: day.id,
    dayName: day.name,
    weekday: day.weekday,
    focus: day.focus,
    startedAt: new Date().toISOString(),
    status: 'active',
    durationSeconds: 0,
    currentExerciseIndex: 0,
    currentSetIndex: 0,
    restTimer: {
      selectedSeconds: settings.defaultRestSeconds,
      remainingSeconds: settings.defaultRestSeconds,
      running: false,
    },
    workoutNote: {
      energy: 'Normal',
      sleep: 'Okay',
      rating: 4,
      notes: '',
    },
    exercises: day.exercises.map((exercise) => ({
      id: uid('sessionExercise'),
      sourceExerciseId: exercise.id,
      name: exercise.name,
      muscleGroup: exercise.muscleGroup,
      secondaryMuscles: exercise.secondaryMuscles,
      equipment: exercise.equipment,
      repRange: exercise.repRange,
      note: exercise.note,
      formNotes: exercise.formNotes,
      skipped: false,
      warmupSets: (exercise.warmupSets ?? []).map((set) => ({ ...set, id: uid('warmupSet'), done: false })),
      workingSets: Array.from({ length: exercise.workingSets }).map((_, index) => ({
        id: uid('workingSet'),
        weight: exercise.startingWeight ?? '',
        reps: exercise.startingReps ?? '',
        done: false,
        skipped: false,
        note: index === 0 ? exercise.note : '',
      })),
    })),
  };
}

export function getExerciseLogs(sessions: WorkoutSession[], exerciseName: string) {
  return sessions
    .filter((session) => session.status === 'finished')
    .flatMap((session) =>
      session.exercises
        .filter((exercise) => exercise.name.toLowerCase() === exerciseName.toLowerCase())
        .map((exercise) => ({ session, exercise })),
    )
    .sort((a, b) => new Date(b.session.finishedAt ?? b.session.startedAt).getTime() - new Date(a.session.finishedAt ?? a.session.startedAt).getTime());
}

export function getLastExerciseLog(sessions: WorkoutSession[], exerciseName: string) {
  return getExerciseLogs(sessions, exerciseName)[0];
}

export function bestSetText(exercise: SessionExercise) {
  const best = [...exercise.workingSets]
    .filter((set) => set.done && !set.skipped)
    .sort((a, b) => numberValue(b.weight) * numberValue(b.reps) - numberValue(a.weight) * numberValue(a.reps))[0];
  if (!best) return 'No completed sets';
  return `${best.weight || 0}kg × ${best.reps || 0}`;
}

export function compareWithPrevious(sessions: WorkoutSession[], exerciseName: string, currentSets: WorkingSet[]) {
  const last = getLastExerciseLog(sessions, exerciseName);
  const currentBest = [...currentSets].filter((set) => set.done && !set.skipped).sort((a, b) => numberValue(b.weight) * numberValue(b.reps) - numberValue(a.weight) * numberValue(a.reps))[0] ?? currentSets[0];
  if (!last) return 'First time logging this exercise';
  const lastBest = [...last.exercise.workingSets].filter((set) => set.done && !set.skipped).sort((a, b) => numberValue(b.weight) * numberValue(b.reps) - numberValue(a.weight) * numberValue(a.reps))[0];
  if (!lastBest || !currentBest) return 'No previous completed set';
  const weightDiff = numberValue(currentBest.weight) - numberValue(lastBest.weight);
  const repDiff = numberValue(currentBest.reps) - numberValue(lastBest.reps);
  if (weightDiff > 0) return `Weight increased by +${weightDiff}kg`;
  if (weightDiff === 0 && repDiff > 0) return `+${repDiff} rep${repDiff === 1 ? '' : 's'} better than last time`;
  if (weightDiff === 0 && repDiff === 0) return 'Same as last time';
  return 'Lower than last session';
}

export function detectSetPRs(sessions: WorkoutSession[], exerciseName: string, set: WorkingSet): PRBadge[] {
  if (!set.done || set.skipped) return [];
  const previous = getExerciseLogs(sessions, exerciseName);
  const completedSets = previous.flatMap(({ exercise }) => exercise.workingSets.filter((item) => item.done && !item.skipped));
  const badges: PRBadge[] = [];
  const weight = numberValue(set.weight);
  const reps = numberValue(set.reps);
  const volume = weight * reps;
  if (completedSets.length === 0 && (weight > 0 || reps > 0)) badges.push('NEW PR');
  const bestWeight = Math.max(0, ...completedSets.map((item) => numberValue(item.weight)));
  const bestReps = Math.max(0, ...completedSets.map((item) => numberValue(item.reps)));
  const bestSetVolume = Math.max(0, ...completedSets.map((item) => numberValue(item.weight) * numberValue(item.reps)));
  if (weight > bestWeight && weight > 0) badges.push('WEIGHT PR');
  if (reps > bestReps && reps > 0) badges.push('REP PR');
  if (volume > bestSetVolume && volume > 0) badges.push('BEST SET PR');
  return [...new Set(badges)];
}

export function detectSessionPRs(existingSessions: WorkoutSession[], session: WorkoutSession): PersonalRecord[] {
  const prs: PersonalRecord[] = [];
  session.exercises.forEach((exercise) => {
    const previousLogs = getExerciseLogs(existingSessions, exercise.name);
    const previousSets = previousLogs.flatMap(({ exercise: loggedExercise }) => loggedExercise.workingSets.filter((set) => set.done && !set.skipped));
    const previousVolumes = previousLogs.map(({ exercise: loggedExercise }) => exerciseVolume(loggedExercise));
    const bestWeight = Math.max(0, ...previousSets.map((set) => numberValue(set.weight)));
    const bestReps = Math.max(0, ...previousSets.map((set) => numberValue(set.reps)));
    const bestSetVolume = Math.max(0, ...previousSets.map((set) => numberValue(set.weight) * numberValue(set.reps)));
    const bestExerciseVolume = Math.max(0, ...previousVolumes);
    const currentCompletedSets = exercise.workingSets.filter((set) => set.done && !set.skipped);
    const currentBestWeight = Math.max(0, ...currentCompletedSets.map((set) => numberValue(set.weight)));
    const currentBestReps = Math.max(0, ...currentCompletedSets.map((set) => numberValue(set.reps)));
    const currentBestSetVolume = Math.max(0, ...currentCompletedSets.map((set) => numberValue(set.weight) * numberValue(set.reps)));
    const currentVolume = exerciseVolume(exercise);
    const date = session.finishedAt ?? new Date().toISOString();
    if (previousSets.length === 0 && currentCompletedSets.length > 0) prs.push({ id: uid('pr'), exerciseName: exercise.name, type: 'NEW PR', value: currentBestSetVolume, unit: 'volume', date, sessionId: session.id });
    if (currentBestWeight > bestWeight && currentBestWeight > 0) prs.push({ id: uid('pr'), exerciseName: exercise.name, type: 'WEIGHT PR', value: currentBestWeight, unit: 'kg', date, sessionId: session.id });
    if (currentBestReps > bestReps && currentBestReps > 0) prs.push({ id: uid('pr'), exerciseName: exercise.name, type: 'REP PR', value: currentBestReps, unit: 'reps', date, sessionId: session.id });
    if (currentVolume > bestExerciseVolume && currentVolume > 0) prs.push({ id: uid('pr'), exerciseName: exercise.name, type: 'VOLUME PR', value: currentVolume, unit: 'kg', date, sessionId: session.id });
    if (currentBestSetVolume > bestSetVolume && currentBestSetVolume > 0) prs.push({ id: uid('pr'), exerciseName: exercise.name, type: 'BEST SET PR', value: currentBestSetVolume, unit: 'kg', date, sessionId: session.id });
  });
  return prs;
}

export function allExerciseNamesFromSessionsAndPlan(days: WorkoutDay[], sessions: WorkoutSession[]) {
  const names = new Set<string>();
  days.forEach((day) => day.exercises.forEach((exercise) => names.add(exercise.name)));
  sessions.forEach((session) => session.exercises.forEach((exercise) => names.add(exercise.name)));
  return [...names].sort();
}

export function weeklyMuscleBalance(days: WorkoutDay[]) {
  const balance = Object.fromEntries(muscleGroups.map((group) => [group, 0])) as Record<MuscleGroup, number>;
  days.forEach((day) => {
    if (day.type !== 'workout') return;
    day.exercises.forEach((exercise) => {
      balance[exercise.muscleGroup] += exercise.workingSets;
    });
  });
  return balance;
}

export function latestBodyWeight(bodyWeights: BodyWeightEntry[]) {
  return [...bodyWeights].sort((a, b) => b.date.localeCompare(a.date))[0];
}

export function bodyWeightChange(bodyWeights: BodyWeightEntry[], days: number) {
  const sorted = [...bodyWeights].sort((a, b) => b.date.localeCompare(a.date));
  if (sorted.length < 2) return 0;
  const latest = sorted[0];
  const cutoff = new Date(latest.date);
  cutoff.setDate(cutoff.getDate() - days);
  const older = sorted.find((entry) => new Date(entry.date) <= cutoff) ?? sorted[sorted.length - 1];
  return numberValue(latest.weight) - numberValue(older.weight);
}

export function downloadFile(filename: string, text: string) {
  const element = document.createElement('a');
  element.setAttribute('href', `data:application/json;charset=utf-8,${encodeURIComponent(text)}`);
  element.setAttribute('download', filename);
  element.style.display = 'none';
  document.body.appendChild(element);
  element.click();
  document.body.removeChild(element);
}
