// What every copy of the page shares: muscles, the exercise library, the profiles by age and the
// rules the numbers follow. It also holds what the page starts with when nobody has put in their
// own: a default person and two sample programs.
// Your own program and profile do not go here. They go in user.js, which is laid over this file
// when it is there and is not part of the repository (see user.example.js).
// Everything on the page is worked out from these two files when it loads: change a value, reload,
// and the figures, charts and sentences follow. Anything that does not fit is listed at the top of the page.
// Exercise muscle weights, three levels:
//   P = 1    primary mover: a set counts as 1 set
//   M = 0.75 strong secondary: a helper that is highly active, such as the front delts in a bench
//            press. It sits between two readings of the EMG studies: in a bench press the front
//            delts are about 0.64 times as active as in a shoulder press, their own main lift
//            (Campos 2020), and roughly 0.8 or more times as active as the chest in the same lift.
//            A judgement, not a measured value.
//   S = 0.5  secondary mover: a set counts as half a set
// Sets, reps and rest belong to the exercise, so they are the same on every day it is in. An
// exercise can give its own (sets, reps, rest); one that does not takes MODEL.sets, MODEL.reps and
// MODEL.restSeconds. All three can be changed on the page (click an exercise): that change is kept
// in the browser and takes the place of what is written here.
// Reps are a range to work in, set by what a hard set costs; growth is the same from about 5 to 30
// reps close to failure. Single-joint exercises take the usual 10–15. Lifts over more than one
// joint give 8–12, where effort is judged best; the squats and the pulls with the body's weight
// 6–10; the deadlift 5–8; calves 8–15; a light exercise with a large step between weights 10–20,
// so the reps after a step still fall inside. Only a few of these come from a trial of that
// exercise; the others follow coaches and the same reasoning. A plank is held, so it has none.
window.WO_DATA = (() => {
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  // recovery = hours until a session's fatigue has faded to MODEL.recoveredAt (10%), for the Adult
  //            profile; other profiles stretch it
  // size = how much the muscle counts in whole-body fatigue (rough share of muscle mass, lats = 1)
  // parts = for a muscle the figures can show in parts: the parts, by key, with their names. Parts
  //         are only for looking closer on the figures: sets per part. Fatigue, goals and
  //         everything else are worked out for the whole muscle. The keys are those body.js gives
  //         the muscle's outlines (tools/body/trace.py, PARTS). A part that lies hidden is counted
  //         with its neighbour: the medial head of the triceps with the lateral, the gluteus
  //         minimus with the medius, the vastus intermedius with the other vasti.
  const MUSCLES = {
    chest_upper: { name: 'Upper chest', recovery: 60, size: 0.5 },
    chest_lower: { name: 'Mid / lower chest', recovery: 72, size: 0.9, parts: { mid: 'Mid chest', lower: 'Lower chest' } },
    delt_front:  { name: 'Front delts', recovery: 48, size: 0.4 },
    delt_side:   { name: 'Side delts', recovery: 48, size: 0.4 },
    delt_rear:   { name: 'Rear delts', recovery: 48, size: 0.3 },
    traps_upper: { name: 'Upper traps', recovery: 48, size: 0.4 },
    traps_mid:   { name: 'Mid traps', recovery: 60, size: 0.3 },
    traps_lower: { name: 'Lower traps', recovery: 60, size: 0.3 },
    lats:        { name: 'Lats', recovery: 72, size: 1.0 },
    lower_back:  { name: 'Lower back', recovery: 96, size: 0.7 },
    biceps:      { name: 'Biceps', recovery: 48, size: 0.4, parts: { heads: 'Biceps brachii', brachialis: 'Brachialis' } },
    triceps:     { name: 'Triceps', recovery: 48, size: 0.6, parts: { long: 'Long head', lateral: 'Lateral head' } },
    forearms:    { name: 'Forearms', recovery: 36, size: 0.4, parts: { brachioradialis: 'Brachioradialis', flexors: 'Forearm flexors', extensors: 'Forearm extensors' } },
    abs:         { name: 'Abs', recovery: 36, size: 0.5 },
    obliques:    { name: 'Obliques', recovery: 36, size: 0.5 },
    glutes:      { name: 'Glutes', recovery: 72, size: 1.2, parts: { max: 'Gluteus maximus', med: 'Gluteus medius' } },
    quads:       { name: 'Quads', recovery: 72, size: 1.6, parts: { rectus: 'Rectus femoris', vasti: 'Vasti' } },
    hamstrings:  { name: 'Hamstrings', recovery: 72, size: 1.0 },
    adductors:   { name: 'Adductors', recovery: 72, size: 0.8 },
    calves:      { name: 'Calves', recovery: 48, size: 0.6, parts: { gastroc: 'Gastrocnemius', soleus: 'Soleus' } },
  };

  // The trapezius is three muscles here, as its parts do different work and are trained by
  // different exercises. The upper traps lift the shoulder blades: shrugs, and as helpers in an
  // upright row, an overhead press and a deadlift of either kind. The mid traps pull the shoulder blades together:
  // rows (highest in seated rows: Lehman 2004), and as helpers in a fly to the back, a face pull,
  // a pull-up, a pulldown, a deadlift of either kind and a shrug with the arms held out. The lower traps pull
  // them down and help in the same pulls: half a set, most of one from a bent-over row.
  const P = 1, M = 0.75, S = 0.5;
  // parts: how much of what an exercise does for a muscle reaches each of its parts, where that is
  // not all of it. { triceps: { long: 0.5 } } says that a set counts for the long head half as much
  // as it counts for the triceps; a part that is not named gets the muscle's full share.
  // The direction of each follows research where there is some, and is a judgement otherwise:
  //   Triceps. Presses grow the lateral head more than the long head, and a triceps extension
  //     the long head more than a press does (Brandão 2020): a press counts half for the long head.
  //     Every extension counts in full for both heads. With the arm overhead all heads grow more
  //     than with the arm at the side, the long head no more so than the others (Maeo 2022), so a
  //     pushdown is not given less for the long head: parts say where the work goes, not how much there is.
  //   Glutes. Hip extension (hip thrust, deadlift, squat) is the work of the gluteus maximus, and
  //     moving the leg out to the side that of the medius, where the upper part of the maximus helps.
  //   Biceps. Measurements find the biceps about as active with any grip and can hardly reach the
  //     brachialis under it, so the small difference given to a neutral or overhand grip, where the
  //     biceps pulls at a worse angle, is a judgement.
  //   Mid / lower chest. The lower fibres pull the arm down as well as in, so dips count a little
  //     less for the mid chest, and an incline press, which takes the work up the chest, half for
  //     the lower (Lauver 2016, Chaves 2020). A flat press and a fly count in full for both. The
  //     model has no separate structure for the two: the line between them is drawn by hand.
  //   Quads. The rectus femoris also crosses the hip, so a lift that straightens hip and knee
  //     together (squat, leg press, lunge, deadlift) hardly grows it while the vasti grow
  //     (Kubo 2019, Zabaleta-Korta 2021): such a lift counts a quarter for it. A leg extension
  //     counts in full for both.
  //   Calves. With the knee straight both parts work; with the knee bent the gastrocnemius is
  //     slack and hardly grows, the soleus as much as standing (Kinoshita 2023): a seated raise
  //     counts a quarter for the gastrocnemius.
  //   Forearms. No growth was measured part by part, so all of this is a judgement from what the
  //     parts do. Holding a weight is the work of the flexors, with the extensors keeping the
  //     wrist still (half). The brachioradialis bends the elbow: it counts in full where the elbow
  //     bends with the palm down or turned in, a little less with the palm up, and a quarter where
  //     the arm stays straight. A hammer curl is in the library as forearm work for the
  //     brachioradialis, so there the other two count half.
  const EXERCISES = {
    bench:       { name: 'Bench press', reps: '8–12', muscles: { chest_lower: P, chest_upper: M, delt_front: M, triceps: S }, parts: { triceps: { long: 0.5 } } },
    incline_db:  { name: 'Incline dumbbell press', reps: '8–12', muscles: { chest_upper: P, delt_front: M, chest_lower: S, triceps: S }, parts: { chest_lower: { lower: 0.5 }, triceps: { long: 0.5 } } },
    cable_fly:   { name: 'Cable fly', muscles: { chest_lower: P, chest_upper: M, delt_front: S } },
    pec_deck:    { name: 'Pec deck machine', muscles: { chest_lower: P, chest_upper: M, delt_front: S } },
    dips:        { name: 'Dips', reps: '8–12', muscles: { chest_lower: P, triceps: P, delt_front: M }, parts: { chest_lower: { mid: 0.75 }, triceps: { long: 0.5 } } },
    ohp:         { name: 'Overhead press', reps: '8–12', muscles: { delt_front: P, delt_side: S, triceps: S, traps_upper: S }, parts: { triceps: { long: 0.5 } } },
    db_press:    { name: 'Dumbbell shoulder press', reps: '8–12', muscles: { delt_front: P, delt_side: S, triceps: S, traps_upper: S }, parts: { triceps: { long: 0.5 } } },
    lateral:     { name: 'Lateral raise', reps: '10–20', muscles: { delt_side: P } },
    rear_fly:    { name: 'Reverse fly machine', reps: '10–20', muscles: { delt_rear: P, traps_mid: S, traps_lower: S } },
    face_pull:   { name: 'Face pull', muscles: { delt_rear: P, traps_mid: M, traps_lower: S } },
    shrug:       { name: 'Dumbbell shrug', muscles: { traps_upper: P, forearms: S }, parts: { forearms: { brachioradialis: 0.25, extensors: 0.5 } } },
    pushdown:    { name: 'Tricep pushdown (rope)', rest: 90, muscles: { triceps: P } },
    oh_ext:      { name: 'Overhead triceps extension', muscles: { triceps: P } },
    skull:       { name: 'Skull crusher', muscles: { triceps: P } },
    deadlift:    { name: 'Deadlift', sets: 3, reps: '5–8', rest: 180, muscles: { glutes: P, lower_back: P, hamstrings: M, quads: S, adductors: S, traps_upper: S, traps_mid: S, forearms: S }, parts: { quads: { rectus: 0.25 }, forearms: { brachioradialis: 0.25, extensors: 0.5 }, glutes: { med: 0.25 } } },
    rdl:         { name: 'Romanian deadlift', reps: '8–12', muscles: { hamstrings: P, glutes: P, lower_back: M, traps_upper: S, traps_mid: S, forearms: S }, parts: { forearms: { brachioradialis: 0.25, extensors: 0.5 }, glutes: { med: 0.25 } } },
    back_ext:    { name: 'Back extension', muscles: { lower_back: P, glutes: M, hamstrings: M }, parts: { glutes: { med: 0.25 } } },
    chinup:      { name: 'Chin-up', reps: '6–10', muscles: { lats: P, biceps: P, traps_mid: S, delt_rear: S, forearms: S, traps_lower: S }, parts: { forearms: { brachioradialis: 0.75, extensors: 0.5 } } },   // underhand grip: the biceps count in full
    pullup:      { name: 'Pull-up', reps: '6–10', muscles: { lats: P, biceps: M, traps_mid: S, delt_rear: S, forearms: S, traps_lower: S }, parts: { forearms: { extensors: 0.5 }, biceps: { heads: 0.75 } } },
    lat_pd:      { name: 'Lat pulldown', reps: '8–12', muscles: { lats: P, biceps: M, traps_mid: S, delt_rear: S, traps_lower: S }, parts: { biceps: { heads: 0.75 } } },
    bb_row:      { name: 'Barbell row', reps: '8–12', muscles: { lats: P, traps_mid: P, delt_rear: M, biceps: S, lower_back: S, forearms: S, traps_lower: M }, parts: { forearms: { extensors: 0.5 }, biceps: { heads: 0.75 } } },
    // The seated cable row by grip. The grip sets the path of the elbows, and that decides the muscles: elbows
    // close to the body work the lats, elbows out to the sides work the rear delts. The shares are a judgement.
    cable_row:        { name: 'Seated cable row (narrow grip)', reps: '8–12', muscles: { traps_mid: P, lats: P, delt_rear: S, biceps: S, traps_lower: S }, parts: { biceps: { heads: 0.75 } } },     // V-handle, palms facing
    cable_row_hammer: { name: 'Seated cable row (hammer grip)', reps: '8–12', muscles: { traps_mid: P, lats: P, delt_rear: S, biceps: S, traps_lower: S }, parts: { biceps: { heads: 0.75 } } },     // palms facing, shoulder width
    cable_row_under:  { name: 'Seated cable row (underhand grip)', reps: '8–12', muscles: { traps_mid: P, lats: P, biceps: M, delt_rear: S, traps_lower: S } },  // palms up: the biceps help more
    cable_row_over:   { name: 'Seated cable row (overhand grip)', reps: '8–12', muscles: { traps_mid: P, lats: M, delt_rear: M, biceps: S, traps_lower: S }, parts: { biceps: { heads: 0.75 } } },   // palms down, shoulder width: elbows half out
    row_wide:         { name: 'Seated cable row (wide grip)', reps: '8–12', muscles: { traps_mid: P, delt_rear: P, lats: S, biceps: S, traps_lower: S }, parts: { biceps: { heads: 0.75 } } },       // palms down, wide: elbows out to the sides
    cable_row_one:    { name: 'One-arm cable row', reps: '8–12', muscles: { lats: P, traps_mid: M, delt_rear: S, biceps: S, traps_lower: S }, parts: { biceps: { heads: 0.75 } } },                  // one handle, elbow close, a longer pull
    curl:        { name: 'Barbell curl', muscles: { biceps: P, forearms: S }, parts: { forearms: { brachioradialis: 0.75, extensors: 0.25 } } },
    incline_curl:{ name: 'Seated inclined dumbbell curl', muscles: { biceps: P } },
    hammer:      { name: 'Hammer curl', muscles: { biceps: P, forearms: P }, parts: { forearms: { flexors: 0.5, extensors: 0.5 }, biceps: { heads: 0.75 } } },
    squat:       { name: 'Back squat', reps: '6–10', muscles: { quads: P, glutes: P, adductors: M, lower_back: S }, parts: { quads: { rectus: 0.25 }, glutes: { med: 0.25 } } },
    front_squat: { name: 'Front squat', reps: '6–10', muscles: { quads: P, glutes: M, adductors: M, abs: S }, parts: { quads: { rectus: 0.25 }, glutes: { med: 0.25 } } },
    leg_press:   { name: 'Leg press', reps: '8–12', muscles: { quads: P, glutes: S, adductors: S }, parts: { quads: { rectus: 0.25 }, glutes: { med: 0.25 } } },
    lunge:       { name: 'Walking lunge', reps: '8–12', muscles: { quads: P, glutes: P, adductors: S, hamstrings: S }, parts: { quads: { rectus: 0.25 }, glutes: { med: 0.5 } } },
    leg_ext:     { name: 'Leg extension', rest: 90, muscles: { quads: P } },
    leg_curl:    { name: 'Leg curl', muscles: { hamstrings: P } },
    hip_thrust:  { name: 'Hip thrust', reps: '8–12', muscles: { glutes: P, hamstrings: S }, parts: { glutes: { med: 0.25 } } },
    calf_raise:  { name: 'Standing calf raise', reps: '8–15', muscles: { calves: P } },
    seated_calf: { name: 'Seated calf raise', reps: '8–15', muscles: { calves: P }, parts: { calves: { gastroc: 0.25 } } },
    plank:       { name: 'Plank', reps: '', muscles: { abs: P, obliques: M } },
    leg_raise:   { name: 'Hanging leg raise', muscles: { abs: P, obliques: M } },
    cable_crunch:{ name: 'Cable crunch', muscles: { abs: P } },
    twist:       { name: 'Cable woodchop', muscles: { obliques: P, abs: S } },
    super_incline: { name: 'Super incline press', reps: '8–12', muscles: { chest_upper: P, delt_front: P, triceps: S }, parts: { triceps: { long: 0.5 } } },
    scott_curl:  { name: 'Dumbbell Scott curl', muscles: { biceps: P, forearms: S }, parts: { forearms: { brachioradialis: 0.75, extensors: 0.25 } } },
    lateral_machine: { name: 'Lateral machine', rest: 90, muscles: { delt_side: P } },
    chest_press: { name: 'Machine chest press', reps: '8–12', muscles: { chest_lower: P, chest_upper: M, delt_front: M, triceps: S }, parts: { triceps: { long: 0.5 } } },
    side_bend:   { name: 'Side bend', muscles: { obliques: P, lower_back: S } },
    hip_abduction: { name: 'Hip abduction machine', muscles: { glutes: P }, parts: { glutes: { max: 0.5 } } },   // the side of the glutes
    crunch_machine: { name: 'Abdominal crunch machine', muscles: { abs: P } },
    // for upper traps and triceps, from the research on which exercises work them hardest
    shrug_out:   { name: 'Shrug with arms out 30°', muscles: { traps_upper: P, traps_mid: S, forearms: S, traps_lower: S }, parts: { forearms: { brachioradialis: 0.25, extensors: 0.5 } } },   // cable or dumbbells, arms a little away from the body
    upright_row: { name: 'Upright row (wide grip)', muscles: { delt_side: P, traps_upper: M, delt_front: S, biceps: S }, parts: { biceps: { heads: 0.75 } } },
    cg_bench:    { name: 'Close-grip bench press', reps: '8–12', muscles: { triceps: P, chest_lower: M, delt_front: M, chest_upper: S }, parts: { triceps: { long: 0.5 } } },
  };

  // ---- what the page starts with; user.js takes the place of both ----

  // A day lists its exercises by id. Sets can be one number or a range such as [3, 4]: the page shows
  // "3–4" and counts the middle. A day may give an exercise values of its own for that day, with
  // x(id, sets, reps, rest).
  const x = (id, sets, reps, rest) => ({ id, sets, reps, rest });

  // Two sample programs, to show what the page does.
  const FULL_A = { name: 'Full body A', exercises: ['squat', 'bench', 'lat_pd', 'lateral', 'pushdown', 'leg_curl', 'cable_crunch'] };
  const FULL_B = { name: 'Full body B', exercises: ['deadlift', 'incline_db', 'cable_row', 'db_press', 'curl', 'leg_press', 'calf_raise'] };
  const UPPER_1 = { name: 'Upper 1', exercises: ['bench', 'bb_row', 'ohp', 'lat_pd', 'curl', 'pushdown'] };
  const LOWER_1 = { name: 'Lower 1', exercises: ['squat', 'rdl', 'leg_press', 'leg_curl', 'calf_raise', 'cable_crunch'] };
  const UPPER_2 = { name: 'Upper 2', exercises: ['incline_db', 'pullup', 'lateral', 'cable_row', 'hammer', 'oh_ext', 'face_pull'] };
  const LOWER_2 = { name: 'Lower 2', exercises: ['deadlift', 'lunge', 'leg_ext', 'hip_thrust', 'seated_calf', 'leg_raise'] };

  // days: index 0 = Monday … 6 = Sunday; null = rest day
  const PROGRAMS = [
    { id: 'full-body', name: 'Full body: Mon, Wed, Fri', days: [FULL_A, null, FULL_B, null, FULL_A, null, null] },
    { id: 'upper-lower', name: 'Upper / lower: Mon, Tue, Thu, Fri', days: [UPPER_1, LOWER_1, null, UPPER_2, LOWER_2, null, null] },
  ];

  // Who the numbers are for, until user.js says: an adult of 30. A person gives a birth year
  // (`born`), from which the age is worked out, or an age; the age picks a profile below. They can
  // also give their sex, which is shown on the page and changes no number, and the hour of the day
  // they train (`workoutHour`, 0 to 23), at which each day's fatigue is read. Without that hour,
  // MODEL.workoutHour is used.
  const PERSON = { age: 30 };

  // ---- shared by every copy ----

  // Profiles by age. `from` is the age a profile starts at; the last one that fits is used.
  //   weekMin     weekly effective sets per muscle that count as the goal
  //   weekMax     weekly effective sets above which more is no longer useful
  //   sessionSets effective sets of fatigue that count as 100% (a full session's load)
  //   recovery    multiplier on every muscle's recovery time above
  // Adult follows the research on young adults. Masters and Senior are estimates: lower volume still
  // works at those ages and recovery may be slower, but no study gives these exact numbers.
  const PROFILES = [
    { name: 'Adult',   from: 18, weekMin: 10, weekMax: 20, sessionSets: 10, recovery: 1 },
    { name: 'Masters', from: 40, weekMin: 10, weekMax: 18, sessionSets: 9,  recovery: 1.15 },
    { name: 'Senior',  from: 60, weekMin: 8,  weekMax: 15, sessionSets: 8,  recovery: 1.3, weekKeep: 0.5 },   // older people need more to keep muscle: half the goal, where the others need a third
  ];

  // The rules that are the same for every profile.
  const MODEL = {
    workoutHour: 18,    // hour of the day a session ends, when PERSON gives none; each day's fatigue is read then
    recoveredAt: 0.1,   // a muscle's `recovery` is the hours until this share of a session's fatigue is left
    rehitCarry: 0.25,   // left-over fatigue, as a share of a full session, that counts as "not recovered" when a muscle is trained again
    rehitLoad: 2,       // smallest new load, in effective sets, for that to count
    restSeconds: 120,   // rest between sets when an exercise does not give its own
    setSeconds: 45,     // time one set takes; with the rests it gives the length of a session
    switchSeconds: 15,  // time a round of a superset takes more, for going from one exercise to the other and back
    weekKeep: 1 / 3,    // work under this share of the profile's weekly goal only keeps the muscle that is there ("Maintenance"); a profile may give its own
    carryTones: [0.05, 0.1, 0.25],   // fatigue a muscle carries into its sessions, as shares of a full session: where its mark is yellow, orange and red (green at none; the colour runs smoothly between them)
    workMuscles: 8,     // the week's work is read from this many muscles: the ones that get the most sets
    weekHigh: 0.5,      // this far on the way from the weekly goal to the upper limit, the work counts as high
    sets: 3,            // sets of an exercise that does not give its own
    reps: '10–15',      // reps of an exercise that does not give its own
    // what the day block marks as the recommended range for a good session
    readyGood: 0.9,            // how recovered the muscles a session trains should be going in, at least
    productive: [0.5, 0.9],    // a session's rating. First: the share of the sets it needs from the session that counts as
                               // productive; the session is productive from the effect that share gives (see `returns`).
                               // Second: the share of a full session, for one muscle in one day, from which it is heavy;
                               // above 1 is too much
    returns: 0.5,              // how fast the effect of extra sets fades. A muscle that gets a share of the sets it needs
                               // gets that share to this power of their effect: 1 means every set counts the same, 0.5
                               // is a square root, where the first quarter of the sets gives half the effect. Research
                               // finds fading returns; the exact shape is an assumption
    sessionMinutes: [30, 90],  // length of a session, in minutes (a rule of thumb, not a research finding)
  };

  return { DAYS, MUSCLES, EXERCISES, PROGRAMS, PERSON, PROFILES, MODEL };
})();
