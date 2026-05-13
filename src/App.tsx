import { Analytics } from '@vercel/analytics/react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChangeEvent, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { createDefaultTemplate, defaultSettings, uid } from './data/defaultPlan';
import { loadInitialData, STORAGE_KEYS, writeStorage } from './lib/storage';
import {
  allExerciseNamesFromSessionsAndPlan,
  bestSetText,
  bodyWeightChange,
  clamp,
  compareWithPrevious,
  completedExercises,
  completedWorkingSets,
  createSessionFromDay,
  dateKey,
  detectSessionPRs,
  detectSetPRs,
  downloadFile,
  exerciseVolume,
  formatDate,
  formatDuration,
  formatFullDate,
  getExerciseLogs,
  getLastExerciseLog,
  getNextWorkout,
  getTodayWorkout,
  latestBodyWeight,
  muscleGroups,
  numberValue,
  plannedWorkingSets,
  sessionProgress,
  sessionVolume,
  skippedExercises,
  weeklyMuscleBalance,
} from './lib/workout';
import {
  AppDataExport,
  AppSettings,
  BackupMeta,
  BodyWeightEntry,
  Exercise,
  MuscleGroup,
  PRBadge,
  SessionExercise,
  WarmupSet,
  WorkingSet,
  WorkoutDay,
  WorkoutSession,
  WorkoutTemplate,
} from './types';

type View = 'dashboard' | 'workout' | 'gym' | 'history' | 'calendar' | 'weight' | 'templates' | 'settings' | 'finish';
type ConfirmState = null | { title: string; message: string; confirmLabel?: string; action: () => void };

type Toast = { id: string; message: string; tone?: 'default' | 'danger' | 'success' };

const pageMotion = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.18 },
};

function Button({
  children,
  onClick,
  variant = 'primary',
  className = '',
  disabled = false,
  type = 'button',
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
  className?: string;
  disabled?: boolean;
  type?: 'button' | 'submit';
}) {
  const styles = {
    primary: 'bg-white text-black border-white hover:bg-zinc-200',
    secondary: 'bg-white/8 text-white border-white/14 hover:bg-white/12',
    ghost: 'bg-transparent text-white/80 border-white/10 hover:bg-white/7',
    danger: 'bg-red-500/12 text-red-100 border-red-300/25 hover:bg-red-500/18',
    success: 'bg-emerald-500/12 text-emerald-50 border-emerald-300/25 hover:bg-emerald-500/18',
  };
  return (
    <motion.button
      whileTap={{ scale: disabled ? 1 : 0.97 }}
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`pill min-h-11 border px-4 py-2 text-sm font-semibold tracking-tight transition disabled:cursor-not-allowed disabled:opacity-45 ${styles[variant]} ${className}`}
    >
      {children}
    </motion.button>
  );
}

function IconButton({ children, onClick, label, className = '' }: { children: ReactNode; onClick?: () => void; label: string; className?: string }) {
  return (
    <motion.button
      whileTap={{ scale: 0.95 }}
      aria-label={label}
      onClick={onClick}
      className={`grid h-11 w-11 place-items-center rounded-full border border-white/10 bg-white/[.055] text-white/80 transition hover:bg-white/10 ${className}`}
    >
      {children}
    </motion.button>
  );
}

function Card({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <motion.div layout onClick={onClick} className={`glass card-hover rounded-3xl p-4 ${onClick ? 'cursor-pointer' : ''} ${className}`}>
      {children}
    </motion.div>
  );
}

function Badge({ children, tone = 'default', className = '' }: { children: ReactNode; tone?: 'default' | 'pr' | 'danger' | 'success' | 'muted'; className?: string }) {
  const tones = {
    default: 'border-white/12 bg-white/8 text-white/85',
    pr: 'border-white/35 bg-white text-black',
    danger: 'border-red-300/25 bg-red-500/10 text-red-100',
    success: 'border-emerald-300/25 bg-emerald-400/10 text-emerald-50',
    muted: 'border-white/8 bg-white/[.04] text-white/55',
  };
  return <span className={`pill inline-flex items-center border px-2.5 py-1 text-[11px] font-bold uppercase tracking-[.14em] ${tones[tone]} ${className}`}>{children}</span>;
}

function Input({ value, onChange, placeholder, type = 'text', className = '', min }: { value: string; onChange: (value: string) => void; placeholder?: string; type?: string; className?: string; min?: number }) {
  return <input min={min} value={value} onChange={(event) => onChange(event.target.value)} type={type} placeholder={placeholder} className={`h-12 w-full rounded-2xl px-4 text-base ${className}`} />;
}

function TextArea({ value, onChange, placeholder, className = '' }: { value: string; onChange: (value: string) => void; placeholder?: string; className?: string }) {
  return <textarea value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className={`min-h-24 w-full resize-none rounded-2xl px-4 py-3 text-base ${className}`} />;
}

function ProgressBar({ value, className = '' }: { value: number; className?: string }) {
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-white/10 ${className}`}>
      <motion.div initial={{ width: 0 }} animate={{ width: `${clamp(value, 0, 100)}%` }} transition={{ duration: 0.35 }} className="h-full rounded-full bg-white" />
    </div>
  );
}

function EmptyState({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  return (
    <Card className="grid place-items-center px-5 py-10 text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-3xl border border-white/10 bg-white/[.04] text-2xl">◇</div>
      <h3 className="text-lg font-bold text-white">{title}</h3>
      <p className="mt-2 max-w-sm text-sm leading-6 text-white/55">{message}</p>
      {action && <div className="mt-5">{action}</div>}
    </Card>
  );
}

function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end bg-black/70 p-3 backdrop-blur-sm sm:items-center sm:justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            initial={{ y: 60, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 60, opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="safe-bottom max-h-[88vh] w-full overflow-y-auto rounded-[2rem] border border-white/12 bg-[#080808] p-4 shadow-soft sm:max-w-2xl"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-white">{title}</h2>
              <IconButton label="Close" onClick={onClose}>×</IconButton>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ConfirmModal({ confirm, onClose }: { confirm: ConfirmState; onClose: () => void }) {
  return (
    <Modal open={!!confirm} onClose={onClose} title={confirm?.title ?? 'Confirm'}>
      <p className="text-sm leading-6 text-white/65">{confirm?.message}</p>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button
          variant="danger"
          onClick={() => {
            confirm?.action();
            onClose();
          }}
        >
          {confirm?.confirmLabel ?? 'Confirm'}
        </Button>
      </div>
    </Modal>
  );
}

function SaveStatus({ status }: { status: string }) {
  return <span className="pill border border-white/10 bg-white/[.045] px-3 py-1 text-[11px] font-semibold uppercase tracking-[.14em] text-white/55">{status}</span>;
}

function MobileBottomNav({ view, setView, hasActiveSession }: { view: View; setView: (view: View) => void; hasActiveSession: boolean }) {
  const items: { view: View; label: string; icon: string }[] = [
    { view: 'dashboard', label: 'Dashboard', icon: '⌂' },
    { view: 'workout', label: 'Workout', icon: '▦' },
    { view: 'history', label: 'History', icon: '◷' },
    { view: 'calendar', label: 'Calendar', icon: '□' },
    { view: 'settings', label: 'Settings', icon: '⚙' },
  ];
  return (
    <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-black/80 px-2 pt-2 backdrop-blur-2xl md:hidden">
      <div className="mx-auto grid max-w-md grid-cols-5 gap-1 rounded-[1.5rem] border border-white/8 bg-white/[.035] p-1">
        {items.map((item) => {
          const active = view === item.view || (item.view === 'workout' && view === 'gym');
          return (
            <motion.button
              whileTap={{ scale: 0.94 }}
              key={item.view}
              onClick={() => setView(item.view)}
              className={`relative rounded-2xl px-2 py-2 text-center text-[10px] font-semibold ${active ? 'bg-white text-black' : 'text-white/55'}`}
            >
              <div className="text-base leading-4">{item.icon}</div>
              <div className="mt-1 truncate">{item.label}</div>
              {item.view === 'workout' && hasActiveSession && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-white shadow-[0_0_18px_rgba(255,255,255,.8)]" />}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

function DesktopNav({ view, setView }: { view: View; setView: (view: View) => void }) {
  const items: { view: View; label: string }[] = [
    { view: 'dashboard', label: 'Dashboard' },
    { view: 'workout', label: 'Workout' },
    { view: 'gym', label: 'Gym Mode' },
    { view: 'history', label: 'History' },
    { view: 'calendar', label: 'Calendar' },
    { view: 'weight', label: 'Weight' },
    { view: 'templates', label: 'Templates' },
    { view: 'settings', label: 'Settings' },
  ];
  return (
    <aside className="sticky top-4 hidden h-[calc(100vh-2rem)] w-72 shrink-0 rounded-[2rem] border border-white/10 bg-white/[.035] p-4 backdrop-blur-xl md:block">
      <div className="mb-8">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-lg font-black text-black">MT</div>
        <h1 className="mt-4 text-xl font-black tracking-tight text-white">Workout OS</h1>
        <p className="mt-1 text-sm text-white/45">Personal gym control center</p>
      </div>
      <nav className="space-y-2">
        {items.map((item) => (
          <button key={item.view} onClick={() => setView(item.view)} className={`w-full rounded-2xl px-4 py-3 text-left text-sm font-semibold transition ${view === item.view ? 'bg-white text-black' : 'text-white/60 hover:bg-white/[.06] hover:text-white'}`}>
            {item.label}
          </button>
        ))}
      </nav>
    </aside>
  );
}

function Header({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.24em] text-white/35">MT Black</p>
        <h1 className="mt-1 text-2xl font-black tracking-tight text-white sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-sm leading-6 text-white/52">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

function StatCard({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <Card className="min-h-28">
      <p className="text-[11px] font-bold uppercase tracking-[.18em] text-white/38">{label}</p>
      <div className="mt-3 text-2xl font-black tracking-tight text-white">{value}</div>
      {hint && <p className="mt-1 text-xs text-white/45">{hint}</p>}
    </Card>
  );
}

function SetRow({
  set,
  index,
  unit,
  onChange,
  onDelete,
  canDelete,
}: {
  set: WorkingSet;
  index: number;
  unit: string;
  onChange: (set: WorkingSet) => void;
  onDelete?: () => void;
  canDelete?: boolean;
}) {
  return (
    <motion.div layout className={`rounded-3xl border p-3 ${set.done ? 'border-white/24 bg-white/[.08]' : set.skipped ? 'border-red-300/20 bg-red-500/[.04]' : 'border-white/10 bg-white/[.035]'}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge tone={set.done ? 'success' : set.skipped ? 'danger' : 'muted'}>Set {index + 1}</Badge>
          {set.prBadges?.map((badge) => <Badge key={badge} tone="pr">{badge}</Badge>)}
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-xs font-bold text-white/60">
            <input type="checkbox" checked={set.done} onChange={(event) => onChange({ ...set, done: event.target.checked, skipped: false })} />
            Done
          </label>
          {canDelete && <button onClick={onDelete} className="rounded-full px-2 text-lg text-white/35 hover:text-red-200">×</button>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-[.16em] text-white/35">Weight ({unit})</span>
          <Input value={set.weight} onChange={(value) => onChange({ ...set, weight: value })} type="number" placeholder="0" />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-[.16em] text-white/35">Reps</span>
          <Input value={set.reps} onChange={(value) => onChange({ ...set, reps: value })} type="number" placeholder="0" />
        </label>
      </div>
      <div className="mt-2 grid grid-cols-[1fr_auto] gap-2">
        <Input value={set.note ?? ''} onChange={(value) => onChange({ ...set, note: value })} placeholder="Set note" />
        <Button variant={set.skipped ? 'danger' : 'ghost'} onClick={() => onChange({ ...set, skipped: !set.skipped, done: !set.skipped ? true : false })}>{set.skipped ? 'Skipped' : 'Skip'}</Button>
      </div>
    </motion.div>
  );
}

function WarmupSetRow({ set, index, unit, onChange, onDelete }: { set: WarmupSet; index: number; unit: string; onChange: (set: WarmupSet) => void; onDelete?: () => void }) {
  return (
    <div className={`rounded-3xl border p-3 ${set.done ? 'border-white/20 bg-white/[.06]' : 'border-white/8 bg-white/[.03]'}`}>
      <div className="mb-3 flex items-center justify-between">
        <Badge tone="muted">Warm-up {index + 1}</Badge>
        <div className="flex items-center gap-2">
          <input type="checkbox" checked={set.done} onChange={(event) => onChange({ ...set, done: event.target.checked })} />
          {onDelete && <button onClick={onDelete} className="rounded-full px-2 text-lg text-white/35 hover:text-red-200">×</button>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Input value={set.weight} onChange={(value) => onChange({ ...set, weight: value })} placeholder={`Weight ${unit}`} type="number" />
        <Input value={set.reps} onChange={(value) => onChange({ ...set, reps: value })} placeholder="Reps" type="number" />
      </div>
    </div>
  );
}

function RestTimer({ session, updateSession, settings }: { session: WorkoutSession; updateSession: (updater: (session: WorkoutSession) => WorkoutSession) => void; settings: AppSettings }) {
  const options = [60, 90, 120, 180];
  const timer = session.restTimer;
  const percent = timer.selectedSeconds ? ((timer.selectedSeconds - timer.remainingSeconds) / timer.selectedSeconds) * 100 : 0;
  const setTimer = (seconds: number) => updateSession((draft) => ({ ...draft, restTimer: { selectedSeconds: seconds, remainingSeconds: seconds, running: false } }));
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-white/35">Rest Timer</p>
          <div className="mt-1 text-3xl font-black text-white">{formatDuration(timer.remainingSeconds)}</div>
        </div>
        <Badge tone={timer.running ? 'success' : 'muted'}>{timer.running ? 'Running' : 'Ready'}</Badge>
      </div>
      <ProgressBar value={percent} className="mt-4" />
      <div className="mt-4 flex flex-wrap gap-2">
        {options.map((option) => <Button key={option} variant={timer.selectedSeconds === option ? 'primary' : 'secondary'} className="min-h-10 px-3" onClick={() => setTimer(option)}>{option}s</Button>)}
        <Button variant="ghost" className="min-h-10 px-3" onClick={() => {
          const custom = Number(window.prompt('Custom rest seconds', String(settings.defaultRestSeconds)));
          if (Number.isFinite(custom) && custom > 0) setTimer(custom);
        }}>Custom</Button>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2">
        <Button variant="primary" className="px-2" onClick={() => updateSession((draft) => ({ ...draft, restTimer: { ...draft.restTimer, running: true, startedAt: new Date().toISOString() } }))}>Start</Button>
        <Button variant="secondary" className="px-2" onClick={() => updateSession((draft) => ({ ...draft, restTimer: { ...draft.restTimer, running: false } }))}>Pause</Button>
        <Button variant="secondary" className="px-2" onClick={() => updateSession((draft) => ({ ...draft, restTimer: { ...draft.restTimer, running: true } }))}>Resume</Button>
        <Button variant="ghost" className="px-2" onClick={() => updateSession((draft) => ({ ...draft, restTimer: { ...draft.restTimer, remainingSeconds: draft.restTimer.selectedSeconds, running: false } }))}>Reset</Button>
      </div>
    </Card>
  );
}

function App() {
  const initial = useMemo(loadInitialData, []);
  const [templates, setTemplates] = useState<WorkoutTemplate[]>(initial.templates);
  const [activeTemplateId, setActiveTemplateId] = useState(initial.activeTemplateId);
  const [sessions, setSessions] = useState<WorkoutSession[]>(initial.sessions);
  const [activeSession, setActiveSession] = useState<WorkoutSession | null>(initial.activeSession);
  const [bodyWeights, setBodyWeights] = useState<BodyWeightEntry[]>(initial.bodyWeights);
  const [settings, setSettings] = useState<AppSettings>(initial.settings);
  const [backupMeta, setBackupMeta] = useState<BackupMeta>(initial.backupMeta);
  const [view, setView] = useState<View>(initial.activeSession ? 'gym' : 'dashboard');
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [saveStatus, setSaveStatus] = useState('Saved');
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [selectedExercise, setSelectedExercise] = useState<string | null>(null);
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(dateKey());
  const [historyFilter, setHistoryFilter] = useState<'7' | '30' | 'all'>('all');
  const [search, setSearch] = useState('');
  const saveTimer = useRef<number | null>(null);

  const activeTemplate = useMemo(() => templates.find((template) => template.id === activeTemplateId) ?? templates[0], [templates, activeTemplateId]);
  const todayWorkout = useMemo(() => getTodayWorkout(activeTemplate.days), [activeTemplate]);
  const nextWorkout = useMemo(() => getNextWorkout(activeTemplate.days), [activeTemplate]);
  const latestWeight = useMemo(() => latestBodyWeight(bodyWeights), [bodyWeights]);
  const weeklyBalance = useMemo(() => weeklyMuscleBalance(activeTemplate.days), [activeTemplate]);
  const allPRs = useMemo(() => sessions.flatMap((session) => detectSessionPRs(sessions.filter((item) => new Date(item.finishedAt ?? item.startedAt).getTime() < new Date(session.finishedAt ?? session.startedAt).getTime()), session)), [sessions]);

  const toast = (message: string, tone: Toast['tone'] = 'default') => {
    const id = uid('toast');
    setToasts((prev) => [...prev, { id, message, tone }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((item) => item.id !== id)), 2800);
  };

  useEffect(() => writeStorage(STORAGE_KEYS.templates, templates), [templates]);
  useEffect(() => writeStorage(STORAGE_KEYS.activeTemplate, activeTemplateId), [activeTemplateId]);
  useEffect(() => writeStorage(STORAGE_KEYS.sessions, sessions), [sessions]);
  useEffect(() => writeStorage(STORAGE_KEYS.activeSession, activeSession), [activeSession]);
  useEffect(() => writeStorage(STORAGE_KEYS.bodyWeight, bodyWeights), [bodyWeights]);
  useEffect(() => writeStorage(STORAGE_KEYS.settings, settings), [settings]);
  useEffect(() => writeStorage(STORAGE_KEYS.backupMeta, backupMeta), [backupMeta]);

  useEffect(() => {
    setSaveStatus('Saving...');
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => setSaveStatus('Auto-saved just now'), 260);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [templates, activeTemplateId, sessions, activeSession, bodyWeights, settings, backupMeta]);

  useEffect(() => {
    if (!activeSession || activeSession.status !== 'active') return;
    const timer = window.setInterval(() => {
      setActiveSession((prev) => {
        if (!prev || prev.status !== 'active') return prev;
        const restTimer = prev.restTimer.running
          ? {
              ...prev.restTimer,
              remainingSeconds: Math.max(0, prev.restTimer.remainingSeconds - 1),
              running: prev.restTimer.remainingSeconds - 1 > 0,
            }
          : prev.restTimer;
        return { ...prev, durationSeconds: prev.durationSeconds + 1, restTimer };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeSession?.status, activeSession?.id]);

  const updateActiveSession = (updater: (session: WorkoutSession) => WorkoutSession) => setActiveSession((prev) => (prev ? updater(prev) : prev));

  const startWorkout = (day: WorkoutDay) => {
    if (day.type !== 'workout') {
      toast('This is a rest/free day. Pick a workout day to start.', 'default');
      return;
    }
    if (activeSession) {
      setConfirm({
        title: 'Replace active workout?',
        message: 'You already have a workout in progress. Starting a new one will clear the current active session but will not delete saved history.',
        confirmLabel: 'Start New',
        action: () => {
          setActiveSession(createSessionFromDay(day, activeTemplate.id, settings));
          setView('gym');
        },
      });
      return;
    }
    setActiveSession(createSessionFromDay(day, activeTemplate.id, settings));
    setView('gym');
    toast(`${day.name} started`, 'success');
  };

  const markSet = (exerciseIndex: number, setIndex: number, set: WorkingSet) => {
    updateActiveSession((session) => {
      const exercises = [...session.exercises];
      const exercise = { ...exercises[exerciseIndex], workingSets: [...exercises[exerciseIndex].workingSets] };
      const nextSet = { ...set };
      if (settings.enablePRDetection && nextSet.done && !nextSet.skipped) {
        nextSet.prBadges = detectSetPRs(sessions, exercise.name, nextSet);
      }
      exercise.workingSets[setIndex] = nextSet;
      exercises[exerciseIndex] = exercise;
      return { ...session, exercises };
    });
  };

  const markWarmupSet = (exerciseIndex: number, setIndex: number, set: WarmupSet) => {
    updateActiveSession((session) => {
      const exercises = [...session.exercises];
      const exercise = { ...exercises[exerciseIndex], warmupSets: [...exercises[exerciseIndex].warmupSets] };
      exercise.warmupSets[setIndex] = set;
      exercises[exerciseIndex] = exercise;
      return { ...session, exercises };
    });
  };

  const completeCurrentSet = () => {
    if (!activeSession) return;
    const exercise = activeSession.exercises[activeSession.currentExerciseIndex];
    if (!exercise) return;
    const setIndex = exercise.workingSets.findIndex((set) => !set.done && !set.skipped);
    const targetIndex = setIndex >= 0 ? setIndex : activeSession.currentSetIndex;
    updateActiveSession((session) => {
      const exercises = [...session.exercises];
      const currentExercise = { ...exercises[session.currentExerciseIndex], workingSets: [...exercises[session.currentExerciseIndex].workingSets] };
      const targetSet = currentExercise.workingSets[targetIndex];
      if (!targetSet) return session;
      const doneSet: WorkingSet = {
        ...targetSet,
        done: true,
        skipped: false,
        prBadges: settings.enablePRDetection ? detectSetPRs(sessions, currentExercise.name, { ...targetSet, done: true, skipped: false }) : [],
      };
      currentExercise.workingSets[targetIndex] = doneSet;
      exercises[session.currentExerciseIndex] = currentExercise;
      const nextIncomplete = currentExercise.workingSets.findIndex((set) => !set.done && !set.skipped);
      const moveExercise = nextIncomplete === -1 && session.currentExerciseIndex < exercises.length - 1;
      return {
        ...session,
        exercises,
        currentExerciseIndex: moveExercise ? session.currentExerciseIndex + 1 : session.currentExerciseIndex,
        currentSetIndex: moveExercise ? 0 : Math.max(nextIncomplete, 0),
        restTimer: settings.autoStartRestTimer
          ? { ...session.restTimer, remainingSeconds: session.restTimer.selectedSeconds, running: true, startedAt: new Date().toISOString() }
          : session.restTimer,
      };
    });
  };

  const addWorkingSet = (exerciseIndex: number) => {
    updateActiveSession((session) => {
      const exercises = [...session.exercises];
      const exercise = { ...exercises[exerciseIndex], workingSets: [...exercises[exerciseIndex].workingSets] };
      exercise.workingSets.push({ id: uid('workingSet'), weight: '', reps: '', done: false, skipped: false });
      exercises[exerciseIndex] = exercise;
      return { ...session, exercises };
    });
  };

  const removeWorkingSet = (exerciseIndex: number, setIndex: number) => {
    updateActiveSession((session) => {
      const exercises = [...session.exercises];
      const exercise = { ...exercises[exerciseIndex], workingSets: exercises[exerciseIndex].workingSets.filter((_, index) => index !== setIndex) };
      exercises[exerciseIndex] = exercise;
      return { ...session, exercises };
    });
  };

  const addWarmupSet = (exerciseIndex: number) => {
    updateActiveSession((session) => {
      const exercises = [...session.exercises];
      const exercise = { ...exercises[exerciseIndex], warmupSets: [...exercises[exerciseIndex].warmupSets, { id: uid('warmup'), weight: '', reps: '', done: false }] };
      exercises[exerciseIndex] = exercise;
      return { ...session, exercises };
    });
  };

  const removeWarmupSet = (exerciseIndex: number, setIndex: number) => {
    updateActiveSession((session) => {
      const exercises = [...session.exercises];
      const exercise = { ...exercises[exerciseIndex], warmupSets: exercises[exerciseIndex].warmupSets.filter((_, index) => index !== setIndex) };
      exercises[exerciseIndex] = exercise;
      return { ...session, exercises };
    });
  };

  const skipExercise = (exerciseIndex: number) => {
    updateActiveSession((session) => {
      const exercises = [...session.exercises];
      const exercise = { ...exercises[exerciseIndex], skipped: !exercises[exerciseIndex].skipped };
      exercise.workingSets = exercise.workingSets.map((set) => ({ ...set, skipped: !exercises[exerciseIndex].skipped, done: !exercises[exerciseIndex].skipped }));
      exercises[exerciseIndex] = exercise;
      return { ...session, exercises };
    });
  };

  const saveFinishedSession = () => {
    if (!activeSession) return;
    const finished: WorkoutSession = { ...activeSession, status: 'finished', finishedAt: new Date().toISOString() };
    const sessionPRs = detectSessionPRs(sessions, finished);
    const markedExercises = finished.exercises.map((exercise) => ({
      ...exercise,
      workingSets: exercise.workingSets.map((set) => {
        const badges = set.prBadges ?? [];
        const extraBadges = sessionPRs.filter((pr) => pr.exerciseName === exercise.name).map((pr) => pr.type);
        return { ...set, prBadges: [...new Set([...badges, ...extraBadges])] as PRBadge[] };
      }),
    }));
    setSessions((prev) => [{ ...finished, exercises: markedExercises }, ...prev]);
    setActiveSession(null);
    setView('calendar');
    toast('Workout saved to history', 'success');
  };

  const updateTemplateDay = (dayId: string, updater: (day: WorkoutDay) => WorkoutDay) => {
    setTemplates((prev) => prev.map((template) => template.id === activeTemplate.id ? { ...template, updatedAt: new Date().toISOString(), days: template.days.map((day) => day.id === dayId ? updater(day) : day) } : template));
  };

  const addTemplateDay = () => {
    const weekday = window.prompt('Weekday', 'Friday') || 'New Day';
    const name = window.prompt('Day name', 'NEW WORKOUT') || 'NEW WORKOUT';
    const focus = window.prompt('Focus', 'Custom Focus') || 'Custom Focus';
    setTemplates((prev) => prev.map((template) => template.id === activeTemplate.id ? { ...template, updatedAt: new Date().toISOString(), days: [...template.days, { id: uid('day'), weekday, name, focus, type: 'workout', exercises: [] }] } : template));
  };

  const addExerciseToDay = (dayId: string) => {
    const name = window.prompt('Exercise name', 'New Exercise');
    if (!name) return;
    const muscle = (window.prompt(`Muscle group (${muscleGroups.join(', ')})`, 'Back') || 'Back') as MuscleGroup;
    const workingSetsInput = Number(window.prompt('Working sets', '2'));
    const repRange = window.prompt('Rep range', '6–8') || '6–8';
    updateTemplateDay(dayId, (day) => ({
      ...day,
      exercises: [...day.exercises, { id: uid('exercise'), name, muscleGroup: muscleGroups.includes(muscle) ? muscle : 'Back', workingSets: Number.isFinite(workingSetsInput) ? workingSetsInput : 2, repRange }],
    }));
  };

  const updateExerciseInTemplate = (dayId: string, exerciseId: string, patch: Partial<Exercise>) => {
    updateTemplateDay(dayId, (day) => ({ ...day, exercises: day.exercises.map((exercise) => exercise.id === exerciseId ? { ...exercise, ...patch } : exercise) }));
  };

  const duplicateTemplate = (template: WorkoutTemplate) => {
    const duplicated: WorkoutTemplate = {
      ...template,
      id: uid('template'),
      name: `${template.name} Copy`,
      archived: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      days: template.days.map((day) => ({ ...day, id: uid('day'), exercises: day.exercises.map((exercise) => ({ ...exercise, id: uid('exercise') })) })),
    };
    setTemplates((prev) => [duplicated, ...prev]);
    setActiveTemplateId(duplicated.id);
    toast('Template duplicated', 'success');
  };

  const createTemplate = () => {
    const name = window.prompt('Template name', 'New Plan');
    if (!name) return;
    const template: WorkoutTemplate = { id: uid('template'), name, archived: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), days: [] };
    setTemplates((prev) => [template, ...prev]);
    setActiveTemplateId(template.id);
    setView('templates');
  };

  const exportData = () => {
    const payload: AppDataExport = {
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      templates,
      activeTemplateId,
      sessions,
      activeSession,
      bodyWeights,
      settings,
      backupMeta: { lastBackupAt: new Date().toISOString() },
    };
    downloadFile(`workout-os-backup-${dateKey()}.json`, JSON.stringify(payload, null, 2));
    setBackupMeta({ lastBackupAt: new Date().toISOString() });
    toast('Backup exported', 'success');
  };

  const importData = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<AppDataExport>;
        if (!Array.isArray(parsed.templates) || !Array.isArray(parsed.sessions) || !parsed.settings) throw new Error('Invalid backup');
        setConfirm({
          title: 'Import Backup Data?',
          message: 'This will replace your current LocalStorage workout data with the imported backup. Export your current data first if you need it.',
          confirmLabel: 'Import',
          action: () => {
            setTemplates(parsed.templates as WorkoutTemplate[]);
            setActiveTemplateId(parsed.activeTemplateId || (parsed.templates as WorkoutTemplate[])[0].id);
            setSessions((parsed.sessions as WorkoutSession[]) ?? []);
            setActiveSession((parsed.activeSession as WorkoutSession | null) ?? null);
            setBodyWeights((parsed.bodyWeights as BodyWeightEntry[]) ?? []);
            setSettings((parsed.settings as AppSettings) ?? defaultSettings);
            setBackupMeta({ lastBackupAt: parsed.exportedAt ?? new Date().toISOString() });
            toast('Backup imported', 'success');
          },
        });
      } catch {
        toast('Invalid backup JSON. Nothing changed.', 'danger');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const resetAllData = () => {
    const template = createDefaultTemplate();
    setTemplates([template]);
    setActiveTemplateId(template.id);
    setSessions([]);
    setActiveSession(null);
    setBodyWeights([]);
    setSettings(defaultSettings);
    setBackupMeta({});
    setView('dashboard');
    toast('All data reset', 'danger');
  };

  const addBodyWeight = (weight: string, date: string, note?: string) => {
    if (!weight) return;
    setBodyWeights((prev) => [{ id: uid('weight'), date, weight, note }, ...prev.filter((entry) => entry.date !== date)]);
    toast('Body weight saved', 'success');
  };

  const bgClass = settings.themeMode === 'soft-black' ? 'soft-bg' : 'mt-bg';

  return (
    <div className={`min-h-screen ${bgClass} text-white`}>
      <div className="pointer-events-none fixed inset-0 opacity-[.18] [background-image:linear-gradient(rgba(255,255,255,.08)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.08)_1px,transparent_1px)] [background-size:64px_64px]" />
      <div className="relative mx-auto flex max-w-7xl gap-5 px-3 py-4 pb-32 md:px-6 md:pb-8">
        <DesktopNav view={view} setView={setView} />
        <main className="min-w-0 flex-1">
          <div className="safe-top sticky top-0 z-30 -mx-3 mb-4 border-b border-white/10 bg-black/60 px-3 py-3 backdrop-blur-xl md:static md:mx-0 md:border-0 md:bg-transparent md:px-0 md:py-0">
            <div className="flex items-center justify-between gap-3">
              <button onClick={() => setView('dashboard')} className="flex items-center gap-3 md:hidden">
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-white text-sm font-black text-black">MT</span>
                <span className="text-sm font-black tracking-tight">Workout OS</span>
              </button>
              <div className="ml-auto flex items-center gap-2">
                <SaveStatus status={saveStatus} />
                {activeSession && <Button variant="primary" className="hidden md:inline-flex" onClick={() => setView('gym')}>Open Gym Mode</Button>}
              </div>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {view === 'dashboard' && <DashboardPage key="dashboard" {...{ activeTemplate, todayWorkout, nextWorkout, activeSession, sessions, latestWeight, weeklyBalance, allPRs, setView, startWorkout, bodyWeights }} />}
            {view === 'workout' && <WorkoutPage key="workout" {...{ activeTemplate, activeSession, sessions, settings, search, setSearch, setView, startWorkout, updateExerciseInTemplate, updateTemplateDay, addExerciseToDay, setConfirm }} />}
            {view === 'gym' && <GymModePage key="gym" {...{ activeSession, sessions, settings, setSettings, setView, updateActiveSession, markSet, markWarmupSet, addWorkingSet, removeWorkingSet, addWarmupSet, removeWarmupSet, completeCurrentSet, skipExercise, setSelectedExercise, setConfirm }} />}
            {view === 'finish' && <FinishWorkoutPage key="finish" {...{ activeSession, setView, updateActiveSession, sessions, bodyWeights, addBodyWeight, saveFinishedSession }} />}
            {view === 'history' && <HistoryPage key="history" {...{ activeTemplate, sessions, allPRs, selectedExercise, setSelectedExercise, historyFilter, setHistoryFilter, search, setSearch, setConfirm, setSessions }} />}
            {view === 'calendar' && <CalendarPage key="calendar" {...{ sessions, bodyWeights, selectedCalendarDate, setSelectedCalendarDate, setView, setConfirm, setSessions }} />}
            {view === 'weight' && <WeightPage key="weight" {...{ bodyWeights, addBodyWeight, setConfirm, setBodyWeights }} />}
            {view === 'templates' && <TemplatesPage key="templates" {...{ templates, activeTemplateId, setActiveTemplateId, duplicateTemplate, createTemplate, setTemplates, setConfirm, addTemplateDay, activeTemplate, addExerciseToDay, updateExerciseInTemplate, updateTemplateDay }} />}
            {view === 'settings' && <SettingsPage key="settings" {...{ settings, setSettings, exportData, importData, backupMeta, setConfirm, resetAllData, setView, templates, activeTemplateId }} />}
          </AnimatePresence>
        </main>
      </div>

      <MobileBottomNav view={view} setView={setView} hasActiveSession={!!activeSession} />
      <ConfirmModal confirm={confirm} onClose={() => setConfirm(null)} />
      <ExerciseDetailModal exerciseName={selectedExercise} sessions={sessions} activeTemplate={activeTemplate} onClose={() => setSelectedExercise(null)} historyFilter={historyFilter} />
      <ToastStack toasts={toasts} />
      <Analytics />
    </div>
  );
}

function DashboardPage({ activeTemplate, todayWorkout, nextWorkout, activeSession, sessions, latestWeight, weeklyBalance, allPRs, setView, startWorkout, bodyWeights }: {
  activeTemplate: WorkoutTemplate;
  todayWorkout: WorkoutDay;
  nextWorkout?: WorkoutDay;
  activeSession: WorkoutSession | null;
  sessions: WorkoutSession[];
  latestWeight?: BodyWeightEntry;
  weeklyBalance: Record<MuscleGroup, number>;
  allPRs: ReturnType<typeof detectSessionPRs>;
  setView: (view: View) => void;
  startWorkout: (day: WorkoutDay) => void;
  bodyWeights: BodyWeightEntry[];
}) {
  const completedThisWeek = sessions.filter((session) => {
    const finished = new Date(session.finishedAt ?? session.startedAt);
    const now = new Date();
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 7);
    return finished >= weekAgo;
  });
  const workoutDays = activeTemplate.days.filter((day) => day.type === 'workout').length;
  const completion = workoutDays ? Math.round((completedThisWeek.length / workoutDays) * 100) : 0;
  const latestPR = allPRs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
  const streak = calculateStreak(sessions);
  return (
    <motion.section {...pageMotion}>
      <Header
        title="Dashboard"
        subtitle="Your personal gym control center. Start fast, continue sessions, check progress, and keep your training week balanced."
        right={<Button variant="secondary" onClick={() => setView('weight')}>Add Weight</Button>}
      />
      {activeSession && (
        <Card className="mb-5 border-white/20 bg-white/[.08]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Badge tone="success">Active Session</Badge>
              <h2 className="mt-3 text-2xl font-black text-white">Continue {activeSession.dayName}</h2>
              <p className="mt-1 text-sm text-white/55">{activeSession.focus} • {formatDuration(activeSession.durationSeconds)} • {sessionProgress(activeSession)}% complete</p>
            </div>
            <Button onClick={() => setView('gym')}>Continue Workout</Button>
          </div>
          <ProgressBar value={sessionProgress(activeSession)} className="mt-4" />
        </Card>
      )}
      <div className="grid gap-4 lg:grid-cols-[1.35fr_.65fr]">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Badge tone={todayWorkout.type === 'workout' ? 'default' : 'muted'}>Today</Badge>
              <h2 className="mt-4 text-3xl font-black tracking-tight text-white">{todayWorkout.name}</h2>
              <p className="mt-1 text-white/55">{todayWorkout.weekday} — {todayWorkout.focus}</p>
            </div>
            <div className="text-right">
              <p className="text-3xl font-black">{todayWorkout.type === 'workout' ? todayWorkout.exercises.length : 'REST'}</p>
              <p className="text-xs uppercase tracking-[.18em] text-white/35">{todayWorkout.type === 'workout' ? 'Exercises' : 'Day'}</p>
            </div>
          </div>
          {todayWorkout.type === 'workout' ? (
            <>
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <MiniMetric label="Sets" value={plannedWorkingSets(todayWorkout)} />
                <MiniMetric label="Focus" value={todayWorkout.focus.split(' ')[0]} />
                <MiniMetric label="History" value={sessions.length} />
                <MiniMetric label="Template" value={activeTemplate.days.length} />
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <Button onClick={() => startWorkout(todayWorkout)}>Start Today’s Workout</Button>
                <Button variant="secondary" onClick={() => setView('workout')}>View Full Week</Button>
              </div>
            </>
          ) : (
            <RestDayCard day={todayWorkout} compact />
          )}
        </Card>
        <div className="grid gap-4">
          <StatCard label="Next Workout" value={nextWorkout?.name ?? 'None'} hint={nextWorkout ? `${nextWorkout.weekday} • ${nextWorkout.focus}` : 'Add a workout day'} />
          <StatCard label="Current Weight" value={latestWeight ? `${latestWeight.weight}kg` : '—'} hint={latestWeight ? `Last entry ${formatDate(latestWeight.date)}` : 'No body weight logged yet'} />
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Weekly Completion" value={`${clamp(completion, 0, 100)}%`} hint={`${completedThisWeek.length}/${workoutDays} workouts this week`} />
        <StatCard label="Latest PR" value={latestPR ? latestPR.type : '—'} hint={latestPR ? `${latestPR.exerciseName} • ${formatDate(latestPR.date)}` : 'No PRs yet'} />
        <StatCard label="Workout Streak" value={`${streak}`} hint="Completed workout days in a row" />
        <StatCard label="Total Workouts" value={`${sessions.length}`} hint="Saved sessions" />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <MuscleBalanceWidget balance={weeklyBalance} compact />
        <BodyWeightPreview bodyWeights={bodyWeights} onOpen={() => setView('weight')} />
      </div>
      <BackupReminder onOpenSettings={() => setView('settings')} />
    </motion.section>
  );
}

function MiniMetric({ label, value }: { label: string; value: ReactNode }) {
  return <div className="rounded-3xl border border-white/8 bg-white/[.04] p-3"><p className="text-xs text-white/38">{label}</p><p className="mt-1 truncate text-lg font-black text-white">{value}</p></div>;
}

function BackupReminder({ onOpenSettings }: { onOpenSettings: () => void }) {
  return (
    <Card className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h3 className="font-bold text-white">Local data backup reminder</h3>
        <p className="mt-1 text-sm text-white/50">Your progress is stored in this browser. Export a backup sometimes so you do not lose your data.</p>
      </div>
      <Button variant="secondary" onClick={onOpenSettings}>Open Backup Tools</Button>
    </Card>
  );
}

function WorkoutPage({ activeTemplate, activeSession, sessions, settings, search, setSearch, setView, startWorkout, updateExerciseInTemplate, updateTemplateDay, addExerciseToDay, setConfirm }: {
  activeTemplate: WorkoutTemplate;
  activeSession: WorkoutSession | null;
  sessions: WorkoutSession[];
  settings: AppSettings;
  search: string;
  setSearch: (value: string) => void;
  setView: (view: View) => void;
  startWorkout: (day: WorkoutDay) => void;
  updateExerciseInTemplate: (dayId: string, exerciseId: string, patch: Partial<Exercise>) => void;
  updateTemplateDay: (dayId: string, updater: (day: WorkoutDay) => WorkoutDay) => void;
  addExerciseToDay: (dayId: string) => void;
  setConfirm: (confirm: ConfirmState) => void;
}) {
  const filteredDays = activeTemplate.days.filter((day) => `${day.weekday} ${day.name} ${day.focus} ${day.exercises.map((exercise) => exercise.name).join(' ')}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <motion.section {...pageMotion}>
      <Header
        title="Workout Plan"
        subtitle="Your active weekly split. Start workouts, review exercises, edit days, and keep the plan clean."
        right={<Button variant="secondary" onClick={() => setView('templates')}>Templates</Button>}
      />
      {activeSession && <Card className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><Badge tone="success">Continue Workout</Badge><p className="mt-2 font-bold">{activeSession.dayName} • {sessionProgress(activeSession)}%</p></div><Button onClick={() => setView('gym')}>Open Gym Mode</Button></Card>}
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto]">
        <Input value={search} onChange={setSearch} placeholder="Search exercises, days, muscle groups..." />
        <Button variant="secondary" onClick={() => setView('templates')}>Manage Plan</Button>
      </div>
      <div className="grid gap-4">
        {filteredDays.length === 0 && <EmptyState title="No search results" message="Try another exercise name, workout day, focus area, or muscle group." />}
        {filteredDays.map((day) => (
          <WorkoutDayCard
            key={day.id}
            day={day}
            sessions={sessions}
            settings={settings}
            onStart={() => startWorkout(day)}
            onAddExercise={() => addExerciseToDay(day.id)}
            onEditDay={(patch) => updateTemplateDay(day.id, (draft) => ({ ...draft, ...patch }))}
            onUpdateExercise={(exerciseId, patch) => updateExerciseInTemplate(day.id, exerciseId, patch)}
            onDeleteExercise={(exerciseId) => setConfirm({ title: 'Delete exercise?', message: 'This removes the exercise from the template. Saved workout history will stay intact.', confirmLabel: 'Delete', action: () => updateTemplateDay(day.id, (draft) => ({ ...draft, exercises: draft.exercises.filter((exercise) => exercise.id !== exerciseId) })) })}
            onMoveExercise={(exerciseId, dir) => updateTemplateDay(day.id, (draft) => ({ ...draft, exercises: moveItem(draft.exercises, draft.exercises.findIndex((exercise) => exercise.id === exerciseId), dir) }))}
          />
        ))}
      </div>
    </motion.section>
  );
}

function WorkoutDayCard({ day, sessions, settings, onStart, onAddExercise, onEditDay, onUpdateExercise, onDeleteExercise, onMoveExercise }: {
  day: WorkoutDay;
  sessions: WorkoutSession[];
  settings: AppSettings;
  onStart: () => void;
  onAddExercise: () => void;
  onEditDay: (patch: Partial<WorkoutDay>) => void;
  onUpdateExercise: (exerciseId: string, patch: Partial<Exercise>) => void;
  onDeleteExercise: (exerciseId: string) => void;
  onMoveExercise: (exerciseId: string, dir: -1 | 1) => void;
}) {
  const [open, setOpen] = useState(true);
  if (day.type !== 'workout') return <RestDayCard day={day} />;
  return (
    <Card className="p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <button onClick={() => setOpen(!open)} className="text-left">
          <div className="flex flex-wrap items-center gap-2"><Badge>{day.weekday}</Badge><Badge tone="muted">{plannedWorkingSets(day)} Sets</Badge></div>
          <h2 className="mt-3 text-2xl font-black text-white">{day.name}</h2>
          <p className="text-sm text-white/55">{day.focus}</p>
        </button>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={onStart}>Start</Button>
          <Button variant="secondary" onClick={() => onEditDay({ name: window.prompt('Day name', day.name) || day.name, focus: window.prompt('Focus', day.focus) || day.focus })}>Edit</Button>
          <Button variant="ghost" onClick={onAddExercise}>Add Exercise</Button>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-4 grid gap-3">
              {day.exercises.length === 0 && <EmptyState title="No exercises yet" message="Add an exercise to make this workout day usable." action={<Button onClick={onAddExercise}>Add Exercise</Button>} />}
              {day.exercises.map((exercise, index) => (
                <ExercisePlanCard key={exercise.id} index={index} exercise={exercise} sessions={sessions} settings={settings} onUpdate={(patch) => onUpdateExercise(exercise.id, patch)} onDelete={() => onDeleteExercise(exercise.id)} onMove={(dir) => onMoveExercise(exercise.id, dir)} />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

function ExercisePlanCard({ index, exercise, sessions, settings, onUpdate, onDelete, onMove }: { index: number; exercise: Exercise; sessions: WorkoutSession[]; settings: AppSettings; onUpdate: (patch: Partial<Exercise>) => void; onDelete: () => void; onMove: (dir: -1 | 1) => void }) {
  const last = getLastExerciseLog(sessions, exercise.name);
  return (
    <div className="rounded-3xl border border-white/8 bg-white/[.035] p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2"><Badge tone="muted">#{index + 1}</Badge><Badge>{exercise.muscleGroup}</Badge><Badge tone="muted">{exercise.workingSets} × {exercise.repRange}</Badge></div>
          <h3 className="mt-2 text-lg font-black text-white">{exercise.name}</h3>
          <p className="mt-1 text-xs text-white/45">{settings.showPreviousComparison ? (last ? `Last time: ${bestSetText(last.exercise)}` : 'First time logging this exercise') : exercise.equipment ?? 'No equipment set'}</p>
          {exercise.note && <p className="mt-1 text-xs font-semibold text-white/65">Note: {exercise.note}</p>}
        </div>
        <div className="flex gap-1">
          <IconButton label="Move up" onClick={() => onMove(-1)}>↑</IconButton>
          <IconButton label="Move down" onClick={() => onMove(1)}>↓</IconButton>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => onUpdate({ name: window.prompt('Exercise name', exercise.name) || exercise.name, repRange: window.prompt('Rep range', exercise.repRange) || exercise.repRange, workingSets: Number(window.prompt('Working sets', String(exercise.workingSets))) || exercise.workingSets })}>Edit</Button>
        <Button variant="ghost" onClick={() => onUpdate({ muscleGroup: (window.prompt(`Muscle group (${muscleGroups.join(', ')})`, exercise.muscleGroup) || exercise.muscleGroup) as MuscleGroup })}>Muscle</Button>
        <Button variant="ghost" onClick={() => onUpdate({ note: window.prompt('Exercise note', exercise.note ?? '') || '' })}>Note</Button>
        <Button variant="danger" onClick={onDelete}>Delete</Button>
      </div>
    </div>
  );
}

function RestDayCard({ day, compact = false }: { day: WorkoutDay; compact?: boolean }) {
  return (
    <Card className={compact ? 'mt-4' : ''}>
      <div className="flex flex-wrap items-center gap-2"><Badge tone="muted">{day.weekday}</Badge><Badge>{day.type === 'free' ? 'Optional' : 'Rest Day'}</Badge></div>
      <h2 className="mt-3 text-2xl font-black text-white">{day.focus}</h2>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {(day.recoveryChecklist ?? []).map((item) => <div key={item} className="rounded-2xl border border-white/8 bg-white/[.04] p-3 text-sm text-white/65">✓ {item}</div>)}
      </div>
    </Card>
  );
}

function GymModePage({ activeSession, sessions, settings, setSettings, setView, updateActiveSession, markSet, markWarmupSet, addWorkingSet, removeWorkingSet, addWarmupSet, removeWarmupSet, completeCurrentSet, skipExercise, setSelectedExercise, setConfirm }: {
  activeSession: WorkoutSession | null;
  sessions: WorkoutSession[];
  settings: AppSettings;
  setSettings: (settings: AppSettings) => void;
  setView: (view: View) => void;
  updateActiveSession: (updater: (session: WorkoutSession) => WorkoutSession) => void;
  markSet: (exerciseIndex: number, setIndex: number, set: WorkingSet) => void;
  markWarmupSet: (exerciseIndex: number, setIndex: number, set: WarmupSet) => void;
  addWorkingSet: (exerciseIndex: number) => void;
  removeWorkingSet: (exerciseIndex: number, setIndex: number) => void;
  addWarmupSet: (exerciseIndex: number) => void;
  removeWarmupSet: (exerciseIndex: number, setIndex: number) => void;
  completeCurrentSet: () => void;
  skipExercise: (exerciseIndex: number) => void;
  setSelectedExercise: (name: string) => void;
  setConfirm: (confirm: ConfirmState) => void;
}) {
  const [warmupsOpen, setWarmupsOpen] = useState(true);
  if (!activeSession) {
    return <motion.section {...pageMotion}><Header title="Gym Mode" subtitle="No active workout session right now." /><EmptyState title="No active workout session" message="Start a workout from the Dashboard or Workout Plan. Once started, Gym Mode will autosave every input and restore after refresh." action={<Button onClick={() => setView('workout')}>Choose Workout</Button>} /></motion.section>;
  }
  const exercise = activeSession.exercises[activeSession.currentExerciseIndex];
  const progress = sessionProgress(activeSession);
  const comparison = settings.showPreviousComparison && exercise ? compareWithPrevious(sessions, exercise.name, exercise.workingSets) : '';
  const prBadges = exercise?.workingSets.flatMap((set) => set.prBadges ?? []) ?? [];
  return (
    <motion.section {...pageMotion} className="pb-40 md:pb-6">
      <div className="sticky top-[69px] z-20 -mx-3 mb-4 border-b border-white/10 bg-black/72 px-3 py-3 backdrop-blur-xl md:static md:mx-0 md:rounded-3xl md:border md:bg-white/[.035]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.18em] text-white/35">Gym Mode</p>
            <h1 className="truncate text-xl font-black text-white">{activeSession.dayName}</h1>
            <p className="text-xs text-white/45">{activeSession.focus}</p>
          </div>
          <div className="text-right">
            <div className="text-2xl font-black text-white">{formatDuration(activeSession.durationSeconds)}</div>
            <SaveStatus status="Auto-saving" />
          </div>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <ProgressBar value={progress} className="flex-1" />
          <span className="text-sm font-black text-white">{progress}%</span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="grid gap-4">
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>Exercise {activeSession.currentExerciseIndex + 1}/{activeSession.exercises.length}</Badge>
                  <Badge tone="muted">{exercise.muscleGroup}</Badge>
                  {prBadges.length > 0 && <Badge tone="pr">NEW PR</Badge>}
                </div>
                <h2 className="mt-4 text-3xl font-black tracking-tight text-white">{exercise.name}</h2>
                <p className="mt-2 text-sm text-white/55">Target reps: {exercise.repRange} {exercise.note ? `• ${exercise.note}` : ''}</p>
              </div>
              <IconButton label="Exercise history" onClick={() => setSelectedExercise(exercise.name)}>◷</IconButton>
            </div>
            {comparison && <div className="mt-4 rounded-3xl border border-white/10 bg-white/[.045] p-3 text-sm font-semibold text-white/68">{comparison}</div>}
            {exercise.formNotes && <div className="mt-3 rounded-3xl border border-white/8 bg-white/[.035] p-3 text-sm text-white/52">Form: {exercise.formNotes}</div>}
          </Card>

          {settings.showWarmups && (
            <Card>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[.18em] text-white/35">Warm-up Sets</p>
                  <p className="mt-1 text-sm text-white/50">Optional and not counted for PRs or main volume.</p>
                </div>
                <Button variant="ghost" onClick={() => setWarmupsOpen(!warmupsOpen)}>{warmupsOpen ? 'Hide' : 'Show'}</Button>
              </div>
              <AnimatePresence initial={false}>
                {warmupsOpen && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="mt-4 grid gap-3 overflow-hidden">
                    {exercise.warmupSets.length === 0 && <p className="rounded-3xl border border-white/8 bg-white/[.035] p-4 text-sm text-white/45">No warm-up sets yet.</p>}
                    {exercise.warmupSets.map((set, index) => <WarmupSetRow key={set.id} set={set} index={index} unit={settings.weightUnit} onChange={(next) => markWarmupSet(activeSession.currentExerciseIndex, index, next)} onDelete={() => removeWarmupSet(activeSession.currentExerciseIndex, index)} />)}
                    <Button variant="secondary" onClick={() => addWarmupSet(activeSession.currentExerciseIndex)}>Add Warm-up Set</Button>
                  </motion.div>
                )}
              </AnimatePresence>
            </Card>
          )}

          <Card>
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.18em] text-white/35">Working Sets</p>
                <p className="mt-1 text-sm text-white/50">Current set: {Math.min(activeSession.currentSetIndex + 1, exercise.workingSets.length)}</p>
              </div>
              <Button variant="secondary" onClick={() => addWorkingSet(activeSession.currentExerciseIndex)}>Add Set</Button>
            </div>
            <div className="grid gap-3">
              {exercise.workingSets.map((set, index) => <SetRow key={set.id} set={set} index={index} unit={settings.weightUnit} onChange={(next) => markSet(activeSession.currentExerciseIndex, index, next)} onDelete={() => removeWorkingSet(activeSession.currentExerciseIndex, index)} canDelete={exercise.workingSets.length > 1 && index >= plannedSetCountForExercise(exercise)} />)}
            </div>
          </Card>
        </div>

        <div className="grid gap-4 self-start lg:sticky lg:top-4">
          <RestTimer session={activeSession} updateSession={updateActiveSession} settings={settings} />
          <Card>
            <p className="text-xs font-bold uppercase tracking-[.18em] text-white/35">Session Stats</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <MiniMetric label="Sets" value={`${completedWorkingSets(activeSession)}/${plannedWorkingSets(activeSession)}`} />
              <MiniMetric label="Volume" value={`${Math.round(sessionVolume(activeSession))}kg`} />
              <MiniMetric label="Skipped" value={skippedExercises(activeSession)} />
              <MiniMetric label="PRs" value={activeSession.exercises.flatMap((item) => item.workingSets.flatMap((set) => set.prBadges ?? [])).length} />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant={activeSession.status === 'paused' ? 'success' : 'secondary'} onClick={() => updateActiveSession((session) => ({ ...session, status: session.status === 'paused' ? 'active' : 'paused' }))}>{activeSession.status === 'paused' ? 'Continue' : 'Pause'}</Button>
              <Button variant="ghost" onClick={() => setSettings({ ...settings, autoStartRestTimer: !settings.autoStartRestTimer })}>Auto Rest: {settings.autoStartRestTimer ? 'On' : 'Off'}</Button>
              <Button variant={exercise.skipped ? 'danger' : 'ghost'} onClick={() => skipExercise(activeSession.currentExerciseIndex)}>{exercise.skipped ? 'Unskip Exercise' : 'Skip Exercise'}</Button>
            </div>
          </Card>
        </div>
      </div>

      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-black/88 px-3 pt-3 backdrop-blur-2xl md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4 gap-2">
          <Button variant="secondary" className="px-2" onClick={() => updateActiveSession((session) => ({ ...session, currentExerciseIndex: Math.max(0, session.currentExerciseIndex - 1), currentSetIndex: 0 }))}>Prev</Button>
          <Button className="col-span-2 px-2" onClick={completeCurrentSet}>Complete Set</Button>
          <Button variant="secondary" className="px-2" onClick={() => updateActiveSession((session) => ({ ...session, currentExerciseIndex: Math.min(session.exercises.length - 1, session.currentExerciseIndex + 1), currentSetIndex: 0 }))}>Next</Button>
        </div>
        <div className="mx-auto mt-2 grid max-w-md grid-cols-2 gap-2">
          <Button variant="ghost" onClick={() => updateActiveSession((session) => ({ ...session, restTimer: { ...session.restTimer, remainingSeconds: session.restTimer.selectedSeconds, running: true } }))}>Start Rest</Button>
          <Button variant="danger" onClick={() => setConfirm({ title: 'Finish workout?', message: 'You will review your workout summary before saving it to history.', confirmLabel: 'Finish', action: () => setView('finish') })}>Finish Workout</Button>
        </div>
      </div>

      <div className="mt-4 hidden gap-3 md:flex">
        <Button variant="secondary" onClick={() => updateActiveSession((session) => ({ ...session, currentExerciseIndex: Math.max(0, session.currentExerciseIndex - 1), currentSetIndex: 0 }))}>Previous Exercise</Button>
        <Button onClick={completeCurrentSet}>Complete Set</Button>
        <Button variant="secondary" onClick={() => updateActiveSession((session) => ({ ...session, restTimer: { ...session.restTimer, remainingSeconds: session.restTimer.selectedSeconds, running: true } }))}>Start Rest Timer</Button>
        <Button variant="secondary" onClick={() => updateActiveSession((session) => ({ ...session, currentExerciseIndex: Math.min(session.exercises.length - 1, session.currentExerciseIndex + 1), currentSetIndex: 0 }))}>Next Exercise</Button>
        <Button variant="danger" onClick={() => setView('finish')}>Finish Workout</Button>
      </div>
    </motion.section>
  );
}

function plannedSetCountForExercise(exercise: SessionExercise) {
  return Math.max(1, exercise.workingSets.length - exercise.workingSets.filter((set) => !set.done && !set.reps && !set.weight && !set.note).length);
}

function FinishWorkoutPage({ activeSession, setView, updateActiveSession, sessions, bodyWeights, addBodyWeight, saveFinishedSession }: {
  activeSession: WorkoutSession | null;
  setView: (view: View) => void;
  updateActiveSession: (updater: (session: WorkoutSession) => WorkoutSession) => void;
  sessions: WorkoutSession[];
  bodyWeights: BodyWeightEntry[];
  addBodyWeight: (weight: string, date: string, note?: string) => void;
  saveFinishedSession: () => void;
}) {
  const today = dateKey();
  const [weight, setWeight] = useState(bodyWeights.find((entry) => entry.date === today)?.weight ?? activeSession?.bodyWeight ?? '');
  if (!activeSession) return <motion.section {...pageMotion}><EmptyState title="No workout to finish" message="Start a workout first, then return to this screen." /></motion.section>;
  const prs = detectSessionPRs(sessions, activeSession);
  return (
    <motion.section {...pageMotion}>
      <Header title="Workout Complete" subtitle="Review the session, add body weight and notes, then save it to history." />
      <Card className="p-5">
        <Badge tone="pr">Complete</Badge>
        <h2 className="mt-4 text-3xl font-black text-white">{activeSession.dayName} — {activeSession.focus}</h2>
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <MiniMetric label="Duration" value={formatDuration(activeSession.durationSeconds)} />
          <MiniMetric label="Sets" value={`${completedWorkingSets(activeSession)} / ${plannedWorkingSets(activeSession)}`} />
          <MiniMetric label="Volume" value={`${Math.round(sessionVolume(activeSession))}kg`} />
          <MiniMetric label="PRs" value={prs.length} />
          <MiniMetric label="Exercises" value={`${completedExercises(activeSession)} / ${activeSession.exercises.length}`} />
          <MiniMetric label="Skipped" value={skippedExercises(activeSession)} />
        </div>
      </Card>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="text-lg font-black">Workout Notes</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Select label="Energy" value={activeSession.workoutNote.energy} options={['Low', 'Normal', 'High']} onChange={(value) => updateActiveSession((session) => ({ ...session, workoutNote: { ...session.workoutNote, energy: value as 'Low' | 'Normal' | 'High' } }))} />
            <Select label="Sleep" value={activeSession.workoutNote.sleep} options={['Bad', 'Okay', 'Good']} onChange={(value) => updateActiveSession((session) => ({ ...session, workoutNote: { ...session.workoutNote, sleep: value as 'Bad' | 'Okay' | 'Good' } }))} />
            <Select label="Rating" value={String(activeSession.workoutNote.rating)} options={['1', '2', '3', '4', '5']} onChange={(value) => updateActiveSession((session) => ({ ...session, workoutNote: { ...session.workoutNote, rating: Number(value) } }))} />
          </div>
          <div className="mt-3">
            <TextArea value={activeSession.workoutNote.notes} onChange={(notes) => updateActiveSession((session) => ({ ...session, workoutNote: { ...session.workoutNote, notes } }))} placeholder="Back felt strong today. Shoulder press was weak. Repeat same weight next week." />
          </div>
        </Card>
        <Card>
          <h3 className="text-lg font-black">Body Weight</h3>
          <p className="mt-1 text-sm text-white/50">Attach today’s weight to this session.</p>
          <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
            <Input value={weight} onChange={setWeight} type="number" placeholder="82.4" />
            <Button variant="secondary" onClick={() => { addBodyWeight(weight, today); updateActiveSession((session) => ({ ...session, bodyWeight: weight })); }}>Attach</Button>
          </div>
          <div className="mt-4 grid gap-2">
            {prs.length === 0 ? <p className="rounded-3xl border border-white/8 bg-white/[.035] p-4 text-sm text-white/45">No PRs detected in this workout yet.</p> : prs.slice(0, 6).map((pr) => <div key={pr.id} className="rounded-2xl border border-white/10 bg-white/[.05] p-3 text-sm"><Badge tone="pr">{pr.type}</Badge><span className="ml-2 font-semibold">{pr.exerciseName}</span></div>)}
          </div>
        </Card>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Button variant="secondary" onClick={() => setView('gym')}>Back to Gym Mode</Button>
        <Button variant="secondary" onClick={() => setView('history')}>View History</Button>
        <Button onClick={saveFinishedSession}>Save Session</Button>
      </div>
    </motion.section>
  );
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return <label><span className="mb-1 block text-[11px] font-bold uppercase tracking-[.16em] text-white/35">{label}</span><select value={value} onChange={(event) => onChange(event.target.value)} className="h-12 w-full rounded-2xl px-3">{options.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>;
}

function HistoryPage({ activeTemplate, sessions, allPRs, selectedExercise, setSelectedExercise, historyFilter, setHistoryFilter, search, setSearch, setConfirm, setSessions }: {
  activeTemplate: WorkoutTemplate;
  sessions: WorkoutSession[];
  allPRs: ReturnType<typeof detectSessionPRs>;
  selectedExercise: string | null;
  setSelectedExercise: (name: string | null) => void;
  historyFilter: '7' | '30' | 'all';
  setHistoryFilter: (value: '7' | '30' | 'all') => void;
  search: string;
  setSearch: (value: string) => void;
  setConfirm: (confirm: ConfirmState) => void;
  setSessions: (updater: (prev: WorkoutSession[]) => WorkoutSession[]) => void;
}) {
  const exerciseNames = allExerciseNamesFromSessionsAndPlan(activeTemplate.days, sessions).filter((name) => name.toLowerCase().includes(search.toLowerCase()));
  const filteredSessions = sessions.filter((session) => `${session.dayName} ${session.focus} ${session.exercises.map((exercise) => exercise.name).join(' ')}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <motion.section {...pageMotion}>
      <Header title="Exercise History" subtitle="Search exercise logs, review saved sessions, and inspect PRs over time." />
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto]">
        <Input value={search} onChange={setSearch} placeholder="Search exercises, logs, PRs..." />
        <div className="grid grid-cols-3 gap-2">
          {(['7', '30', 'all'] as const).map((item) => <Button key={item} variant={historyFilter === item ? 'primary' : 'secondary'} onClick={() => setHistoryFilter(item)}>{item === 'all' ? 'All' : `${item}d`}</Button>)}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[.85fr_1.15fr]">
        <Card>
          <h2 className="mb-4 text-lg font-black">Exercises</h2>
          {exerciseNames.length === 0 && <EmptyState title="No exercise history yet" message="Complete a workout and your exercises will appear here." />}
          <div className="grid gap-2">
            {exerciseNames.map((name) => {
              const logs = filterLogsByDays(getExerciseLogs(sessions, name), historyFilter);
              const last = logs[0];
              return (
                <button key={name} onClick={() => setSelectedExercise(name)} className={`rounded-3xl border p-3 text-left transition ${selectedExercise === name ? 'border-white/28 bg-white/[.09]' : 'border-white/8 bg-white/[.035] hover:bg-white/[.06]'}`}>
                  <div className="flex items-center justify-between gap-3"><span className="font-bold text-white">{name}</span><Badge tone="muted">{logs.length} logs</Badge></div>
                  <p className="mt-1 text-xs text-white/45">{last ? `Last: ${bestSetText(last.exercise)} • ${formatDate(last.session.finishedAt ?? last.session.startedAt)}` : 'No saved logs yet'}</p>
                </button>
              );
            })}
          </div>
        </Card>
        <Card>
          <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-lg font-black">Saved Sessions</h2><Badge tone="muted">{filteredSessions.length}</Badge></div>
          {filteredSessions.length === 0 && <EmptyState title="No workout history yet" message="Finish and save your first workout. Your logs, volume, notes, and PRs will appear here." />}
          <div className="grid gap-3">
            {filteredSessions.map((session) => {
              const prs = detectSessionPRs(sessions.filter((item) => new Date(item.finishedAt ?? item.startedAt).getTime() < new Date(session.finishedAt ?? session.startedAt).getTime()), session);
              return (
                <div key={session.id} className="rounded-3xl border border-white/8 bg-white/[.035] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap gap-2"><Badge>{formatDate(session.finishedAt ?? session.startedAt)}</Badge>{prs.length > 0 && <Badge tone="pr">{prs.length} PR</Badge>}</div>
                      <h3 className="mt-3 text-xl font-black text-white">{session.dayName}</h3>
                      <p className="text-sm text-white/50">{session.focus} • {formatDuration(session.durationSeconds)} • {Math.round(sessionVolume(session))}kg</p>
                    </div>
                    <Button variant="danger" onClick={() => setConfirm({ title: 'Delete workout session?', message: 'This will remove this saved workout from history and PR calculations.', confirmLabel: 'Delete', action: () => setSessions((prev) => prev.filter((item) => item.id !== session.id)) })}>Delete</Button>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {session.exercises.slice(0, 6).map((exercise) => <div key={exercise.id} className="rounded-2xl border border-white/8 bg-black/20 p-3 text-sm"><span className="font-semibold text-white">{exercise.name}</span><p className="text-xs text-white/45">{bestSetText(exercise)} • {Math.round(exerciseVolume(exercise))}kg</p></div>)}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </motion.section>
  );
}

function ExerciseDetailModal({ exerciseName, sessions, activeTemplate, onClose, historyFilter }: { exerciseName: string | null; sessions: WorkoutSession[]; activeTemplate: WorkoutTemplate; onClose: () => void; historyFilter: '7' | '30' | 'all' }) {
  const exerciseFromPlan = activeTemplate.days.flatMap((day) => day.exercises).find((exercise) => exercise.name === exerciseName);
  const logs = exerciseName ? filterLogsByDays(getExerciseLogs(sessions, exerciseName), historyFilter) : [];
  const allSets = logs.flatMap((log) => log.exercise.workingSets.filter((set) => set.done && !set.skipped));
  const bestWeight = Math.max(0, ...allSets.map((set) => numberValue(set.weight)));
  const bestReps = Math.max(0, ...allSets.map((set) => numberValue(set.reps)));
  const bestVolume = Math.max(0, ...logs.map((log) => exerciseVolume(log.exercise)));
  const times = logs.length;
  return (
    <Modal open={!!exerciseName} onClose={onClose} title={exerciseName ?? 'Exercise'}>
      {!exerciseName ? null : (
        <div>
          <div className="flex flex-wrap gap-2">
            <Badge>{exerciseFromPlan?.muscleGroup ?? 'Exercise'}</Badge>
            {exerciseFromPlan?.equipment && <Badge tone="muted">{exerciseFromPlan.equipment}</Badge>}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MiniMetric label="Weight PR" value={`${bestWeight || '—'}kg`} />
            <MiniMetric label="Rep PR" value={bestReps || '—'} />
            <MiniMetric label="Best Volume" value={`${Math.round(bestVolume)}kg`} />
            <MiniMetric label="Times" value={times} />
          </div>
          {logs.length > 1 && <ProgressSparkline logs={logs} />}
          {exerciseFromPlan?.formNotes && <div className="mt-4 rounded-3xl border border-white/8 bg-white/[.035] p-4 text-sm text-white/55"><strong className="text-white">Form notes:</strong> {exerciseFromPlan.formNotes}</div>}
          <h3 className="mt-5 text-lg font-black">History</h3>
          <div className="mt-3 grid gap-3">
            {logs.length === 0 && <EmptyState title="No exercise history yet" message="Complete this exercise once and your progress will appear here." />}
            {logs.map(({ session, exercise }) => (
              <div key={`${session.id}-${exercise.id}`} className="rounded-3xl border border-white/8 bg-white/[.035] p-4">
                <div className="flex items-center justify-between gap-3"><div><p className="font-bold text-white">{formatFullDate(session.finishedAt ?? session.startedAt)}</p><p className="text-sm text-white/45">{session.dayName} • {session.focus}</p></div><Badge tone="muted">{Math.round(exerciseVolume(exercise))}kg</Badge></div>
                <div className="mt-3 grid gap-2">
                  {exercise.workingSets.filter((set) => set.done && !set.skipped).map((set, index) => <div key={set.id} className="rounded-2xl border border-white/8 bg-black/25 p-3 text-sm"><span className="font-semibold">Set {index + 1}: {set.weight}kg × {set.reps}</span> {set.prBadges?.map((badge) => <Badge key={badge} tone="pr" className="ml-2">{badge}</Badge>)}{set.note && <p className="text-xs text-white/45">{set.note}</p>}</div>)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}

function ProgressSparkline({ logs }: { logs: ReturnType<typeof getExerciseLogs> }) {
  const points = [...logs].reverse().map((log) => exerciseVolume(log.exercise));
  const max = Math.max(1, ...points);
  const width = 320;
  const height = 90;
  const path = points.map((value, index) => {
    const x = points.length === 1 ? width / 2 : (index / (points.length - 1)) * width;
    const y = height - (value / max) * (height - 14) - 7;
    return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
  }).join(' ');
  return (
    <div className="mt-4 rounded-3xl border border-white/8 bg-white/[.035] p-4">
      <p className="mb-3 text-xs font-bold uppercase tracking-[.18em] text-white/35">Volume trend</p>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-24 w-full overflow-visible">
        <path d={path} fill="none" stroke="currentColor" strokeWidth="3" className="text-white" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((value, index) => {
          const x = points.length === 1 ? width / 2 : (index / (points.length - 1)) * width;
          const y = height - (value / max) * (height - 14) - 7;
          return <circle key={`${value}-${index}`} cx={x} cy={y} r="4" fill="currentColor" className="text-white" />;
        })}
      </svg>
    </div>
  );
}

function CalendarPage({ sessions, bodyWeights, selectedCalendarDate, setSelectedCalendarDate, setView, setConfirm, setSessions }: {
  sessions: WorkoutSession[];
  bodyWeights: BodyWeightEntry[];
  selectedCalendarDate: string;
  setSelectedCalendarDate: (date: string) => void;
  setView: (view: View) => void;
  setConfirm: (confirm: ConfirmState) => void;
  setSessions: (updater: (prev: WorkoutSession[]) => WorkoutSession[]) => void;
}) {
  const now = new Date();
  const days = buildMonthDays(now.getFullYear(), now.getMonth());
  const selectedSessions = sessions.filter((session) => dateKey(new Date(session.finishedAt ?? session.startedAt)) === selectedCalendarDate);
  const selectedWeight = bodyWeights.find((entry) => entry.date === selectedCalendarDate);
  return (
    <motion.section {...pageMotion}>
      <Header title="Calendar / Log" subtitle="See completed workouts, PR days, rest or missed days, and body weight entries by date." right={<Button variant="secondary" onClick={() => setView('weight')}>Body Weight</Button>} />
      <Card>
        <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-lg font-black">{now.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2><Badge tone="muted">Completed • PR • Weight</Badge></div>
        <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-bold uppercase tracking-[.12em] text-white/35">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d}>{d}</div>)}
        </div>
        <div className="mt-2 grid grid-cols-7 gap-2">
          {days.map((day, index) => {
            if (!day) return <div key={`blank-${index}`} />;
            const key = dateKey(day);
            const daySessions = sessions.filter((session) => dateKey(new Date(session.finishedAt ?? session.startedAt)) === key);
            const hasPR = daySessions.some((session) => session.exercises.some((exercise) => exercise.workingSets.some((set) => (set.prBadges ?? []).length > 0)));
            const hasWeight = bodyWeights.some((entry) => entry.date === key);
            const selected = selectedCalendarDate === key;
            return (
              <motion.button whileTap={{ scale: 0.95 }} key={key} onClick={() => setSelectedCalendarDate(key)} className={`min-h-20 rounded-3xl border p-2 text-left ${selected ? 'border-white/35 bg-white text-black' : 'border-white/8 bg-white/[.035] text-white'}`}>
                <span className="text-sm font-black">{day.getDate()}</span>
                <div className="mt-2 flex flex-wrap gap-1">
                  {daySessions.length > 0 && <span className={`h-2 w-2 rounded-full ${selected ? 'bg-black' : 'bg-white'}`} />}
                  {hasPR && <span className={`h-2 w-2 rounded-full ${selected ? 'bg-black/60' : 'bg-white/60'}`} />}
                  {hasWeight && <span className={`h-2 w-2 rounded-full ${selected ? 'bg-black/30' : 'bg-white/30'}`} />}
                </div>
              </motion.button>
            );
          })}
        </div>
      </Card>
      <Card className="mt-4">
        <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-black">{selectedCalendarDate}</h2>{selectedWeight && <Badge>{selectedWeight.weight}kg</Badge>}</div>
        {selectedSessions.length === 0 && !selectedWeight && <EmptyState title="No calendar logs yet" message="No saved workout or body weight entry exists for this date." />}
        <div className="mt-4 grid gap-3">
          {selectedSessions.map((session) => (
            <div key={session.id} className="rounded-3xl border border-white/8 bg-white/[.035] p-4">
              <div className="flex items-start justify-between gap-3"><div><h3 className="text-xl font-black">{session.dayName}</h3><p className="text-sm text-white/50">{session.focus} • {formatDuration(session.durationSeconds)} • {Math.round(sessionVolume(session))}kg</p></div><Button variant="danger" onClick={() => setConfirm({ title: 'Delete workout session?', message: 'This removes this log from calendar, history, and PR calculations.', confirmLabel: 'Delete', action: () => setSessions((prev) => prev.filter((item) => item.id !== session.id)) })}>Delete</Button></div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {session.exercises.map((exercise) => <div key={exercise.id} className="rounded-2xl border border-white/8 bg-black/25 p-3 text-sm"><span className="font-semibold">{exercise.name}</span><p className="text-xs text-white/45">{bestSetText(exercise)}</p></div>)}
              </div>
              {session.workoutNote.notes && <p className="mt-3 rounded-2xl border border-white/8 bg-white/[.035] p-3 text-sm text-white/55">{session.workoutNote.notes}</p>}
            </div>
          ))}
          {selectedWeight && <div className="rounded-3xl border border-white/8 bg-white/[.035] p-4"><Badge>Body Weight</Badge><p className="mt-2 text-2xl font-black">{selectedWeight.weight}kg</p>{selectedWeight.note && <p className="text-sm text-white/50">{selectedWeight.note}</p>}</div>}
        </div>
      </Card>
    </motion.section>
  );
}

function WeightPage({ bodyWeights, addBodyWeight, setConfirm, setBodyWeights }: { bodyWeights: BodyWeightEntry[]; addBodyWeight: (weight: string, date: string, note?: string) => void; setConfirm: (confirm: ConfirmState) => void; setBodyWeights: (updater: (prev: BodyWeightEntry[]) => BodyWeightEntry[]) => void }) {
  const [weight, setWeight] = useState('');
  const [date, setDate] = useState(dateKey());
  const [note, setNote] = useState('');
  const latest = latestBodyWeight(bodyWeights);
  const weekly = bodyWeightChange(bodyWeights, 7);
  const monthly = bodyWeightChange(bodyWeights, 30);
  return (
    <motion.section {...pageMotion}>
      <Header title="Body Weight Tracker" subtitle="Track weight by date, review weekly and monthly changes, and attach entries to workouts." />
      <div className="grid gap-4 lg:grid-cols-[.85fr_1.15fr]">
        <div className="grid gap-4 self-start">
          <StatCard label="Current Weight" value={latest ? `${latest.weight}kg` : '—'} hint={latest ? `Last entry ${formatDate(latest.date)}` : 'No entries yet'} />
          <div className="grid grid-cols-2 gap-4"><StatCard label="Weekly Change" value={`${weekly > 0 ? '+' : ''}${weekly.toFixed(1)}kg`} /><StatCard label="Monthly Change" value={`${monthly > 0 ? '+' : ''}${monthly.toFixed(1)}kg`} /></div>
          <Card>
            <h2 className="text-lg font-black">Add Entry</h2>
            <div className="mt-4 grid gap-3">
              <Input value={date} onChange={setDate} type="date" />
              <Input value={weight} onChange={setWeight} type="number" placeholder="82.4" />
              <Input value={note} onChange={setNote} placeholder="Optional note" />
              <Button onClick={() => { addBodyWeight(weight, date, note); setWeight(''); setNote(''); }}>Save Body Weight</Button>
            </div>
          </Card>
        </div>
        <Card>
          <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-lg font-black">History</h2><Button variant="danger" onClick={() => setConfirm({ title: 'Clear body weight history?', message: 'This removes all saved body weight entries. Workout sessions remain saved.', confirmLabel: 'Clear', action: () => setBodyWeights(() => []) })}>Clear</Button></div>
          {bodyWeights.length === 0 && <EmptyState title="No body weight entries yet" message="Add your first entry and weight change summaries will appear here." />}
          {bodyWeights.length > 1 && <BodyWeightChart entries={bodyWeights} />}
          <div className="mt-4 grid gap-2">
            {[...bodyWeights].sort((a, b) => b.date.localeCompare(a.date)).map((entry) => <div key={entry.id} className="flex items-center justify-between gap-3 rounded-3xl border border-white/8 bg-white/[.035] p-3"><div><p className="font-bold">{entry.weight}kg</p><p className="text-xs text-white/45">{entry.date} {entry.note ? `• ${entry.note}` : ''}</p></div><Button variant="danger" onClick={() => setConfirm({ title: 'Delete body weight entry?', message: 'This removes the selected body weight entry only.', confirmLabel: 'Delete', action: () => setBodyWeights((prev) => prev.filter((item) => item.id !== entry.id)) })}>Delete</Button></div>)}
          </div>
        </Card>
      </div>
    </motion.section>
  );
}

function BodyWeightChart({ entries }: { entries: BodyWeightEntry[] }) {
  const points = [...entries].sort((a, b) => a.date.localeCompare(b.date)).slice(-20).map((entry) => numberValue(entry.weight));
  const min = Math.min(...points);
  const max = Math.max(...points);
  const width = 340;
  const height = 100;
  const span = Math.max(1, max - min);
  const path = points.map((value, index) => {
    const x = points.length === 1 ? width / 2 : (index / (points.length - 1)) * width;
    const y = height - ((value - min) / span) * (height - 16) - 8;
    return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
  }).join(' ');
  return <div className="rounded-3xl border border-white/8 bg-white/[.035] p-4"><svg viewBox={`0 0 ${width} ${height}`} className="h-28 w-full"><path d={path} fill="none" stroke="currentColor" strokeWidth="3" className="text-white" strokeLinecap="round" strokeLinejoin="round" /></svg></div>;
}

function TemplatesPage({ templates, activeTemplateId, setActiveTemplateId, duplicateTemplate, createTemplate, setTemplates, setConfirm, addTemplateDay, activeTemplate, addExerciseToDay, updateExerciseInTemplate, updateTemplateDay }: {
  templates: WorkoutTemplate[];
  activeTemplateId: string;
  setActiveTemplateId: (id: string) => void;
  duplicateTemplate: (template: WorkoutTemplate) => void;
  createTemplate: () => void;
  setTemplates: (updater: (prev: WorkoutTemplate[]) => WorkoutTemplate[]) => void;
  setConfirm: (confirm: ConfirmState) => void;
  addTemplateDay: () => void;
  activeTemplate: WorkoutTemplate;
  addExerciseToDay: (dayId: string) => void;
  updateExerciseInTemplate: (dayId: string, exerciseId: string, patch: Partial<Exercise>) => void;
  updateTemplateDay: (dayId: string, updater: (day: WorkoutDay) => WorkoutDay) => void;
}) {
  const active = templates.filter((template) => !template.archived);
  const archived = templates.filter((template) => template.archived);
  return (
    <motion.section {...pageMotion}>
      <Header title="Workout Templates" subtitle="Create, duplicate, archive, restore, and edit workout plans. Your current split is the active default template." right={<Button onClick={createTemplate}>Create Template</Button>} />
      <div className="grid gap-4 lg:grid-cols-[.8fr_1.2fr]">
        <Card>
          <h2 className="mb-4 text-lg font-black">Templates</h2>
          <div className="grid gap-3">
            {active.map((template) => <TemplateRow key={template.id} template={template} active={template.id === activeTemplateId} onSetActive={() => setActiveTemplateId(template.id)} onDuplicate={() => duplicateTemplate(template)} onArchive={() => setConfirm({ title: 'Archive workout template?', message: 'This hides the template from active choices. You can restore it later.', confirmLabel: 'Archive', action: () => setTemplates((prev) => prev.map((item) => item.id === template.id ? { ...item, archived: true } : item)) })} onDelete={() => setConfirm({ title: 'Delete workout template?', message: 'This permanently deletes the template. Saved workout history remains.', confirmLabel: 'Delete', action: () => setTemplates((prev) => prev.filter((item) => item.id !== template.id)) })} />)}
            {archived.length === 0 && <EmptyState title="No archived templates" message="Archived workout templates will appear here when you hide them." />}
            {archived.map((template) => <TemplateRow key={template.id} template={template} active={false} archived onSetActive={() => setActiveTemplateId(template.id)} onDuplicate={() => duplicateTemplate(template)} onArchive={() => setTemplates((prev) => prev.map((item) => item.id === template.id ? { ...item, archived: false } : item))} onDelete={() => setConfirm({ title: 'Delete workout template?', message: 'This permanently deletes the archived template.', confirmLabel: 'Delete', action: () => setTemplates((prev) => prev.filter((item) => item.id !== template.id)) })} />)}
          </div>
        </Card>
        <Card>
          <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-lg font-black">Edit Active Template</h2><p className="text-sm text-white/45">{activeTemplate.name}</p></div><Button variant="secondary" onClick={addTemplateDay}>Add Day</Button></div>
          <div className="grid gap-3">
            {activeTemplate.days.length === 0 && <EmptyState title="No days yet" message="Add a workout day to build this template." action={<Button onClick={addTemplateDay}>Add Day</Button>} />}
            {activeTemplate.days.map((day) => <div key={day.id} className="rounded-3xl border border-white/8 bg-white/[.035] p-4"><div className="flex items-start justify-between gap-3"><div><Badge>{day.weekday}</Badge><h3 className="mt-2 text-xl font-black">{day.name}</h3><p className="text-sm text-white/45">{day.focus}</p></div><div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => updateTemplateDay(day.id, (draft) => ({ ...draft, name: window.prompt('Day name', draft.name) || draft.name, focus: window.prompt('Focus', draft.focus) || draft.focus }))}>Edit</Button><Button variant="ghost" onClick={() => addExerciseToDay(day.id)}>Add Exercise</Button></div></div><div className="mt-3 grid gap-2">{day.exercises.map((exercise) => <div key={exercise.id} className="rounded-2xl border border-white/8 bg-black/25 p-3"><div className="flex items-center justify-between gap-3"><div><p className="font-bold">{exercise.name}</p><p className="text-xs text-white/45">{exercise.muscleGroup} • {exercise.workingSets} × {exercise.repRange}</p></div><Button variant="ghost" onClick={() => updateExerciseInTemplate(day.id, exercise.id, { name: window.prompt('Exercise name', exercise.name) || exercise.name, workingSets: Number(window.prompt('Working sets', String(exercise.workingSets))) || exercise.workingSets, repRange: window.prompt('Rep range', exercise.repRange) || exercise.repRange })}>Edit</Button></div></div>)}</div></div>)}
          </div>
        </Card>
      </div>
    </motion.section>
  );
}

function TemplateRow({ template, active, archived, onSetActive, onDuplicate, onArchive, onDelete }: { template: WorkoutTemplate; active: boolean; archived?: boolean; onSetActive: () => void; onDuplicate: () => void; onArchive: () => void; onDelete: () => void }) {
  return <div className={`rounded-3xl border p-4 ${active ? 'border-white/25 bg-white/[.08]' : 'border-white/8 bg-white/[.035]'}`}><div className="flex items-start justify-between gap-3"><div><div className="flex gap-2">{active && <Badge tone="pr">Active</Badge>}{archived && <Badge tone="muted">Archived</Badge>}</div><h3 className="mt-2 text-lg font-black">{template.name}</h3><p className="text-xs text-white/45">{template.days.length} days • updated {formatDate(template.updatedAt)}</p></div></div><div className="mt-3 flex flex-wrap gap-2"><Button variant="secondary" onClick={onSetActive}>Set Active</Button><Button variant="ghost" onClick={onDuplicate}>Duplicate</Button><Button variant="ghost" onClick={onArchive}>{archived ? 'Restore' : 'Archive'}</Button><Button variant="danger" onClick={onDelete}>Delete</Button></div></div>;
}

function SettingsPage({ settings, setSettings, exportData, importData, backupMeta, setConfirm, resetAllData, setView, templates, activeTemplateId }: {
  settings: AppSettings;
  setSettings: (settings: AppSettings) => void;
  exportData: () => void;
  importData: (event: ChangeEvent<HTMLInputElement>) => void;
  backupMeta: BackupMeta;
  setConfirm: (confirm: ConfirmState) => void;
  resetAllData: () => void;
  setView: (view: View) => void;
  templates: WorkoutTemplate[];
  activeTemplateId: string;
}) {
  const fileInputId = 'backup-import-input';
  const backupPayload = JSON.stringify({ version: '1.0.0', exportedAt: new Date().toISOString(), templates, activeTemplateId, settings }, null, 2);
  return (
    <motion.section {...pageMotion}>
      <Header title="Settings" subtitle="Keep the app simple, local, and safe. Control units, timer behavior, display options, backup, import, and reset tools." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-lg font-black">Preferences</h2>
          <div className="mt-4 grid gap-3">
            <Select label="Weight Unit" value={settings.weightUnit} options={['kg', 'lb']} onChange={(value) => setSettings({ ...settings, weightUnit: value as 'kg' | 'lb' })} />
            <Select label="Default Rest Timer" value={String(settings.defaultRestSeconds)} options={['60', '90', '120', '180']} onChange={(value) => setSettings({ ...settings, defaultRestSeconds: Number(value) })} />
            <Toggle label="Auto-start rest timer after completing set" checked={settings.autoStartRestTimer} onChange={(value) => setSettings({ ...settings, autoStartRestTimer: value })} />
            <Toggle label="Show warm-up sets" checked={settings.showWarmups} onChange={(value) => setSettings({ ...settings, showWarmups: value })} />
            <Toggle label="Show previous workout comparison" checked={settings.showPreviousComparison} onChange={(value) => setSettings({ ...settings, showPreviousComparison: value })} />
            <Toggle label="Enable PR detection" checked={settings.enablePRDetection} onChange={(value) => setSettings({ ...settings, enablePRDetection: value })} />
            <Toggle label="Enable workout reminders UI" checked={settings.enableWorkoutRemindersUI} onChange={(value) => setSettings({ ...settings, enableWorkoutRemindersUI: value })} />
            <Select label="Theme Mode" value={settings.themeMode} options={['pure-black', 'soft-black']} onChange={(value) => setSettings({ ...settings, themeMode: value as 'pure-black' | 'soft-black' })} />
          </div>
        </Card>
        <Card>
          <h2 className="text-lg font-black">Data Backup</h2>
          <p className="mt-2 rounded-3xl border border-white/10 bg-white/[.04] p-4 text-sm leading-6 text-white/58">Your data is saved locally on this browser. Export a backup sometimes so you do not lose your progress.</p>
          <div className="mt-4 grid gap-3">
            <MiniMetric label="Last Backup" value={backupMeta.lastBackupAt ? formatDate(backupMeta.lastBackupAt) : 'Never'} />
            <Button onClick={exportData}>Export JSON Backup</Button>
            <Button variant="secondary" onClick={() => navigator.clipboard?.writeText(backupPayload)}>Copy Backup Snapshot</Button>
            <input id={fileInputId} type="file" accept="application/json" onChange={importData} className="hidden" />
            <Button variant="secondary" onClick={() => document.getElementById(fileInputId)?.click()}>Import Backup JSON</Button>
            <Button variant="secondary" onClick={() => setView('templates')}>Manage Templates</Button>
            <Button variant="danger" onClick={() => setConfirm({ title: 'Reset all data?', message: 'This clears templates, sessions, active workout, body weight history, settings, and backup metadata. Export a backup first if you need it.', confirmLabel: 'Reset All', action: resetAllData })}>Reset All Data</Button>
          </div>
          <p className="mt-4 text-xs text-white/35">App version 1.0.0 • LocalStorage only • No backend • No login</p>
        </Card>
      </div>
    </motion.section>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <button onClick={() => onChange(!checked)} className="flex items-center justify-between gap-4 rounded-3xl border border-white/8 bg-white/[.035] p-4 text-left"><span className="text-sm font-semibold text-white/70">{label}</span><span className={`relative h-7 w-12 rounded-full border transition ${checked ? 'border-white bg-white' : 'border-white/12 bg-white/8'}`}><span className={`absolute top-1 h-5 w-5 rounded-full transition ${checked ? 'left-6 bg-black' : 'left-1 bg-white/50'}`} /></span></button>;
}

function MuscleBalanceWidget({ balance, compact = false }: { balance: Record<MuscleGroup, number>; compact?: boolean }) {
  const max = Math.max(1, ...Object.values(balance));
  const entries = Object.entries(balance) as [MuscleGroup, number][];
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-black">Muscle Group Balance</h2><Badge tone="muted">Weekly sets</Badge></div>
      <div className={`grid gap-3 ${compact ? '' : 'sm:grid-cols-2'}`}>
        {entries.map(([group, sets]) => <div key={group}><div className="mb-1 flex justify-between text-sm"><span className="font-semibold text-white/72">{group}</span><span className="text-white/45">{sets}</span></div><ProgressBar value={(sets / max) * 100} /></div>)}
      </div>
    </Card>
  );
}

function BodyWeightPreview({ bodyWeights, onOpen }: { bodyWeights: BodyWeightEntry[]; onOpen: () => void }) {
  const latest = latestBodyWeight(bodyWeights);
  return <Card><div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-black">Body Weight</h2><Button variant="secondary" onClick={onOpen}>Open</Button></div>{latest ? <><p className="text-4xl font-black">{latest.weight}kg</p><p className="text-sm text-white/45">Latest entry {latest.date}</p>{bodyWeights.length > 1 && <BodyWeightChart entries={bodyWeights} />}</> : <EmptyState title="No body weight entries yet" message="Add your first body weight entry to track weekly and monthly changes." />}</Card>;
}

function ToastStack({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="fixed right-3 top-20 z-[60] grid gap-2">
      <AnimatePresence>
        {toasts.map((toast) => <motion.div key={toast.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className={`rounded-2xl border px-4 py-3 text-sm font-semibold shadow-soft ${toast.tone === 'danger' ? 'border-red-300/25 bg-red-950/80 text-red-50' : toast.tone === 'success' ? 'border-emerald-300/25 bg-emerald-950/80 text-emerald-50' : 'border-white/12 bg-black/85 text-white'}`}>{toast.message}</motion.div>)}
      </AnimatePresence>
    </div>
  );
}

function filterLogsByDays<T extends { session: WorkoutSession }>(logs: T[], filter: '7' | '30' | 'all') {
  if (filter === 'all') return logs;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - Number(filter));
  return logs.filter((log) => new Date(log.session.finishedAt ?? log.session.startedAt) >= cutoff);
}

function buildMonthDays(year: number, month: number) {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const days: (Date | null)[] = Array.from({ length: first.getDay() }).map(() => null);
  for (let day = 1; day <= last.getDate(); day += 1) days.push(new Date(year, month, day));
  return days;
}

function calculateStreak(sessions: WorkoutSession[]) {
  const keys = new Set(sessions.map((session) => dateKey(new Date(session.finishedAt ?? session.startedAt))));
  let streak = 0;
  const current = new Date();
  for (let i = 0; i < 365; i += 1) {
    const key = dateKey(current);
    if (!keys.has(key)) break;
    streak += 1;
    current.setDate(current.getDate() - 1);
  }
  return streak;
}

function moveItem<T>(items: T[], index: number, direction: -1 | 1) {
  const next = [...items];
  const target = index + direction;
  if (index < 0 || target < 0 || target >= next.length) return next;
  const item = next[index];
  next[index] = next[target];
  next[target] = item;
  return next;
}

export default App;
