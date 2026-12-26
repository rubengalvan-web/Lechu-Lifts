# Maceta

A mobile-first PWA workout tracker for 3-day/week strength programs, with more than one program to switch between. "Field log" / military logbook look — cream paper, olive/rust/ink palette, stencil headers, rubber-stamp "COMPLETE" animation on finishing a session.

Built with Vite + React + Tailwind, installable to your phone's home screen, works fully offline with no backend — all data lives in your browser's `localStorage` on your device.

## Features

- Multiple local profiles — anyone can add their name and log their own workouts on the same device, no login required (see below)
- Several programs: switch from the program bar in the header; each keeps its own weights, in-progress sessions and history
- Day I / II / III tabs, each with its own exercise list, sets, weight/reps inputs
- Progress bar + set-completion tracking per day
- In-progress session is saved automatically as you go (switch days without losing data)
- "Log Workout" saves a session to history with total volume, then resets the day
- Dedicated Progress view: overall volume trend plus a per-lift trend chart for every exercise, grouped by day
- History log of past sessions, exportable as CSV
- Installable as a PWA (Add to Home Screen on iPhone/Android), works offline
- Workout program lives in one editable data file — no component code changes needed to tweak exercises

## Profiles

The first time the app loads, it asks "Who's logging?" — enter a name to create your first profile. Tap the name chip in the top-right of the header to switch profiles or add another one (e.g. if a friend wants to use the same phone/tablet to log their own sessions). Each profile's active session and history are stored under their own key in `localStorage`, completely separate from other profiles on the same device.

This is local-only — there's no login and no sync between devices. Profiles are just a lightweight way to keep multiple people's logs from overwriting each other on one shared device. If you need real accounts people can log into from their own phones, see the note in "Data & privacy" below about swapping in a backend.

## Project structure

```
maceta/
├── index.html
├── vite.config.js          # PWA plugin config (manifest, service worker/offline caching)
├── tailwind.config.js
├── public/
│   ├── favicon.svg
│   ├── apple-touch-icon.png
│   └── icons/               # PWA icons (192, 512, 512 maskable)
└── src/
    ├── main.jsx
    ├── index.css
    ├── App.jsx              # UI + logic (log view, profile switcher, view toggle)
    ├── data/
    │   ├── program.js        # Program list + shared rules (rest, supersets, weeks)
    │   └── programs/         # <-- Edit these to change exercises/sets/reps/days
    ├── components/
    │   ├── ProgramPicker.jsx # Program switcher in the header
    │   ├── ProgramGuide.jsx  # Week banner, warm-up checklist, program notes
    │   ├── ProgressView.jsx  # Progress tab: trend charts + session history + CSV export
    │   └── TrendChart.jsx    # Small dependency-free SVG bar chart
    └── lib/
        ├── storage.js        # localStorage persistence layer
        └── profiles.js       # Local profile list + "current profile" helpers
```

## Programs

| Program | File | What it is |
| --- | --- | --- |
| **Raíz** | `src/data/programs/raiz.js` | 8 weeks, 60 min with warm-up. Two big lifts a day plus hips, core and back; recovery in weeks 5 and 8. |
| **Full-Body Strength** | `src/data/programs/fullBody.js` | The original program (~45 min). |

Tap the program bar under the title to switch. Nothing is deleted when you do. Sessions logged before programs existed count as Full-Body Strength.

Raíz's week is counted in sessions (3 sessions = 1 week), so missed days pause the plan. Recovery weeks cap every exercise at 2 sets. The app opens on the next day in the rotation, and tells you to add 5 lb once every set of a lift hit the top of its range. "Start around" weights come from your best recent set of the matching lift in the other program.

**Add a program:** copy a file in `src/data/programs/`, give it a new `id` and new exercise ids, and add it to `PROGRAMS` in `src/data/program.js`. Never change the ids of a program you have logged.

## Editing your workout program

Open the program's file in `src/data/programs/`. Each day is a key (`day1`, `day2`, `day3`, ...) with a `label`, `title`, `cooldown`, and `exercises` array, listed in the order you do them. Add, remove, or edit exercises there — no other file needs to change. Optional exercise fields (all documented at the top of `src/data/program.js`):

- `timed: true` — time input (e.g. "40s") instead of weight/reps; `repsOnly: true` — reps only (bands/bodyweight)
- `superset: "A1"` — shows "(Superset A1)" in the title; partners share the letter and sit next to each other
- `filler: "between bench sets"` — done during another lift's rest
- `short: false` / `shortSets: 2` — hide the exercise, or use fewer sets, in **Short** mode
- `tags: ["vmo"]` — VMO badge (the app warns in the console if no exercise has it)

**Time budget (Full-Body Strength):** each day is capped at 4 blocks (a straight-set main lift or a superset ≈ 10 min) to keep lifting at ~40–45 min. Rest rules are automatic: `main: true` lifts 2 min, other straight sets 90s, supersets no rest between partners and 75s after each round, fillers none. Each exercise note shows its rest. The **session clock** starts at your first checked set and turns red past the program's `targetMinutes`; checking a set starts a **rest countdown** bar at the bottom (with what's next and a Skip button). Session length is saved in history.

**Full / Short:** the toggle next to the set counter switches plans per profile. In Raíz, Short drops the second superset. In Full-Body Strength, Short drops the optional accessories (Lat Pulldown, Plank, Pallof, Dead Bug) and trims incline press to 2 sets while keeping all back and VMO work.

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
4. In Maceta, open **Progress → Google Sheets Sync**, paste the URL and the same token, and tap **Sync all history** (backfills what you've already logged). New workouts then sync automatically on **Log Workout**; if you're offline they queue and retry.

If you edit the script later, redeploy via **Deploy → Manage deployments → Edit → New version**.

Columns (tabs and headers are created automatically):

- **Sessions:** `session_id, logged_at, date, profile, day, day_title, sets_completed, total_sets, total_volume_lb, program`
- **Sets:** `session_id, logged_at, date, profile, day, exercise_id, exercise, set_number, weight_lb, reps, volume_lb, program`

The URL and token live in your phone's localStorage, not in the repo. Anyone with both could write to your Sheet, so don't share them.

## Data & privacy

Everything is stored locally in your phone's browser (`localStorage`) — nothing leaves your device, no account needed. This also means: clearing Safari's site data for this app, or switching phones, will reset your history. If you want cross-device sync later, swap out `src/lib/storage.js` for a Supabase- or Firebase-backed version; `App.jsx` doesn't need to change since it only calls `storage.get/set/delete`.
