# SyncWise

A smart study planner that tells you **what to study next**. Add your tasks, set your goals, and SyncWise ranks your to-do list using a transparent, adjustable rule engine, synced live across devices with Firebase.

Built with React 19, Vite, Tailwind CSS 4 and Firebase (Auth + Firestore).

## Features

- **SyncWise Dashboard**: the next task to do, reminders for overdue and soon-due tasks, summary tiles, and the rule-based recommended tasks with a reason badge
- **Goals & Milestones**: goals with a subject, target date, target hours, milestones and Active/Completed status; log hours as you study
- **Tasks & Subjects Manager**: add, edit, complete and delete tasks (title, description, subject, priority, due date, estimated duration, preferred study time) and manage subjects with credit hours
- **Study Schedule**: a weekly study timetable of recurring sessions (day, start and end time, subject, note), with overlap checks and planned hours per day and per week
- **Study Progress & Analytics**: a performance summary with a **Filter range** (this week, last week, last 30 days), a daily study hours chart, workload by subject and a completed tasks history
- **Rule-Based Engine Settings**: tune the ranking weights, preferred study period and daily study limit
- **Account & Sync Preferences**: profile, study reminders on/off, pause/resume real-time Firestore sync, sign out
- **Study materials**: attach notes, PDFs, images, Word or PowerPoint files (up to 10 MB each, 10 per task) to a task. Files are stored in Firebase Storage and listed on the task.
- **Study reminders**: the dashboard lists overdue tasks and tasks due within 24 hours. If the student allows browser notifications, SyncWise also shows one notification per day (what is overdue or due soon, and the next task) when the app is open. SyncWise has no background service, so it cannot notify while the app is closed.
- **Authentication** with Firebase Auth, including password reset by email

## How the recommendations work

`src/engine/ruleEngine.js` scores every non-completed task from 0-100 as a weighted average of four factors:

| Factor | Default weight | What it measures |
| --- | --- | --- |
| Deadline | 35 | Urgency: overdue = 100, due within 24h = 95, 72h = 75, 7 days = 50, otherwise 35 |
| Priority | 30 | High = 100, Medium = 65, Low = 30 |
| Duration & credit | 20 | Longer tasks and higher credit-hour subjects score higher |
| Preferred time | 15 | 100 if the task's preferred time matches the current time of day, else 40 |

`score = (urgency*w1 + priority*w2 + workload*w3 + prefTime*w4) / (w1+w2+w3+w4)`

Weights are editable on the **Rules** page and stored per user, and each recommendation shows a short reason (e.g. "Urgent & High Priority", "Overdue Attention").

## Getting started

**Prerequisites:** Node.js 20+ and a Firebase project with **Authentication** (Email/Password) and **Cloud Firestore** enabled.

```bash
git clone https://github.com/naqimaiman4-svg/syncwise-react.git
cd syncwise-react
npm install
cp .env.example .env   # then fill in your Firebase web app config
npm run dev            # http://localhost:5173
```

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |

## Firestore data model

```
users/{uid}                         fullName, email, programme, settings (weights, prefStudyTime, dailyMaxHours, realTimeSync, notificationsEnabled)
users/{uid}/subjects/{id}           subjectName, creditHours
users/{uid}/tasks/{id}              title, subjectId, priority, dueDate, estDuration, prefTime, status, completedAt, completedDateKey, materials
users/{uid}/goals/{id}              title, subjectId, targetHours, progressHours, targetDate (Timestamp), status, milestones, createdAt
users/{uid}/progress/{YYYY-MM-DD}   progressDate (Timestamp), hoursStudied, taskCompleted, updatedAt (one record per day)
users/{uid}/recommendations/{id}    taskId, title, score, reason, rank, dailyMaxHours, usedHours, generatedAt
```

**Study materials:** each file is stored in Firebase Storage at `users/{uid}/materials/{taskId}/{id}-{filename}`. The task keeps a `materials` list (`id`, `name`, `type`, `size`, `storagePath`, `uploadedAt`). Deleting a task also deletes its files.

**Progress:** completing a task sets `completedAt` / `completedDateKey` on the task and adds its estimated hours and one completed task to that day's `progress` record. Reopening the task takes them back out. The Analytics page reads these records for the daily study hours chart.

**Recommendations:** the rule engine ranks tasks, then fits them into the daily study limit (`dailyMaxHours`). The resulting plan, with each task's score and reason badge, is saved to `recommendations`.

## Study materials: set up Firebase Storage

1. In the Firebase console open **Build > Storage** and click **Get started**.
2. **Billing:** Cloud Storage for Firebase requires the pay-as-you-go **Blaze** plan. No-cost usage is still included on Blaze (Google's "Always Free" tier for default buckets in `US-CENTRAL1`, `US-EAST1` and `US-WEST1`), but a billing account is needed. Set a budget alert in Google Cloud Billing to be safe. Without Blaze, uploads fail and the rest of SyncWise keeps working.
3. Deploy the security rules in `storage.rules` (students can only read and change their own files, max 10 MB per upload):
   ```bash
   firebase deploy --only storage
   ```
4. Make sure `VITE_FIREBASE_STORAGE_BUCKET` is set in your `.env`.

## Security: set your Firestore rules

Firebase web API keys are identifiers, not secrets. **Your security rules are what protect user data.** The rules in `firestore.rules` restrict every student to their own documents under `users/{uid}`. Deploy them with:

```bash
firebase deploy --only firestore:rules
```

Keep `.env` out of git (it is in `.gitignore`); share `.env.example` instead.

## Project structure

```
src/
  App.jsx             auth gate, Firestore listeners, routing between views
  engine/             ruleEngine.js - task ranking
  firebase/           config.js - Firebase init (Auth, Firestore)
  components/         Sidebar, Topbar, AddTaskModal
  pages/              Login, Dashboard, Tasks, Goals, Schedule, Analytics, Rules, Settings
```

Secondary pages are lazy-loaded, and Firebase and React are split into separate vendor chunks.

## License

Add a license of your choice (e.g. MIT) if you plan to share this publicly.
