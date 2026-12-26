// What each exercise looks like and how to do it. Keyed by exercise id.
//
//   name     short on-screen name (history keeps the program's full name)
//   equip, muscles, how[]
//   img      photo set in public/ex (<img>-1.webp, <img>-2.webp); `frames` = how
//            many; `strip` = a wide crop for the workout screen; `pos` = crop focus.
//            No img = icon tile. Don't add a photo that shows a different movement.
//   band     resistance can be a label ("red", "light") instead of a number
//   alts     programmed swap choices. Each gets its own history under
//            "<exercise id>~<key>", so records never mix between variations.

const squat = { img: "squat", strip: "squat-strip", equip: "Barbell", muscles: "Quads, glutes, core", how: ["Bar on your upper back, feet shoulder width, toes slightly out.", "Brace, then sit down between your hips with your chest up.", "Drive through the whole foot. Knees follow your toes."] };
const goblet = { img: "goblet", pos: "50% 65%", equip: "Dumbbell", muscles: "Quads, glutes, core", how: ["Hold one dumbbell against your chest, elbows down.", "Sit between your knees, back flat.", "Push the floor away to stand."] };
const bench = { img: "bench", pos: "50% 40%", equip: "Barbell", muscles: "Chest, triceps, front shoulders", how: ["Eyes under the bar, shoulder blades pulled together.", "Lower to mid-chest with elbows about 45° from your sides.", "Press up and slightly back. Use the rack's safeties."] };
const tke = { img: "tke", frames: 1, band: true, equip: "Band", muscles: "Inner quad (VMO)", how: ["Loop the band behind one knee, anchored in front of you at knee height.", "Let the knee bend a little against the band.", "Straighten fully, squeeze the quad 1–2 seconds, return slowly."] };
const facePull = { img: "face-pull", pos: "50% 20%", equip: "Cable", muscles: "Rear shoulders, upper back", how: ["Rope at face height, thumbs toward you.", "Pull toward your forehead with elbows high.", "Pause, then return slowly."] };
const deadbug = { img: "dead-bug", pos: "50% 90%", equip: "Bodyweight", muscles: "Deep core", how: ["On your back, arms up, hips and knees at 90°.", "Press your lower back into the floor and keep it there.", "Lower opposite arm and leg slowly, breathe out, switch."] };
const pallof = { img: "pallof", pos: "50% 15%", band: true, equip: "Band or cable", muscles: "Core, anti-rotation", how: ["Stand side-on to the anchor, hands at your chest.", "Press straight out without letting your body turn.", "Hold 1–2 seconds, bring it back, finish both sides."] };
const cableRow = { img: "cable-row", pos: "50% 55%", equip: "Cable", muscles: "Mid back, lats", how: ["Sit tall, knees soft.", "Pull the handle to your stomach, squeeze your shoulder blades.", "Let your arms go long without rounding your back."] };
const dbRow = { img: "db-row", pos: "50% 25%", equip: "Dumbbell", muscles: "Lats, mid back", how: ["One hand and knee on the bench, back flat.", "Pull the dumbbell toward your hip.", "Lower all the way. Keep your hips square."] };
const pulldown = { img: "neutral-pulldown", pos: "50% 60%", equip: "Cable", muscles: "Lats, biceps", how: ["Palms facing each other, thighs locked under the pad.", "Pull your elbows down to your sides, chest tall.", "Control the way up."] };
const chinup = { key: "chinup", name: "Chin-up", img: "chinup", pos: "50% 15%", equip: "Bodyweight", repsOnly: true, muscles: "Lats, biceps", how: ["Palms toward you, shoulder width.", "Start from a dead hang, ribs down.", "Pull your chest toward the bar, lower slowly."] };
const spanish = { equip: "Band", band: true, muscles: "Quads (VMO)", how: ["Heavy band anchored behind both knees.", "Lean back into it and sit down with your shins vertical.", "Hold still. Your knees shouldn't hurt."] };
const stepup = { img: "step-up", pos: "50% 25%", equip: "Dumbbells", muscles: "Quads (VMO), glutes", how: ["Whole foot on the box.", "Stand up with the top leg only, no push from the floor.", "Lock out, then lower for 3 seconds."] };
const thrust = { img: "hip-thrust", pos: "50% 45%", equip: "Barbell", muscles: "Glutes, hamstrings", how: ["Shoulder blades on the bench, padded bar on your hips.", "Tuck your chin, keep your ribs down.", "Drive through your heels to a flat line and squeeze for 2 seconds."] };
const trapbar = { img: "trapbar", pos: "50% 20%", equip: "Trap bar", muscles: "Glutes, hamstrings, back", how: ["Stand in the middle, hips back, back flat.", "Take the slack out of the bar and brace.", "Push the floor away. Reset every rep."] };
const pullapart = { img: "pull-apart", pos: "50% 15%", band: true, equip: "Band", muscles: "Rear shoulders, upper back", how: ["Arms straight out at shoulder height.", "Pull the band apart to your chest.", "Return slowly. Shoulders stay down."] };

export const EXERCISE_INFO = {
  // --- Full-Body Strength ---
  sq_tke: { ...tke, name: "Terminal Knee Extension" },
  "sq_back-squat": { ...squat, name: "Back Squat", alts: [{ ...goblet, key: "goblet", name: "Goblet Squat" }] },
  sq_bench: {
    ...bench,
    name: "Bench Press",
    alts: [{ key: "pushup", name: "Push-up", img: "pushup", pos: "50% 55%", equip: "Bodyweight", repsOnly: true, muscles: "Chest, triceps, core", how: ["Hands just wider than your shoulders.", "Body in one straight line.", "Chest close to the floor, then press."] }],
  },
  sq_pullapart: { ...pullapart, name: "Band Pull-Apart" },
  sq_row: { name: "Dumbbell Row", img: "bent-row", pos: "50% 25%", equip: "Dumbbells", muscles: "Mid back, lats", how: ["Hinge until your chest faces the floor, back flat.", "Pull both dumbbells to your ribs.", "Lower without rounding."] },
  sq_ohp: {
    name: "Overhead Press", img: "ohp", pos: "50% 45%", equip: "Barbell", muscles: "Shoulders, triceps", how: ["Bar at your collarbone, glutes tight.", "Press straight up, head through at the top.", "Don't lean back to finish a rep."],
    alts: [{ key: "db", name: "Dumbbell Overhead Press", img: "db-ohp", pos: "50% 30%", equip: "Dumbbells", muscles: "Shoulders, triceps", how: ["Dumbbells at your shoulders, glutes tight.", "Press up until your arms are straight.", "Lower with control. Log the weight of one."] }],
  },
  sq_latpulldown: {
    name: "Lat Pulldown", img: "lat-pulldown", pos: "50% 60%", equip: "Cable", muscles: "Lats, biceps", how: ["Grip just wider than your shoulders.", "Pull the bar to your upper chest.", "Control the way up."],
    alts: [{ key: "pullup", name: "Pull-up", img: "pullup", pos: "50% 20%", equip: "Bodyweight", repsOnly: true, muscles: "Lats, upper back", how: ["Palms away, start from a hang.", "Pull your chest toward the bar.", "Lower all the way."] }],
  },
  sq_plank: { name: "Plank", img: "plank", pos: "50% 88%", frames: 1, equip: "Bodyweight", muscles: "Core", how: ["Elbows under your shoulders.", "Squeeze your glutes, ribs down.", "Stop when your lower back sags."] },
  hg_rdl: { name: "Romanian Deadlift", img: "rdl", pos: "50% 60%", equip: "Barbell", muscles: "Hamstrings, glutes, back", how: ["Knees soft, push your hips back.", "Slide the bar down your thighs with a flat back.", "Stop at a hamstring stretch, then stand tall."] },
  hg_pullapart: { ...pullapart, name: "Band Pull-Apart" },
  hg_neutralpull: { ...pulldown, name: "Neutral-Grip Pulldown", alts: [chinup] },
  hg_row: { ...dbRow, name: "Single-Arm Row" },
  hg_spanish: { ...spanish, name: "Spanish Squat Hold" },
  hg_incline: { name: "Incline Dumbbell Press", img: "incline", pos: "50% 50%", equip: "Dumbbells", muscles: "Upper chest, shoulders", how: ["Bench at about 30°.", "Lower the dumbbells beside your chest.", "Press up and slightly in."] },
  hg_pallof: { ...pallof, name: "Pallof Press" },
  pw_deadlift: {
    ...trapbar,
    name: "Trap Bar Deadlift",
    alts: [{ key: "conventional", name: "Conventional Deadlift", img: "deadlift", pos: "50% 45%", equip: "Barbell", muscles: "Glutes, hamstrings, back", how: ["Bar over mid-foot, shins close.", "Flat back, arms long, brace.", "Push the floor away and keep the bar close."] }],
  },
  pw_cablerow: { ...cableRow, name: "Seated Cable Row" },
  pw_stepup: { ...stepup, name: "Step-up" },
  pw_deadbug: {
    ...deadbug,
    name: "Dead Bug",
    alts: [{ key: "kneeraise", name: "Hanging Knee Raise", img: "knee-raise", pos: "50% 45%", equip: "Bodyweight", repsOnly: true, muscles: "Core, hip flexors", how: ["Hang with your shoulders pulled down.", "Lift your knees to hip height without swinging.", "Lower slowly."] }],
  },
  pw_facepull: { ...facePull, name: "Face Pull" },
  pw_latraise: { name: "Lateral Raise", img: "lateral-raise", pos: "50% 30%", equip: "Dumbbells", muscles: "Side shoulders", how: ["Slight bend in your elbows.", "Raise to shoulder height.", "Lower slowly, no swinging."] },

  // --- Raíz ---
  rz_boxsquat: {
    name: "Box Squat", img: "box-squat", pos: "50% 8%", equip: "Barbell", muscles: "Glutes, quads, core", how: ["Box just behind you, at or above knee height.", "Take 3 seconds to sit back onto it. Stay tight, don't drop.", "Drive up through your heels."],
    alts: [{ ...goblet, key: "goblet", name: "Goblet Box Squat", why: "Easier on the back", how: ["Hold one dumbbell against your chest.", "Take 3 seconds to sit back to the box.", "Stay tight and drive up through your heels."] }],
  },
  rz_bench: { ...bench, name: "Bench Press" },
  rz_csrow: { name: "Chest-Supported Row", img: "chest-row", pos: "50% 40%", equip: "Dumbbells", muscles: "Mid back, rear shoulders", how: ["Chest on an incline bench, feet planted.", "Pull both dumbbells to your ribs.", "Squeeze for 1 second, then lower."] },
  rz_sideplank: {
    name: "Side Plank", img: "side-plank", pos: "50% 72%", equip: "Bodyweight", muscles: "Side core, outer hip", how: ["Elbow under your shoulder, feet stacked.", "Lift your hips to a straight line.", "Breathe. Then switch sides."],
    alts: [{ key: "knees", name: "Side Plank, Knees Bent", timed: true, equip: "Bodyweight", muscles: "Side core, outer hip", why: "Easier version", how: ["Elbow under your shoulder, knees bent and stacked.", "Lift your hips to a straight line from knee to shoulder.", "Breathe. Then switch sides."] }],
  },
  rz_backext: {
    name: "Back Extension", img: "back-ext", pos: "50% 20%", frames: 1, equip: "Bodyweight", muscles: "Glutes, hamstrings, lower back", how: ["Pad just below your hips.", "Hinge down with a flat back.", "Squeeze your glutes to come up. Stop at a straight line."],
    alts: [{ key: "birddog", name: "Bird Dog", reps: "6/side", repsOnly: true, equip: "Bodyweight", muscles: "Core, glutes, back", why: "Easier on the back", how: ["Hands under shoulders, knees under hips.", "Reach opposite arm and leg, hips level.", "Hold 5 seconds, switch."] }],
  },
  rz_tke: { ...tke, name: "Terminal Knee Extension" },
  rz_hipthrust: {
    ...thrust,
    name: "Hip Thrust",
    alts: [{ key: "dbbridge", name: "Dumbbell Glute Bridge", equip: "Dumbbell", muscles: "Glutes", why: "Easier on the back", how: ["On the floor, knees bent, dumbbell on your hips.", "Lift until your body is a straight line.", "Squeeze for 2 seconds."] }],
  },
  rz_pulldown: { ...pulldown, name: "Neutral-Grip Pulldown", alts: [chinup] },
  rz_dbrow: { ...dbRow, name: "Single-Arm Row" },
  rz_deadbug: { ...deadbug, name: "Dead Bug" },
  rz_stepup: { ...stepup, name: "Low Step-up", alts: [{ ...spanish, key: "spanish", name: "Spanish Squat Hold", timed: true, reps: "30–45s", why: "Easier on the knee" }] },
  rz_pallof: { ...pallof, name: "Pallof Press" },
  rz_trapbar: {
    ...trapbar,
    name: "Trap Bar Deadlift",
    alts: [
      { ...trapbar, key: "blocks", name: "Trap Bar from Blocks", why: "Easier on the back", how: ["Raise the plates on blocks so you bend less.", "Hips back, back flat, brace.", "Push the floor away. Reset every rep."] },
      { ...thrust, key: "hipthrust", name: "Hip Thrust", reps: "8–10", why: "No bending" },
    ],
  },
  rz_ohp: { name: "Seated Dumbbell Press", img: "seated-press", pos: "50% 45%", equip: "Dumbbells", muscles: "Shoulders, triceps", how: ["Back against an upright bench, feet flat.", "Press from shoulder height to straight arms.", "Lower with control. Ribs down."] },
  rz_cablerow: { ...cableRow, name: "Seated Cable Row" },
  rz_carry: { name: "Suitcase Carry", equip: "Dumbbell", muscles: "Side core, grip, hips", how: ["Pick up one dumbbell like a suitcase, back flat.", "Walk tall without leaning.", "Switch hands and walk back."] },
  rz_hipabd: {
    name: "Hip Abduction", img: "hip-abduction", pos: "50% 20%", equip: "Cable", muscles: "Side glutes", how: ["Cuff on your outside ankle. Hold on for balance.", "Move your leg out to the side, toes forward.", "Don't lean. Return slowly."],
    alts: [{ key: "band", name: "Band Hip Abduction", img: "hip-abduction", pos: "50% 20%", band: true, repsOnly: true, equip: "Band", muscles: "Side glutes", how: ["Band around your ankles.", "Move your leg out to the side, toes forward.", "Don't lean. Return slowly."] }],
  },
  rz_facepull: { ...facePull, name: "Face Pull" },
};

// Hero photo for each day (public/ex/hero-*.webp).
export const HEROES = {
  "full-body": { day1: "hero-squat", day2: "hero-hinge", day3: "hero-trapbar" },
  raiz: { day1: "hero-squat", day2: "hero-hip-thrust", day3: "hero-trapbar" },
};

// Fits a program exercise with its info, or with one of its variations.
// `slot` is always the program's exercise id; `id` is what history uses.
export function variant(ex, variantId) {
  const { alts = [], ...info } = EXERCISE_INFO[ex.id] || {};
  const base = { ...ex, ...info, slot: ex.id, fullName: ex.name, name: info.name || ex.name, isDefault: true };
  const alt = variantId && alts.find((a) => `${ex.id}~${a.key}` === variantId);
  if (!alt) return base;
  return {
    ...ex,
    timed: false,
    repsOnly: false,
    carry: false,
    from: undefined,
    ...alt,
    id: variantId,
    slot: ex.id,
    fullName: alt.name,
    isDefault: false,
  };
}

export function variantsOf(ex) {
  const alts = (EXERCISE_INFO[ex.id] || {}).alts || [];
  return [variant(ex), ...alts.map((a) => variant(ex, `${ex.id}~${a.key}`))];
}
