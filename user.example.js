// A starting point for your own data. Copy this file to user.js and change it: user.js is laid over
// data.js when the page loads, and git leaves it alone, so it stays on your computer.
// Without a user.js the page shows the default person and the sample programs from data.js.
// Exercises are named by their id in the EXERCISES library in data.js.
window.WO_USER = (() => {
  // Who the numbers are for: a birth year (or `age`), which picks the profile by age. Optional: your
  // sex, which is shown on the page and changes no number, and the hour of the day you train
  // (0 to 23), at which each day's fatigue is read.
  const PERSON = { sex: 'woman', born: 1995, workoutHour: 18 };

  // Optional: your own sets, reps or rest (in seconds) for an exercise, where they differ from the
  // library's. They hold on every day the exercise is in.
  const EXERCISES = {
    squat: { sets: 4, reps: '5–8', rest: 180 },
    lateral: { sets: 4 },
  };

  // Your week. A day lists its exercises by id; null is a rest day. A day may give an exercise values
  // of its own for that day with x(id, sets, reps, rest), and a set count may be a range, [3, 4].
  // Two exercises done in turn, each in the other's rests, are a superset: mark the second of the
  // two with ss(id) (`superset: true`). The session's length then counts their shared time once.
  const x = (id, sets, reps, rest) => ({ id, sets, reps, rest });
  const ss = id => ({ id, superset: true });
  const PUSH = { name: 'Push', exercises: ['bench', 'ohp', 'incline_db', 'lateral', 'pushdown'] };
  const PULL = { name: 'Pull', exercises: ['deadlift', 'lat_pd', 'cable_row', 'face_pull', ss('curl')] };
  const LEGS = { name: 'Legs', exercises: ['squat', 'leg_press', 'leg_curl', x('calf_raise', 4), 'cable_crunch'] };

  // days: Monday to Sunday. Give as many programs as you like; the page lets you switch.
  const PROGRAMS = [
    { id: 'ppl', name: 'Push, pull, legs', days: [PUSH, null, PULL, null, LEGS, null, null] },
  ];

  return { PERSON, EXERCISES, PROGRAMS };
})();
