# Maceta

A mobile-first workout tracker (PWA) for 3-day/week strength programs. One tap logs a set, with last time's numbers already filled in.

React + Vite, works offline, no backend: everything is saved in your phone's browser storage.

## How it works

- **Today:** pick a day and tap Start workout. The next day in the rotation is already selected.
- **Workout:** one exercise at a time. Log set saves it, starts the prescribed rest and gets the next set ready. Supersets switch partners for you.
- **Leave any time.** One workout stays open, with your half-typed numbers, clock and rest timer, through refreshes and phone locks.
- **Swap:** programmed alternatives only. Each variation keeps its own history.
- **Overview:** tap the workout title to jump, skip, resume, finish early or discard.
- **Progress:** plan weeks, days trained, charts and records per lift, and every past workout.
- **Avatar:** people, programs, lb/kg, rest, sound, photos, CSV export, Google Sheets sync.

## Programs

| Program | File | What it is |
| --- | --- | --- |
| **Raíz** | `src/data/programs/raiz.js` | 8 weeks, one version. 45 min with warm-up, then 15 min of massage and stretching. Lighter in weeks 5 and 8. |
| **Full-Body Strength** | `src/data/programs/fullBody.js` | The original program, Full (45 min) or Short (35 min). |

Weeks are counted in sessions (3 = 1 week), so missed days pause the plan. Restarting a program resets the week and keeps all history.

**Edit a program:** change its file in `src/data/programs/`. Every field is explained at the top of `src/data/program.js`. **Add one:** copy a file, give it a new `id` and new exercise ids, add it to `PROGRAMS`, and describe its exercises in `src/data/exerciseInfo.js`. Never change the ids of something you've logged.

**Rest rules:** main lifts 2 min, other straight sets 90s, supersets 75s after each round, "between sets" work none.

## Project structure

```
src/
├── App.jsx                 # Loads and saves data, decides which screen shows
├── index.css               # Design tokens and all styles
├── data/
│   ├── program.js          # Program list + shared rules (rest, weeks, starting weights)
│   ├── exerciseInfo.js     # Photos, instructions, equipment, swap choices
│   └── programs/           # The workouts
├── lib/
│   ├── session.js          # The open workout: log, undo, swap, skip, rest, finish
│   ├── stats.js            # Records, charts, plan progress
│   ├── format.js           # lb/kg and text formatting
│   ├── device.js           # Sound, vibration, screen on, keyboard
│   ├── storage.js, profiles.js, sheets.js
└── components/             # One file per screen or sheet
public/ex, public/fonts     # Photos and fonts, stored locally so they work offline
```

Weights are always stored in lb; kg is a display setting.

**Photos:** most come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (public domain dedication), converted to black and white. The squat and knee-extension crops come from the 2.0 UX spec. To replace one, save a file with the same name in `public/ex/`. Exercises without a matching photo show an icon. Fonts (Anton, Inter, IBM Plex Mono) are under the SIL Open Font License.

## Local development

Requires [Node.js](https://nodejs.org/) 18+.

```bash
npm install
npm run dev
```

Open the printed local URL in your browser.

```bash
npm run build      # production build -> dist/
npm run preview    # preview the production build locally
```

## Push to GitHub

This project's GitHub repo is currently named `Lechu-Lifts` (from before the app was renamed to Maceta). The app's on-screen branding, package name, and PWA manifest all say "Maceta" now, but the repo name itself hasn't changed — that's a manual rename on GitHub.com if you want it (see note below).

From inside the project folder:

```bash
git init
git add .
git commit -m "Rename app to Maceta"
git branch -M main
git remote add origin https://github.com/<your-username>/Lechu-Lifts.git
git push -u origin main
```

(If you're continuing in the same repo you already pushed to, skip `git init`/`remote add` — just commit and push as usual via GitHub Desktop.)

**If you also want to rename the GitHub repo to `Maceta`:** go to the repo → Settings → General → Repository name → rename it. Then update `BASE` in `vite.config.js` from `"/Lechu-Lifts/"` to `"/Maceta/"` (or whatever the new repo name is) so GitHub Pages asset paths still resolve correctly.

## Deploy (so you can open it on your phone)

### Option A: GitHub Pages (no third-party account needed)

This repo already includes a GitHub Actions workflow (`.github/workflows/deploy.yml`) that builds the app and publishes it to Pages automatically on every push to `main`.

1. Push the repo to GitHub (see above).
2. On GitHub.com, go to your repo → **Settings → Pages**.
3. Under **Build and deployment → Source**, change it from "Deploy from a branch" to **"GitHub Actions"**.
4. Push a commit (or go to the **Actions** tab and re-run the "Deploy to GitHub Pages" workflow). Once it finishes, your site is live at:
   `https://<your-username>.github.io/Lechu-Lifts/` (or `/Maceta/` if you renamed the repo — see below)
5. Every future `git push` to `main` re-deploys automatically.

Note: `vite.config.js` has `base: "/Lechu-Lifts/"` hardcoded, matching this repo's current name so assets resolve correctly under the Pages subpath. If you rename the GitHub repo, update `BASE` in `vite.config.js` to match.

### Option B: Vercel / Netlify (if you'd rather use one of those)

1. Go to [vercel.com](https://vercel.com) or [netlify.com](https://netlify.com), sign in with GitHub.
2. Import your repo — framework auto-detects as Vite, build command `npm run build`, output directory `dist`.
3. Deploy. You'll get a URL like `maceta.vercel.app`.

## Add to Home Screen (iPhone)

1. Open your deployed URL in **Safari** on your iPhone.
2. Tap the Share icon → **Add to Home Screen**.
3. Launch it from the home screen icon — it opens full-screen like a native app and works offline for logging (data syncs to history once you're back online, though since storage is local-only, offline logging always works regardless of connection).

## Google Sheets sync (optional)

Every logged workout can be appended to a Google Sheet. It's one-way (app → Sheet), uses a small Google Apps Script web app, and needs no Google Cloud project.

1. Create a blank Google Sheet. Open **Extensions → Apps Script**.
2. Replace the contents of `Code.gs` with `google-apps-script/Code.gs` from this repo, and change `TOKEN` to a long random string.
3. **Deploy → New deployment → Web app.** Execute as: **Me**. Who has access: **Anyone**. Deploy, authorize when prompted, and copy the URL ending in `/exec`.
4. In Maceta, tap your initial → **Google Sheets sync**, paste the URL and the same token, and tap **Sync all history** (backfills what you've already logged). New workouts then sync automatically when you finish them; if you're offline they queue and retry.

If you edit the script later, redeploy via **Deploy → Manage deployments → Edit → New version**.

Columns (tabs and headers are created automatically):

- **Sessions:** `session_id, logged_at, date, profile, day, day_title, sets_completed, total_sets, total_volume_lb, program`
- **Sets:** `session_id, logged_at, date, profile, day, exercise_id, exercise, set_number, weight_lb, reps, volume_lb, program`

The URL and token live in your phone's localStorage, not in the repo. Anyone with both could write to your Sheet, so don't share them.

## Data & privacy

Everything is stored locally in your phone's browser (`localStorage`) — nothing leaves your device, no account needed. This also means: clearing Safari's site data for this app, or switching phones, will reset your history. If you want cross-device sync later, swap out `src/lib/storage.js` for a Supabase- or Firebase-backed version; `App.jsx` doesn't need to change since it only calls `storage.get/set/delete`.
