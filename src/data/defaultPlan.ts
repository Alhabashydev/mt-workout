import { AppSettings, WorkoutTemplate } from '../types';

export const uid = (prefix = 'id') => `${prefix}_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;

const now = new Date().toISOString();

export const defaultSettings: AppSettings = {
  weightUnit: 'kg',
  defaultRestSeconds: 120,
  autoStartRestTimer: true,
  showWarmups: true,
  showPreviousComparison: true,
  enablePRDetection: true,
  enableWorkoutRemindersUI: false,
  themeMode: 'pure-black',
};

export const createDefaultTemplate = (): WorkoutTemplate => ({
  id: 'tpl_current_upper_lower_split',
  name: 'Current Upper / Lower Split',
  createdAt: now,
  updatedAt: now,
  archived: false,
  days: [
    {
      id: 'day_sat_upper_a',
      weekday: 'Saturday',
      name: 'UPPER A',
      focus: 'Back + Delt Focus',
      type: 'workout',
      exercises: [
        { id: 'ex_lat_pulldown_a', name: 'Lat Pulldown', workingSets: 3, repRange: '6–8', startingWeight: '45', startingReps: '7', note: 'Failure', muscleGroup: 'Back', equipment: 'Cable machine', secondaryMuscles: ['Biceps'], formNotes: 'Drive elbows down, keep chest tall, control the stretch.' },
        { id: 'ex_tbar_row', name: 'T-Bar Row', workingSets: 2, repRange: '5–7', muscleGroup: 'Back', equipment: 'T-Bar row', secondaryMuscles: ['Biceps'], formNotes: 'Brace hard, pull to lower chest, avoid jerking.' },
        { id: 'ex_shoulder_press', name: 'Shoulder Press', workingSets: 2, repRange: '6–8', muscleGroup: 'Shoulders', equipment: 'Machine / dumbbells', secondaryMuscles: ['Triceps'] },
        { id: 'ex_fly_machine_a', name: 'Fly Machine', workingSets: 2, repRange: '8–10', startingWeight: '55', muscleGroup: 'Chest', equipment: 'Machine' },
        { id: 'ex_preacher_curl_a', name: 'Preacher Curl', workingSets: 2, repRange: '6–8', startingWeight: '40', note: 'PH', muscleGroup: 'Biceps', equipment: 'Machine / EZ bar' },
        { id: 'ex_triceps_pushdown_a', name: 'Triceps Pushdown', workingSets: 2, repRange: '6–8', startingWeight: '15', note: 'PH', muscleGroup: 'Triceps', equipment: 'Cable' },
        { id: 'ex_hammer_curl_a', name: 'Hammer Curl', workingSets: 2, repRange: '6–8', muscleGroup: 'Biceps', equipment: 'Dumbbells' },
      ],
    },
    {
      id: 'day_sun_lower_a',
      weekday: 'Sunday',
      name: 'LOWER A',
      focus: 'Hamstring Focus',
      type: 'workout',
      exercises: [
        { id: 'ex_barbell_rdl', name: 'Barbell RDL', workingSets: 2, repRange: '6–8', muscleGroup: 'Hamstrings', equipment: 'Barbell', secondaryMuscles: ['Glutes'], warmupSets: [{ id: uid('wu'), weight: '20', reps: '10', done: false }, { id: uid('wu'), weight: '40', reps: '8', done: false }] },
        { id: 'ex_pendulum_squat', name: 'Pendulum Squat', workingSets: 2, repRange: '6–8', muscleGroup: 'Quads', equipment: 'Machine' },
        { id: 'ex_seated_leg_curl_a', name: 'Seated Leg Curl', workingSets: 2, repRange: '7–9', muscleGroup: 'Hamstrings', equipment: 'Machine' },
        { id: 'ex_leg_extension_a', name: 'Leg Extension', workingSets: 3, repRange: '6–8', muscleGroup: 'Quads', equipment: 'Machine' },
        { id: 'ex_adduction_machine', name: 'Adduction Machine', workingSets: 2, repRange: '8–12', muscleGroup: 'Adductors', equipment: 'Machine' },
        { id: 'ex_seated_toe_press_a', name: 'Seated Toe Press', workingSets: 2, repRange: '10–15', muscleGroup: 'Calves', equipment: 'Machine' },
      ],
    },
    {
      id: 'day_mon_rest',
      weekday: 'Monday',
      name: 'REST',
      focus: 'Full Break Day',
      type: 'rest',
      recoveryChecklist: ['Sleep well', 'Drink water', 'Stretch lightly', 'Prepare for next workout'],
      exercises: [],
    },
    {
      id: 'day_tue_upper_b',
      weekday: 'Tuesday',
      name: 'UPPER B',
      focus: 'Chest Focus',
      type: 'workout',
      exercises: [
        { id: 'ex_incline_press', name: 'Incline Press', workingSets: 3, repRange: '6–8', muscleGroup: 'Chest', equipment: 'Machine / dumbbells', secondaryMuscles: ['Shoulders', 'Triceps'] },
        { id: 'ex_fly_machine_b', name: 'Fly Machine', workingSets: 2, repRange: '6–8', muscleGroup: 'Chest', equipment: 'Machine' },
        { id: 'ex_lat_pulldown_b', name: 'Lat Pulldown', workingSets: 2, repRange: '6–8', muscleGroup: 'Back', equipment: 'Cable machine' },
        { id: 'ex_rear_delt_fly', name: 'Rear Delt Fly', workingSets: 2, repRange: '8–10', muscleGroup: 'Shoulders', equipment: 'Machine / cables' },
        { id: 'ex_triceps_pushdown_b', name: 'Triceps Pushdown', workingSets: 2, repRange: '6–8', muscleGroup: 'Triceps', equipment: 'Cable' },
        { id: 'ex_preacher_curl_b', name: 'Preacher Curl', workingSets: 2, repRange: '6–8', muscleGroup: 'Biceps', equipment: 'Machine / EZ bar' },
        { id: 'ex_reverse_grip_curl', name: 'Reverse Grip Barbell Curl EZ Bar', workingSets: 2, repRange: '6–8', muscleGroup: 'Biceps', equipment: 'EZ bar' },
      ],
    },
    {
      id: 'day_wed_lower_b',
      weekday: 'Wednesday',
      name: 'LOWER B',
      focus: 'Quad / Glute Focus',
      type: 'workout',
      exercises: [
        { id: 'ex_squat', name: 'Squat', workingSets: 3, repRange: '6–8', muscleGroup: 'Quads', equipment: 'Barbell', secondaryMuscles: ['Glutes'], warmupSets: [{ id: uid('wu'), weight: '20', reps: '10', done: false }, { id: uid('wu'), weight: '40', reps: '8', done: false }, { id: uid('wu'), weight: '60', reps: '5', done: false }] },
        { id: 'ex_bulgarian_split_squat', name: 'Bulgarian Split Squat', workingSets: 2, repRange: '7–9', muscleGroup: 'Glutes', equipment: 'Dumbbells', secondaryMuscles: ['Quads'] },
        { id: 'ex_leg_extension_b', name: 'Leg Extension', workingSets: 2, repRange: '6–8', muscleGroup: 'Quads', equipment: 'Machine' },
        { id: 'ex_seated_leg_curl_b', name: 'Seated Leg Curl', workingSets: 2, repRange: '5–7', muscleGroup: 'Hamstrings', equipment: 'Machine' },
        { id: 'ex_seated_toe_press_b', name: 'Seated Toe Press', workingSets: 2, repRange: '10–15', muscleGroup: 'Calves', equipment: 'Machine' },
      ],
    },
    {
      id: 'day_thu_upper_c',
      weekday: 'Thursday',
      name: 'UPPER C',
      focus: 'Back Focus',
      type: 'workout',
      exercises: [
        { id: 'ex_pullups_or_lat', name: 'Pull-Ups or Lat Pulldown', workingSets: 3, repRange: '8–10', muscleGroup: 'Back', equipment: 'Pull-up bar / cable', secondaryMuscles: ['Biceps'] },
        { id: 'ex_seated_row', name: 'Seated Row', workingSets: 2, repRange: '6–8', muscleGroup: 'Back', equipment: 'Cable / machine' },
        { id: 'ex_fly_machine_c', name: 'Fly Machine', workingSets: 2, repRange: '8–10', muscleGroup: 'Chest', equipment: 'Machine' },
        { id: 'ex_lateral_raises', name: 'Lateral Raises', workingSets: 2, repRange: '8–10', muscleGroup: 'Shoulders', equipment: 'Dumbbells / cable' },
        { id: 'ex_preacher_curl_c', name: 'Preacher Curl', workingSets: 2, repRange: '6–8', muscleGroup: 'Biceps', equipment: 'Machine / EZ bar' },
        { id: 'ex_hammer_curl_c', name: 'Hammer Curl', workingSets: 2, repRange: '6–8', muscleGroup: 'Biceps', equipment: 'Dumbbells' },
        { id: 'ex_overhead_triceps', name: 'Overhead Triceps Extension', workingSets: 2, repRange: '6–8', muscleGroup: 'Triceps', equipment: 'Cable / dumbbell' },
      ],
    },
    {
      id: 'day_fri_free',
      weekday: 'Friday',
      name: 'FREE / REST',
      focus: 'Optional Rest or Free Day',
      type: 'free',
      recoveryChecklist: ['Walk lightly', 'Stretch tight muscles', 'Plan next week'],
      exercises: [],
    },
  ],
});
