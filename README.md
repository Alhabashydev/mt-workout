# MT Black Workout OS

A complete mobile-first personal workout tracker built with React, Vite, TypeScript, Tailwind CSS, Framer Motion, and LocalStorage.

## Features

- Mobile-first Gym Mode
- Start, pause, continue, finish workout sessions
- Active session recovery after refresh
- Set-by-set weight/reps tracking
- Warm-up sets separate from working sets
- Rest timer with custom options
- Auto-start rest timer setting
- Previous workout comparison
- PR detection badges
- Exercise history and detail modal
- Finish workout summary screen
- Workout notes, energy, sleep, rating
- Calendar/log page
- Body weight tracker and chart
- Weekly muscle group balance
- Workout template manager
- LocalStorage autosave
- JSON export/import backup tools
- Confirmation modals for dangerous actions
- Premium MT Black UI style

## Install

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Data

All data is saved locally in the browser using these LocalStorage keys:

- `workout_app_templates`
- `workout_app_active_template`
- `workout_app_sessions`
- `workout_app_active_session`
- `workout_app_bodyweight`
- `workout_app_settings`
- `workout_app_backup_meta`

Use Settings → Export JSON Backup to avoid losing progress.
"# mt-workout" 
