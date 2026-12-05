(() => {
  // data.js is what every copy shares, and what the page starts with. user.js, when there is one,
  // is a person's own data laid over it: their profile and their programs take the place of the
  // default ones, and what they give for an exercise (their sets, reps or rest) goes over the
  // library's entry for it.
  // Served by server.js, the page has the person's saved data instead (window.WO_SAVED, which
  // index.html asked the server for): it is read from there, and every change is written back to
  // the server, into user.json. Nothing of it is kept in the browser then.
  const SHARED = window.WO_DATA || {}, SAVED = window.WO_SAVED || null, SERVER = !!SAVED, USER = (SERVER && SAVED.user) || {};
  const OWN = SERVER ? { PERSON: USER.person, PROGRAMS: USER.programs } : window.WO_USER || {};   // (saved sets, reps and rest are read further down, where the page's own changes are)
  const over = (a = {}, b = {}) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, a[k] && b[k] ? { ...a[k], ...b[k] } : b[k] ?? a[k]]));
  const { DAYS, MUSCLES, PROFILES = [] } = SHARED;
  const EXERCISES = over(SHARED.EXERCISES, OWN.EXERCISES), MODEL = { ...SHARED.MODEL };
  // The programs and the person can also be changed on the page. What is changed there is kept in
  // this browser and takes the place of the files' until it is discarded. With it is kept what the
  // files' programs were at the time, so the page can tell when the file has changed since.
  const stored = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const keep = (key, v) => { try { if (v == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(v)); } catch {} };
  const FILE = SERVER ? 'user.json' : window.WO_USER ? 'user.js' : 'data.js';
  const FILE_PERSON = OWN.PERSON || SHARED.PERSON || {};
  const FILE_MARK = JSON.stringify((Array.isArray(OWN.PROGRAMS) && OWN.PROGRAMS.length ? OWN.PROGRAMS : SHARED.PROGRAMS) || []);
  let kept = SERVER ? null : stored('wo-programs'), keptPerson = SERVER ? null : stored('wo-person');
  if (!SERVER && (!kept || !Array.isArray(kept.list) || !kept.list.length || JSON.stringify(kept.list) === FILE_MARK)) keep('wo-programs', kept = null);   // nothing kept, or the same as the file
  if (!SERVER && (!keptPerson || typeof keptPerson !== 'object' || JSON.stringify(keptPerson) === JSON.stringify(FILE_PERSON))) keep('wo-person', keptPerson = null);
  const STALE = !!kept && kept.base !== FILE_MARK;   // the file's programs are not the ones the page's were made from
  const PERSON = { ...(keptPerson || FILE_PERSON) };
  const PROGRAMS = kept ? kept.list : JSON.parse(FILE_MARK);   // a copy: every day is its own, so one can be changed without the others
  const BODY = window.WO_BODY;
  const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  let PROFILE, AGE;               // the profile that goes with the person's age; set by the check
  const problems = checkData();   // what does not fit in data.js or user.js is left out here and listed on the page
  const KEYS = Object.keys(MUSCLES);

  // ---- the rules the numbers follow: set in data.js (the person's profile, and MODEL) ----
  const SESSION_CAP = PROFILE.sessionSets;                             // effective sets of fatigue that count as 100%
  const WEEK_MIN = PROFILE.weekMin, WEEK_MAX = PROFILE.weekMax;        // weekly effective sets: the goal, and the upper limit
  const WORKOUT_HOUR = PERSON.workoutHour ?? MODEL.workoutHour;        // the hour the person trains (else the usual one); a day's fatigue is read then
  const RECOVERED_AT = MODEL.recoveredAt;                              // share of fatigue left after a muscle's recovery time
  const REHIT_CARRY = MODEL.rehitCarry * SESSION_CAP, REHIT_LOAD = MODEL.rehitLoad;  // "trained before it had recovered"
  const WEEK_H = DAYS.length * 24;
  const FRESH = 0.03;       // below this share of a full session a muscle counts as fresh
  const WEEK_SCALE = 1.25;  // charts of weekly sets run at least this far past the upper limit
  const GOAL_TONE = 0.7;    // how far along blush-to-red a muscle is at its weekly goal; full red is the upper limit
  const READY_GOOD = MODEL.readyGood, [PROD_LO, PROD_HI] = MODEL.productive, [MIN_LO, MIN_HI] = MODEL.sessionMinutes;   // a good session
  const RETURNS = MODEL.returns;                        // each extra set for a muscle counts a little less
  const effectOf = share => Math.max(0, Math.min(1, share)) ** RETURNS;   // the effect of a share of the sets a muscle needs
  const PROD_MARK = effectOf(PROD_LO);                  // the effect from which a session is productive

  // A check of data.js and user.js. Whatever does not fit is left out or given a stand-in value, and listed at
  // the top of the page, so a slip in the data shows as a message instead of a broken or wrong page.
  function checkData() {
    const out = [], num = v => typeof v === 'number' && isFinite(v);
    const rule = (key, ok, fallback, what) => {
      if (num(MODEL[key]) && ok(MODEL[key])) return;
      out.push(`MODEL.${key} should be ${what}. Using ${fallback}.`); MODEL[key] = fallback;
    };
    rule('workoutHour', v => v >= 0 && v < 24, 18, 'an hour from 0 to 23');
    rule('recoveredAt', v => v > 0 && v < 1, 0.1, 'between 0 and 1');
    rule('rehitCarry', v => v >= 0 && v <= 1, 0.25, 'a share of a full session, from 0 to 1');
    rule('rehitLoad', v => v >= 0, 2, 'a number of sets');
    rule('restSeconds', v => v >= 0, 120, 'a number of seconds');
    rule('setSeconds', v => v > 0, 45, 'a number of seconds above 0');
    rule('switchSeconds', v => v >= 0, 15, 'a number of seconds');
    rule('weekKeep', v => v > 0 && v < 1, 1 / 3, 'a share of the weekly goal, between 0 and 1');
    { // three shares, not one number
      const v = MODEL.carryTones;
      if (!(Array.isArray(v) && v.length === 3 && v.every((x, i) => num(x) && x > (i ? v[i - 1] : 0)))) { out.push('MODEL.carryTones should be three shares of a full session, each larger than the one before. Using 0.05, 0.1 and 0.25.'); MODEL.carryTones = [0.05, 0.1, 0.25]; }
    }
    rule('workMuscles', v => Number.isInteger(v) && v >= 1, 8, 'a whole number of muscles, 1 or more');
    rule('weekHigh', v => v > 0 && v < 1, 0.5, 'a share of the way from the weekly goal to the upper limit, between 0 and 1');
    rule('sets', v => v > 0, 3, 'a number of sets above 0');
    if (typeof MODEL.reps !== 'string' && !num(MODEL.reps)) { out.push('MODEL.reps should be the usual reps, such as \'10–15\'. Using 10–15.'); MODEL.reps = '10–15'; }
    const okSets = v => { const r = [].concat(v); return r.length >= 1 && r.length <= 2 && r.every(n => num(n) && n > 0); };
    rule('readyGood', v => v > 0 && v <= 1, 0.9, 'a share from 0 to 1');
    rule('returns', v => v > 0 && v <= 1, 0.5, 'above 0 and at most 1');
    const range = (key, ok, fallback, what) => {
      const v = MODEL[key];
      if (Array.isArray(v) && v.length === 2 && v.every(num) && v[0] < v[1] && ok(v)) return;
      out.push(`MODEL.${key} should be ${what}. Using ${fallback.join(' to ')}.`); MODEL[key] = fallback;
    };
    range('productive', v => v[0] > 0 && v[1] <= 1, [0.5, 0.9], 'two shares of a full session, the lower one first, neither above 1');
    range('sessionMinutes', v => v[0] >= 0, [30, 90], 'two lengths in minutes, the shorter one first');
    if (DAYS.length !== 7) out.push(`DAYS should list the seven days of the week; it lists ${DAYS.length}.`);

    // the person, and the profile that goes with their age
    const year = new Date().getFullYear();
    // a birth year, or else an age
    if (PERSON.born == null && num(PERSON.age) && PERSON.age > 0 && PERSON.age < 130) AGE = Math.floor(PERSON.age);
    else {
      if (!num(PERSON.born) || PERSON.born < 1900 || PERSON.born > year) { out.push(`PERSON.born should be a birth year. Using ${year - 30}.`); PERSON.born = year - 30; }
      AGE = year - PERSON.born;
    }
    if (PERSON.workoutHour != null && !(num(PERSON.workoutHour) && PERSON.workoutHour >= 0 && PERSON.workoutHour < 24)) {
      out.push(`PERSON.workoutHour should be an hour from 0 to 23. Using ${MODEL.workoutHour}.`); delete PERSON.workoutHour;
    }
    const profiles = (Array.isArray(PROFILES) ? PROFILES : []).filter(p => {
      const fits = p && num(p.from) && num(p.sessionSets) && p.sessionSets > 0 && num(p.weekMin) && p.weekMin >= 0 && num(p.weekMax) && p.weekMax > p.weekMin && num(p.recovery) && p.recovery > 0;
      if (!fits) out.push(`Profile “${(p && p.name) || '?'}” needs from, weekMin, weekMax (above weekMin), sessionSets and recovery. It is left out.`);
      return fits;
    }).sort((a, b) => a.from - b.from);
    if (!profiles.length) out.push('PROFILES has no usable profile. Using a goal of 10 to 20 weekly sets and 10 sets for a full session.');
    PROFILE = [...profiles].reverse().find(p => AGE >= p.from) || profiles[0] || { name: 'Adult', from: 0, weekMin: 10, weekMax: 20, sessionSets: 10, recovery: 1 };

    const drawn = new Set(Object.values(BODY.views).flatMap(v => v.shapes.map(s => s.m)));
    for (const [k, m] of Object.entries(MUSCLES)) {
      if (!m.name) m.name = k;
      if (!num(m.recovery) || m.recovery <= 0) { out.push(`Muscle “${m.name}” needs a recovery time in hours. Using 48.`); m.recovery = 48; }
      if (!num(m.size) || m.size <= 0) { out.push(`Muscle “${m.name}” needs a size. Using 1.`); m.size = 1; }
      m.recovery = Math.round(m.recovery * PROFILE.recovery);   // the profile stretches recovery times
      if (!drawn.has(k)) out.push(`Muscle “${m.name}” has no region on the figures, so it shows in the charts only.`);
    }
    for (const [id, ex] of Object.entries(EXERCISES)) {
      if (!ex.name) ex.name = id;
      ex.muscles = Object.fromEntries(Object.entries(ex.muscles || {}).filter(([m, w]) => {
        if (!MUSCLES[m]) out.push(`Exercise “${ex.name}” names a muscle that is not in MUSCLES: ${m}.`);
        else if (!num(w) || w <= 0) out.push(`Exercise “${ex.name}” needs a weight above 0 for ${MUSCLES[m].name}.`);
        else return true;
        return false;
      }));
      if (!Object.keys(ex.muscles).length) out.push(`Exercise “${ex.name}” works no muscle.`);
      // its own sets and rest, if it gives them
      if (ex.sets != null && !okSets(ex.sets)) { out.push(`Exercise “${ex.name}” has a number of sets that does not fit. Using the usual ${MODEL.sets}.`); delete ex.sets; }
      if (ex.rest != null && !(num(ex.rest) && ex.rest >= 0)) { out.push(`Exercise “${ex.name}” has a rest time that is not a number of seconds. Using the usual rest.`); delete ex.rest; }
    }
    const ids = new Set();
    PROGRAMS.forEach((p, n) => {
      if (!p.id || ids.has(p.id)) { out.push(`Program ${n + 1} needs an id of its own.`); p.id = `program-${n + 1}`; }
      ids.add(p.id);
      if (!p.name) p.name = p.id;
      const days = Array.isArray(p.days) ? p.days : [];
      if (days.length !== DAYS.length) {
        out.push(`Program “${p.name}” lists ${days.length} days; a week has ${DAYS.length}. ` + (days.length > DAYS.length ? 'The extra ones are left out.' : 'The missing ones count as rest.'));
      }
      p.days = DAYS.map((wd, d) => {
        const day = days[d];
        if (!day) return null;
        const name = day.name || wd;
        // an exercise is listed by its id; a day may also give it values of its own
        const exercises = (day.exercises || []).map(e => (typeof e === 'string' ? { id: e } : e)).filter(e => {
          if (!e || !EXERCISES[e.id]) out.push(`“${name}” in “${p.name}” uses an exercise that is not in EXERCISES: ${e && e.id}.`);
          else if (e.sets != null && !okSets(e.sets)) out.push(`${EXERCISES[e.id].name} in “${name}” (“${p.name}”) needs a number of sets.`);
          else return true;
          return false;
        }).map(e => {
          if (e.rest != null && !(num(e.rest) && e.rest >= 0)) out.push(`${EXERCISES[e.id].name} in “${name}” (“${p.name}”) has a rest time that is not a number of seconds. Using the usual rest.`);
          return entry(e);
        });
        // a superset is two exercises: the mark is on the second, so it needs one before it that is not in one already
        exercises.forEach((e, i) => {
          if (!e.superset || (i && !exercises[i - 1].superset)) return;
          out.push(`${EXERCISES[e.id].name} in “${name}” (“${p.name}”) cannot be a superset: ${i ? 'a superset is two exercises, and the one before it is in one already' : 'there is no exercise before it'}.`);
          join(e, false);
        });
        return exercises.length ? { name, ...(day.note ? { note: day.note } : {}), exercises } : null;   // a day with nothing left in it is a rest day (a note is not shown: it is only kept)
      });
    });
    return out;
  }

  // One exercise of a day, as the page works with it. Sets, reps and rest: the day's own if it gives
  // them, else the exercise's, else the usual. A range of sets, such as [3, 4], is shown as "3–4" and
  // counted as its middle. "own" is what the data says (a change on the page goes over it); "src" is
  // the entry as it was written, which is what is kept when the program is changed on the page.
  function entry(e) {
    const ex = EXERCISES[e.id], range = [].concat(e.sets ?? ex.sets ?? MODEL.sets), lo = Math.min(...range), hi = Math.max(...range);
    const rest = typeof e.rest === 'number' && isFinite(e.rest) && e.rest >= 0 ? e.rest : ex.rest;
    const own = { sets: (lo + hi) / 2, setsText: lo === hi ? String(lo) : `${lo}–${hi}`, reps: String(e.reps ?? ex.reps ?? MODEL.reps ?? '') };
    return { id: e.id, ...own, own, rest, superset: !!e.superset, src: e };
  }
  // A superset is two exercises done in turn, each in the other's rests. The second of the two
  // carries the mark: `superset: true` says it is done with the exercise before it.
  function join(e, on) { e.superset = on; if (on) e.src.superset = true; else delete e.src.superset; }
  // The blocks of a session: an exercise on its own, or the two of a superset.
  const blocksOf = ex => ex.reduce((a, e) => (e.superset && a.length ? a[a.length - 1].push(e) : a.push([e]), a), []);

  // Colours come from the stylesheet (custom properties on :root), so the figures, the charts and
  // the page share one set. Load runs light to dark in one warm hue.
  const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const rgb = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16));
  const SURFACE = css('--ground'), REST = css('--rest'), NONE = css('--none');
  const LOAD = css('--load'), SOFT = css('--soft'), OVER = css('--over');
  const GOOD = css('--good'), WARM = css('--warm');   // ready for a session; not ready in time
  const RAMP = [1, 2, 3, 4, 5].map(n => css('--r' + n)), STOPS = RAMP.map(rgb);

  // The muscles of the exercise shown: primary ones are violet, strong secondary ones blue,
  // secondary ones a pale blue.
  const PRIMARY = css('--primary'), STRONG = css('--strong'), SECOND = css('--secondary');
  // How a muscle takes part in an exercise, read from its weight: 1 = primary (a full set),
  // 2 = secondary (the smallest share in the library), 3 = strong secondary (any share between the two).
  const SHARES = [...new Set(Object.values(EXERCISES).flatMap(e => Object.values(e.muscles)).filter(w => w < 1))].sort((a, b) => a - b);
  const roleOf = w => (!w ? 0 : w >= 1 ? 1 : w > SHARES[0] ? 3 : 2);
  const ROLE = ['not used', 'primary', 'secondary', 'strong secondary'];

  const $ = id => document.getElementById(id);
  const fmt = n => String(Math.round(n * 10) / 10);
  const pct = v => Math.round(v * 100) + '%';
  const sets = n => `${fmt(n)} ${n === 1 ? 'set' : 'sets'}`;
  const two = n => String(n).padStart(2, '0');
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

  // ---- colour of a muscle on the figures ----
  // Load runs from a blush (nothing) to red (the full amount).
  function ramp(v) {
    const x = Math.max(0, Math.min(1, v)) * (STOPS.length - 1), k = Math.min(STOPS.length - 2, Math.floor(x)), t = x - k;
    return `rgb(${STOPS[k].map((c, n) => Math.round(c + (STOPS[k + 1][n] - c) * t)).join(' ')})`;
  }
  // Fatigue on the figures does not run evenly along those tones: most muscles sit low, between
  // nothing and a quarter of a full session, so the low end gets more of the tones and 10% and 20%
  // can be told apart. FAT_AT: the share of a full session at which each of the five tones is reached.
  const FAT_AT = [0, 0.12, 0.25, 0.75, 1];   // evenly spread they would be at 0, 0.25, 0.5, 0.75 and 1: from 75% on nothing changes
  function fatRamp(v) {
    const x = Math.max(0, Math.min(1, v)), k = Math.min(FAT_AT.length - 2, FAT_AT.findLastIndex(a => x >= a));
    return ramp((k + (x - FAT_AT[k]) / (FAT_AT[k + 1] - FAT_AT[k])) / (FAT_AT.length - 1));
  }

  // ---- analysis ----
  function analyze(program) {
    const day = DAYS.map((_, d) => {
      const load = Object.fromEntries(KEYS.map(k => [k, { direct: 0, indirect: 0, eff: 0, items: [] }]));
      (program.days[d]?.exercises || []).forEach((e, i) => {
        for (const [m, w] of Object.entries(EXERCISES[e.id].muscles)) {
          const L = load[m];
          if (w >= 1) L.direct += e.sets; else L.indirect += e.sets * w;
          L.eff += e.sets * w;
          L.items.push({ d, i, id: e.id, sets: e.sets, w });
        }
      });
      return load;
    });

    const week = Object.fromEntries(KEYS.map(m => {
      const w = { direct: 0, indirect: 0, eff: 0, days: [] };
      day.forEach((load, d) => {
        w.direct += load[m].direct; w.indirect += load[m].indirect; w.eff += load[m].eff;
        if (load[m].eff > 0) w.days.push(d);
      });
      return [m, w];
    }));

    // Fatigue in effective sets at hour t of the week, assuming the program
    // repeats every week (so Monday carries what is left from last week).
    // eff: the sets a day gives, where they are not the muscle's own: those of one of its parts.
    function at(m, t, eff = d => day[d][m].eff) {
      // half-life: the muscle's recovery time is when RECOVERED_AT of a session's fatigue is left
      const hl = MUSCLES[m].recovery * Math.log(2) / Math.log(1 / RECOVERED_AT);
      const wrap = 1 / (1 - 2 ** (-WEEK_H / hl));
      let v = 0;
      day.forEach((load, d) => {
        const sets = eff(d);
        if (!sets) return;
        let dt = t - (d * 24 + WORKOUT_HOUR);
        if (dt < 0) dt += WEEK_H;
        v += sets * 2 ** (-dt / hl) * wrap;
      });
      return v;
    }

    const fat = DAYS.map((_, d) => Object.fromEntries(KEYS.map(m => {
      const total = at(m, d * 24 + WORKOUT_HOUR), today = day[d][m].eff, carry = total - today;
      return [m, { total, today, carry, rehit: today >= REHIT_LOAD && carry >= REHIT_CARRY }];
    })));

    // Whole-body fatigue at hour t: every muscle's fatigue as a share of a full session, averaged,
    // with larger muscles counting more.
    const sizes = KEYS.reduce((a, m) => a + MUSCLES[m].size, 0);
    const body = t => KEYS.reduce((a, m) => a + MUSCLES[m].size * at(m, t), 0) / sizes / SESSION_CAP;

    return { day, week, fat, at, body };
  }

  const weekStatus = eff =>
    eff === 0 ? ['none', 'Not trained'] : eff < WEEK_MIN ? ['low', 'Below goal'] : eff <= WEEK_MAX ? ['ok', 'Goal reached'] : ['over', 'More than useful'];

  // ---- state ----
  // before = the figures show fatigue going into the session instead of after it
  // edit = the program can be changed on the page; peek = an exercise of the library that is pointed
  // at in the list of ones to add; ask = the step that waits for a yes; who = the person's details are open
  const state = { program: PROGRAMS[0]?.id, tab: 'week', logEx: null, logSes: null, logOld: false, logDay: false, logHow: {}, logMore: 8, logSpan: '12', logMus: null, muscle: null, hoverMuscle: null, hoverEx: null, pinEx: null, before: false, edit: false, peek: null, ask: null, who: false, part: null, hoverPart: null };
  let P, A;
  const isWeek = () => state.tab === 'week';
  const hasSession = () => !isWeek() && !!P.days[state.tab];
  const showBefore = () => hasSession() && state.before;
  // The tone of a muscle on the figures. One the program never trains stays neutral (striped in the
  // week view). Day: its fatigue as a share of a full session. Week: its sets, reaching a warm red at
  // the goal and the full red at the upper limit. Past the limit it takes the "over" colour.
  const weekTone = eff => (eff < WEEK_MIN ? GOAL_TONE * eff / WEEK_MIN : GOAL_TONE + (1 - GOAL_TONE) * Math.min(1, (eff - WEEK_MIN) / (WEEK_MAX - WEEK_MIN)));
  // A muscle may have parts (MUSCLES[m].parts), which the figures can show one by one. A part has
  // sets and nothing else: an exercise's sets for the muscle, times the share of them that reaches
  // the part (EXERCISES[id].parts, all of it where the exercise does not say). Fatigue, goals and
  // the rest of the page stay with the whole muscle.
  const partsOf = m => (m && MUSCLES[m].parts) || null;
  const partShare = (id, m, p) => EXERCISES[id].parts?.[m]?.[p] ?? 1;
  const partDay = (m, p, d) => A.day[d][m].items.reduce((a, it) => a + it.sets * it.w * partShare(it.id, m, p), 0);
  const partWeek = (m, p) => DAYS.reduce((a, _, d) => a + partDay(m, p, d), 0);
  const opened = (m, p) => !!p && m === state.muscle;   // this shape is a part of the selected muscle: such a muscle is shown in its parts
  // What is pointed at stands out and the rest of the body fades. In the selected muscle a part is
  // pointed at, not the muscle: its other parts then fade too, though less than the rest.
  const hovOf = el => !!state.hoverMuscle && el.dataset.m === state.hoverMuscle && (!state.hoverPart || el.dataset.p === state.hoverPart);
  const nearOf = el => !!state.hoverPart && el.dataset.m === state.hoverMuscle && el.dataset.p !== state.hoverPart;
  // A part's fatigue at a day's session, as a share of a full session: what the muscle's would be
  // if every exercise gave the muscle what it gives this part. It is for the figures only;
  // everything that is worked out from fatigue uses the whole muscle's.
  function partFat(m, p, d) {
    const total = A.at(m, d * 24 + WORKOUT_HOUR, day => partDay(m, p, day)) / SESSION_CAP;
    return { total, carry: total - partDay(m, p, d) / SESSION_CAP };
  }
  // a part's tone on the figures: its sets in the week, or its fatigue on the day that is shown, on the scales the muscles use
  function partTone(m, p, view) {
    const eff = partWeek(m, p);
    if (!eff) return isWeek() ? `url(#none-${view})` : REST;
    if (isWeek()) return eff > WEEK_MAX ? OVER : ramp(weekTone(eff));
    const v = partFat(m, p, state.tab)[showBefore() ? 'carry' : 'total'];
    return v > 1 ? OVER : fatRamp(v);
  }
  // The colour of a share of a set, in the exercise that is shown. The steps of a muscle have their
  // colours: primary for a full set, then strong secondary and secondary. A part can get a share
  // between two steps, or less than the smallest; its colour is then so far between the two
  // colours, or between "not used" and secondary.
  const ROLE_STOPS = [[0, REST], [SHARES[0] ?? 0.5, SECOND], ...(SHARES.length > 1 ? [[SHARES[SHARES.length - 1], STRONG]] : []), [1, PRIMARY]];
  function roleTint(w) {
    if (!(w > 0)) return REST;
    if (w >= 1) return PRIMARY;
    const k = ROLE_STOPS.findIndex(([at]) => w < at), [a, ca] = ROLE_STOPS[k - 1], [b, cb] = ROLE_STOPS[k], t = (w - a) / (b - a);
    return t <= 0 ? ca : `rgb(${rgb(ca).map((c, n) => Math.round(c + (rgb(cb)[n] - c) * t)).join(', ')})`;
  }
  // what an exercise gives every muscle it works, and every part of those that have parts
  const sharesOf = id => Object.entries(EXERCISES[id].muscles).flatMap(([m, w]) => (partsOf(m) ? Object.keys(partsOf(m)).map(p => w * partShare(id, m, p)) : [w]));
  function loadTone(m, view) {
    const eff = A.week[m].eff;
    if (!eff) return isWeek() ? `url(#none-${view})` : REST;
    if (isWeek()) return eff > WEEK_MAX ? OVER : ramp(weekTone(eff));
    const v = A.fat[state.tab][m][showBefore() ? 'carry' : 'total'] / SESSION_CAP;
    return v > 1 ? OVER : fatRamp(v);
  }
  const activeEx = () => state.hoverEx || state.pinEx;
  const exOf = ref => P.days[ref.d].exercises[ref.i];
  const shown = () => state.peek || (activeEx() ? exOf(activeEx()).id : null);   // the exercise whose muscles the figures show
  const sameRef = (a, b) => (!a && !b) || (!!a && !!b && a.d === b.d && a.i === b.i);
  const dayName = d => (P.days[d] ? P.days[d].name : 'Rest');
  const daySets = d => (P.days[d] ? P.days[d].exercises.reduce((a, e) => a + e.sets, 0) : 0);

  // ---- figures: a flat tone per muscle, under a shaded render of the model that gives it form ----
  const VIEWS = ['front', 'back'];
  function buildBody(svg, view, mini) {
    svg.setAttribute('viewBox', '14 5 174 434');
    const { sil, detail, bone } = BODY.views[view];
    // a region whose muscle is not in the data is drawn like the rest of the body
    const shapes = BODY.views[view].shapes.filter(s => MUSCLES[s.m]);
    const other = BODY.views[view].other + BODY.views[view].shapes.filter(s => !MUSCLES[s.m]).map(s => s.d).join('');
    // the small figures (mini) use the clip and the stripes of the large ones, and have nothing to click
    svg.innerHTML = (mini ? '' :
      `<defs><clipPath id="clip-${view}"><path d="${sil}" clip-rule="evenodd"/></clipPath>` +
      // fine stripes: the fill of a muscle that gets no sets in the week
      `<pattern id="none-${view}" width="3.4" height="3.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
      `<rect width="3.4" height="3.4" fill="${REST}"/><rect width="1.25" height="3.4" fill="${NONE}"/></pattern></defs>`) +
      `<path class="b-base" d="${sil}"/><path class="b-rest" d="${other}"/>` +
      shapes.map(s => `<path class="rm" data-m="${s.m}"${s.p ? ` data-p="${s.p}"` : ''} d="${s.d}"/>`).join('') +
      `<image class="b-shade" href="img/body-${view}.webp" width="${BODY.W}" height="${BODY.H}" clip-path="url(#clip-${view})"/>` +
      `<path class="b-line" d="${detail}${bone}"/><path class="b-sil" d="${sil}"/>` +
      (mini ? '' : shapes.map(s => `<path class="bm" data-m="${s.m}"${s.p ? ` data-p="${s.p}"` : ''} d="${s.d}"/>`).join('') +
        BODY.views[view].outlines.filter(o => MUSCLES[o.m]).map(o => `<path class="bo" data-m="${o.m}"${o.p ? ` data-p="${o.p}"` : ''} d="${o.d}"/>`).join('') +
        `<g class="b-notes"></g>`);
  }

  function paintBody() {
    const id = shown(), hl = id ? EXERCISES[id].muscles : null;
    document.querySelectorAll('.rm').forEach(p => {
      const m = p.dataset.m, role = hl ? roleOf(hl[m]) : 0;   // in the exercise shown: 1 = primary, 2 = secondary, 3 = strong secondary
      const view = p.ownerSVGElement.id.slice(5);
      // a part of a muscle has the colour of what the exercise gives that part, which may be less than it gives the muscle
      p.style.fill = hl ? (role ? roleTint(hl[m] * (p.dataset.p ? partShare(id, m, p.dataset.p) : 1)) : REST)
        : p.dataset.p ? partTone(m, p.dataset.p, view) : loadTone(m, view);   // a muscle that has parts is always shown part by part
      p.classList.toggle('hov', hovOf(p)); p.classList.toggle('near', nearOf(p));
    });
    document.querySelectorAll('.bm').forEach(p => p.classList.toggle('hov', hovOf(p)));
    // What is selected has one line round it: the muscle as a whole, or the part that is chosen.
    document.querySelectorAll('.bo').forEach(p => p.classList.toggle('sel', p.dataset.m === state.muscle && (state.part ? p.dataset.p === state.part : !p.dataset.p)));
    // The exercise shown has a note beside the body for every muscle it works: what the exercise
    // gives it. A muscle that has parts has a note for each part, so the note says how the exercise
    // reaches them. Each note is on the figure that shows more of the muscle.
    const held = !state.peek && activeEx() ? exOf(activeEx()) : null, notes = { front: [], back: [] };
    if (hl) for (const [m, wgt] of Object.entries(hl)) {
      if (!MUSCLES[m]) continue;
      const says = share => (held ? `+${fmt(held.sets * wgt * share)} ${fmt(held.sets * wgt * share) === '1' ? 'set' : 'sets'}` : cap(ROLE[roleOf(wgt)]));   // an exercise of the library that is not in the day has no sets yet
      const where = key => VIEWS.map(v => [v, NOTES[v].spots[key]?.area || 0]).sort((a, b) => b[1] - a[1])[0];
      const parts = Object.keys(partsOf(m) || {}).filter(p => where(`${m}|${p}`)[1] >= 15);
      if (parts.length) { for (const p of parts) if (partShare(id, m, p) > 0) notes[where(`${m}|${p}`)[0]].push({ key: `${m}|${p}`, name: MUSCLES[m].parts[p], info: says(partShare(id, m, p)) }); }   // no note for a part the exercise does not reach
      else if (where(m)[1]) notes[where(m)[0]].push({ key: m, name: MUSCLES[m].name, info: says(1) });
    }
    VIEWS.forEach(v => drawNotes($('body-' + v), v, notes[v]));
    showDock();
  }

  // ---- notes beside the figures ----
  // Nothing is written on a muscle. A note stands just outside the body, level with its muscle
  // where there is room, and a fine line runs to it from the middle of the muscle, away from the
  // body's centre line: to the left on the front figure, to the right on the back one, the two
  // sides that have room beside them.
  // NOTES holds what that needs, worked out once from the outlines: for every muscle and part the
  // middle of its largest shape on either side and how much of it a view shows, and the body's
  // outer edge on either side, line by line.
  const NOTES = (() => {
    const polys = d => (d.match(/M[^z]*z/g) || []).map(seg => { const n = seg.match(/-?\d*\.?\d+/g).map(Number), pts = [[n[0], n[1]]]; for (let i = 2; i + 1 < n.length; i += 2) pts.push([pts[pts.length - 1][0] + n[i], pts[pts.length - 1][1] + n[i + 1]]); return pts; });
    const middle = pts => { let a = 0, x = 0, y = 0; pts.forEach(([x0, y0], i) => { const [x1, y1] = pts[(i + 1) % pts.length], k = x0 * y1 - x1 * y0; a += k; x += (x0 + x1) * k; y += (y0 + y1) * k; }); return { a: Math.abs(a / 2), x: x / (3 * a), y: y / (3 * a) }; };
    const out = {};
    for (const view of VIEWS) {
      const v = BODY.views[view], spots = {};
      for (const s of v.shapes) {
        const big = polys(s.d).map(middle).sort((a, b) => b.a - a.a)[0];
        if (!big || !(big.a > 0)) continue;
        for (const key of [s.m, ...(s.p ? [`${s.m}|${s.p}`] : [])]) {
          const spot = spots[key] ||= { area: 0 }, side = big.x < BODY.W / 2 ? 'left' : 'right';
          spot.area += big.a;
          if (!spot[side] || big.a > spot[side].a) spot[side] = big;
        }
      }
      const L = new Array(BODY.H + 1).fill(Infinity), R = new Array(BODY.H + 1).fill(-Infinity);
      for (const pts of polys(v.sil)) pts.forEach(([x0, y0], i) => {
        const [x1, y1] = pts[(i + 1) % pts.length];
        for (let y = Math.max(0, Math.ceil(Math.min(y0, y1))); y <= Math.min(BODY.H, Math.floor(Math.max(y0, y1))); y++) {
          const x = y1 === y0 ? x0 : x0 + (x1 - x0) * (y - y0) / (y1 - y0);
          L[y] = Math.min(L[y], x); R[y] = Math.max(R[y], x);
        }
      });
      out[view] = { spots, L, R };
    }
    return out;
  })();
  const NOTE_FONT = ['500 11.5px Outfit, sans-serif', '400 11px Outfit, sans-serif'], VB = { x: 14, w: 174 };   // the figures' view box (see buildBody)
  let noteInk = null;
  function drawNotes(svg, view, notes) {
    const g = svg?.querySelector('.b-notes');
    if (!g) return;
    const box = svg.getBoundingClientRect();
    if (!notes.length || !box.width) return void (g.innerHTML = '');
    const k = VB.w / box.width, left = view === 'front', side = left ? 'left' : 'right', { spots, L, R } = NOTES[view];   // k: units of the figure per pixel
    // How far a note may reach past the figure: up to 110 px, and not into the words of the column beside it or off the page.
    const beside = $('hero').querySelector('.panel').getBoundingClientRect();
    const room = Math.max(0, Math.min(110, left ? box.left - 10 : (beside.left > box.right - 4 ? beside.left - 2 : innerWidth - 10) - box.right));
    const bound = left ? VB.x - room * k : VB.x + VB.w + room * k;
    noteInk ||= document.createElement('canvas').getContext('2d');
    const wide = (t, f) => { noteInk.font = f; return noteInk.measureText(t).width * k; };
    const line = 13.5 * k, high = 2 * line, gap = 3 * k, pad = 5 * k;
    const edge = (y0, y1) => { let e = left ? Infinity : -Infinity; for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(BODY.H, Math.ceil(y1)); y++) e = left ? Math.min(e, L[y]) : Math.max(e, R[y]); return e; };
    const fits = (yc, w) => { const y0 = yc - high / 2, y1 = yc + high / 2, e = edge(y0, y1); if (y0 < 6 || y1 > BODY.H - 4 || !isFinite(e)) return null; const x = left ? e - pad : e + pad; return (left ? x - w < bound : x + w > bound) ? null : x; };   // the note's edge towards the body, where it has room at that height
    const list = notes.map(n => ({ ...n, spot: spots[n.key]?.[side] || spots[n.key]?.left || spots[n.key]?.right })).filter(n => n.spot).sort((a, b) => a.spot.y - b.spot.y)
      .map(n => ({ ...n, w: Math.max(wide(n.name, NOTE_FONT[0]), wide(n.info, NOTE_FONT[1])) + 2 * k }));
    // The notes keep the order of their muscles from top to bottom, so their lines do not cross.
    // Each wants to be level with its muscle; notes that would run into each other share the
    // room evenly round their muscles, and one that has no room beside the body at its height
    // moves to the nearest height where it has, up or down, without passing the note above it.
    const each = high + gap, groups = [];
    for (const n of list) {
      groups.push({ from: n.spot.y, n: [n] });
      for (let g2 = groups[groups.length - 1], g1 = groups[groups.length - 2]; g1 && g1.from + g1.n.length * each > g2.from; g2 = g1, g1 = groups[groups.length - 2]) {
        g1.n.push(...g2.n); groups.pop();
        g1.from = g1.n.reduce((a, x, i) => a + x.spot.y - i * each, 0) / g1.n.length;
      }
    }
    let low = -Infinity, html = '';
    for (const grp of groups) grp.n.forEach((n, i) => {
      const least = Math.max(low + each, 6 + high / 2), want = Math.max(grp.from + i * each, least);
      let yc = want, x = fits(yc, n.w);
      for (let off = 2; x == null && off < BODY.H; off += 2) for (const y of [want + off, want - off]) if (x == null && y >= least) { x = fits(y, n.w); if (x != null) yc = y; }
      if (x == null) return;   // no room for it anywhere beside the body
      low = yc;
      const t = `x="${x.toFixed(1)}" text-anchor="${left ? 'end' : 'start'}" stroke-width="${(3.2 * k).toFixed(2)}"`;
      html += `<path class="bn-line" stroke-width="${(0.9 * k).toFixed(2)}" d="M${n.spot.x.toFixed(1)} ${n.spot.y.toFixed(1)}L${(x + (left ? 1 : -1) * 2 * k).toFixed(1)} ${yc.toFixed(1)}"/>` +
        `<circle class="bn-dot" cx="${n.spot.x.toFixed(1)}" cy="${n.spot.y.toFixed(1)}" r="${(1.8 * k).toFixed(2)}"/>` +
        `<text class="bn-name" ${t} y="${(yc - 0.22 * line).toFixed(1)}" font-size="${(11.5 * k).toFixed(2)}">${esc(n.name)}</text>` +
        `<text class="bn-info" ${t} y="${(yc + 0.74 * line).toFixed(1)}" font-size="${(11 * k).toFixed(2)}">${esc(n.info)}</text>`;
    });
    g.innerHTML = html;
  }

  // On a phone the exercises are under the figures, so holding one would change figures that are out
  // of view. While that is so and the list is on the screen, the figures float in small in a corner;
  // a tap on them goes to the large ones.
  const PHONE = matchMedia('(max-width: 760px)');
  let figsSeen = true, listSeen = false;
  function showDock() { $('dock').hidden = !(PHONE.matches && !figsSeen && listSeen && shown()); }
  new IntersectionObserver(([e]) => { figsSeen = e.isIntersecting; showDock(); }, { threshold: 0.35 }).observe(document.querySelector('.figs'));
  new IntersectionObserver(([e]) => { listSeen = e.isIntersecting; showDock(); }).observe($('side'));
  PHONE.addEventListener('change', showDock);
  $('dock').addEventListener('click', () => $('stage').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }));

  // The scale uses the figures' own colours: a strip from no load to the limit, then a block for "over".
  // On a training day it carries the switch between fatigue after the session (the default) and before it.
  function renderLegend() {
    const el = $('legend'), ref = shown(), week = isWeek();
    if (ref) {
      // the key for the exercise shown; its swatches are drawn by the stylesheet
      const chip = (k, t) => `<li><i class="lg-chip k${k}"></i>${t}</li>`;
      const got = sharesOf(ref);   // the steps are named for what the figures show, parts of muscles among them
      el.innerHTML = `<div class="lg-head"><b>${EXERCISES[ref].name}</b><span class="lg-note">muscles it works</span></div>` +
        // the middle step is named only when the exercise has such a muscle
        `<ul class="lg-roles">${chip(1, 'Primary')}${got.some(w => roleOf(w) === 3) ? chip(3, 'Strong secondary') : ''}${chip(2, 'Secondary')}${chip(0, 'Not used')}</ul>`;
      return;
    }
    const opt = (id, text) => { const on = state.before === (id === 'before'); return `<button data-when="${id}" aria-pressed="${on}"${on ? ' class="on"' : ''}>${text}</button>`; };
    const when = hasSession() ? `<span class="seg" role="group" aria-label="Moment shown">${opt('after', 'After session')}${opt('before', 'Before')}</span>` : '';
    // the strip: blush to red; in the week view it is drawn from the same rule as the figures, a
    // warm red at the goal and the full red at the upper limit
    const steps = upTo => RAMP.map((c, n) => `${c} ${(FAT_AT[n] * upTo).toFixed(1)}%`);   // the tones where the figures reach them
    const never = KEYS.some(m => !A.week[m].eff), goal = 100 * WEEK_MIN / WEEK_MAX;
    const weekStops = Array.from({ length: 21 }, (_, n) => `${ramp(weekTone(WEEK_MAX * n / 20))} ${n * 5}%`);
    const [title, stops, ticks, note, key] = week
      ? ['Sets per week', weekStops, [[0, '0'], [goal, fmt(WEEK_MIN)], [100, fmt(WEEK_MAX)]], `goal ${fmt(WEEK_MIN)}, full red at ${fmt(WEEK_MAX)}`,
         never ? '<li><i class="lg-chip hatch"></i>Not trained this week</li>' : '']
      : ['Fatigue', steps(100), [[0, '0'], [20, '20'], [50, '50'], [100, '100%']], when ? '% of a full session' : 'colour = % of a full session',
         never ? '<li><i class="lg-chip k0"></i>Not trained in this program</li>' : ''];
    el.innerHTML = `<div class="lg-head"><b>${title}</b>${when}<span class="lg-note">${note}</span></div>` +
      `<div class="lg-scale"><i class="lg-ramp" style="background:linear-gradient(90deg, ${stops.join(', ')})"></i><i class="lg-over" style="background:${OVER}"></i>` +
      `<div class="lg-ticks">${ticks.map(([x, t]) => `<span style="left:${x}%">${t}</span>`).join('')}</div><span class="lg-ticks">over</span></div>` +
      (key ? `<ul class="lg-roles lg-none">${key}</ul>` : '');
  }

  // ---- days ----
  const weekSets = () => DAYS.reduce((n, _, d) => n + daySets(d), 0);

  function renderDays() {
    $('days').innerHTML = DAYS.map((wd, d) =>
      `<button class="day${P.days[d] ? '' : ' rest'}" data-tab="${d}" aria-current="${state.tab === d}">` +
      `<span class="d-wd">${wd}</span><b class="d-name">${esc(dayName(d))}</b></button>`).join('') +
      `<button class="day week" data-tab="week" aria-current="${isWeek()}"><span class="d-wd">All</span><b class="d-name">Week</b></button>` +
      (LOG ? `<button class="day week log" data-tab="log" aria-current="${isLog()}"><span class="d-wd">Done</span><b class="d-name">Log</b></button>` : '');   // only with a log of done sets
  }

  // ---- day summary ----
  function renderSummary() {
    let when, word, lede, stats;
    if (isWeek()) {
      const st = KEYS.map(m => weekStatus(A.week[m].eff)[0]);
      when = 'Monday to Sunday'; word = 'The week';
      lede = 'Effective sets per muscle, summed over every session of the week.';
      stats = [[fmt(weekSets()), 'sets'], [st.filter(s => s === 'over').length, `over ${fmt(WEEK_MAX)} sets`, true], [st.filter(s => s === 'none').length, 'not trained']];
    } else {
      const day = P.days[state.tab];
      when = DAY_NAMES[state.tab]; word = dayName(state.tab);
      lede = !day ? 'No session. What shows is the fatigue left from earlier days.'
        : showBefore() ? 'Fatigue going into the session: what is left from earlier days.' : 'Fatigue right after the session, including what is left from earlier days.';
      stats = [[fmt(daySets(state.tab)), 'sets'], [day ? day.exercises.length : 0, 'exercises'], ...(day ? [[minutes(daySeconds(state.tab)), 'minutes']] : []),
               [KEYS.filter(m => A.fat[state.tab][m].total / SESSION_CAP > 1).length, 'overloaded', true]];
    }
    $('summary').innerHTML = `<p class="s-day">${when}</p><h2 class="s-title">${esc(word)}</h2><p class="s-lede">${lede}</p>` +
      `<dl class="s-stats">${stats.map(([n, l, warn]) => `<div${n && warn ? ' class="warn"' : ''}><dt>${n}</dt><dd>${l}</dd></div>`).join('')}</dl>`;
  }

  // ---- rest times and the length of a session ----
  // Every set takes SET_S and is followed by its exercise's rest, except the last set of the session.
  // A rest time set on the page is kept in this browser, by exercise, and takes the place of the data's.
  const SET_S = MODEL.setSeconds, REST_S = MODEL.restSeconds, SWITCH_S = MODEL.switchSeconds;
  let rests = {};
  if (SERVER) { for (const [id, o] of Object.entries(USER.exercises || {})) if (Number.isFinite(o?.rest)) rests[id] = o.rest; }
  else try { rests = JSON.parse(localStorage.getItem('wo-rest') || '{}') || {}; } catch {}
  const keepRests = () => (SERVER ? saveUser() : keep('wo-rest', rests));
  const restOf = e => (Number.isFinite(rests[e.id]) ? rests[e.id] : e.rest ?? REST_S);
  const exSeconds = e => e.sets * (SET_S + restOf(e));
  // In a superset a round is one set of each. It lasts as long as the one of the two that needs
  // longer for a set and its rest (and no less than the two sets), so each still has its own rest
  // between its own sets, with the other's set inside it; going from one to the other and back
  // adds SWITCH_S to it. Sets that one has more of than the other are done on their own after the rounds.
  // secs = the block from its first set to the end of its last rest; last = that last rest;
  // spans = what each of its exercises takes: in a superset the first takes what it would on its
  // own, and the second what it adds to that, which is little when its sets fit in the first one's rests
  function blockTime([a, b]) {
    if (!b) return { secs: exSeconds(a), last: restOf(a), spans: [exSeconds(a)] };
    const rounds = Math.min(a.sets, b.sets), rest = Math.max(SET_S + restOf(a), SET_S + restOf(b), 2 * SET_S) - 2 * SET_S, more = a.sets >= b.sets ? a : b;
    const alone = Math.abs(a.sets - b.sets) * (SET_S + restOf(more)), secs = rounds * (2 * SET_S + SWITCH_S + rest) + alone;
    return { secs, last: alone ? restOf(more) : rest, spans: [exSeconds(a), secs - exSeconds(a)] };
  }
  const listSeconds = ex => { const bl = blocksOf(ex).map(blockTime); return bl.length ? bl.reduce((a, b) => a + b.secs, 0) - bl[bl.length - 1].last : 0; };
  const daySeconds = d => listSeconds(P.days[d]?.exercises || []);
  const spansOf = ex => blocksOf(ex).flatMap(b => blockTime(b).spans);   // by exercise, in the order of the session
  const savedSeconds = ex => (ex.length ? ex.reduce((a, e) => a + exSeconds(e), 0) - restOf(ex[ex.length - 1]) - listSeconds(ex) : 0);   // what its supersets take off a session
  const minutes = s => Math.round(s / 60);
  const length = s => (minutes(s) < 60 ? `${minutes(s)} min` : `${Math.floor(minutes(s) / 60)} h ${minutes(s) % 60} min`);
  const clock = s => `${Math.floor(s / 60)}:${two(Math.round(s % 60))}`;

  // Sets and reps set on the page are kept in this browser as well, by exercise, so they hold on
  // every day the exercise is in. They take the place of the data's.
  let edits = {};
  if (SERVER) { for (const [id, o] of Object.entries(USER.exercises || {})) { const e = { ...(Number.isFinite(o?.sets) ? { sets: o.sets } : {}), ...(typeof o?.reps === 'string' ? { reps: o.reps } : {}) }; if (Object.keys(e).length) edits[id] = e; } }
  else try { edits = JSON.parse(localStorage.getItem('wo-sets') || '{}') || {}; } catch {}
  const editOf = e => edits[e.id] || {};
  const edited = e => Number.isFinite(editOf(e).sets) || typeof editOf(e).reps === 'string';
  function applyEdits() {
    for (const p of PROGRAMS) for (const day of p.days) for (const e of day?.exercises || []) {
      const ed = editOf(e), n = Number.isFinite(ed.sets) && ed.sets > 0 ? ed.sets : null;
      e.sets = n ?? e.own.sets; e.setsText = n ? String(n) : e.own.setsText; e.reps = typeof ed.reps === 'string' ? ed.reps : e.own.reps;
    }
  }
  applyEdits();
  function saveEdits() {
    for (const id of Object.keys(edits)) if (!Object.keys(edits[id]).length) delete edits[id];
    if (SERVER) saveUser(); else keep('wo-sets', edits);
    applyEdits(); A = analyze(P);
  }
  const attr = s => esc(String(s)).replace(/"/g, '&quot;');
  const setsLabel = e => (e.reps ? `${e.setsText} × ${esc(e.reps)}` : `${e.setsText} sets`);

  // ---- exercises ----
  // a screen that is touched has nothing to point with: there a tap holds an exercise
  const TOUCH = matchMedia('(hover: none)').matches;
  const HINT = `<p class="x-hint">${TOUCH ? 'Tap an exercise to see the muscles it works and to set its sets, reps and rest. Tap it again to let go.' : 'Point at an exercise to see the muscles it works. Click to hold it and set its sets, reps and rest.'}</p>`;
  const listHead = (title, n, time) => `<div class="x-head"><h3>${title}</h3>${n ? `<span>${fmt(n)} sets${time ? `, about ${time}` : ''}</span>` : ''}</div>`;

  const changed = e => edited(e) || Number.isFinite(rests[e.id]);   // sets, reps or rest set on the page
  const RESET = ' <button data-edit="reset" aria-label="Reset sets, reps and rest">Reset</button>';
  // an exercise's name, and under it the muscles it works: the primary ones, then the strong
  // secondary ones, a shade darker, then the secondary ones
  function exName(ex, time = '') {
    const ms = Object.entries(ex.muscles), names = keep => ms.filter(keep).map(([m]) => `<span data-m="${m}">${MUSCLES[m].name}</span>`).join(', ');
    const strong = names(([, w]) => roleOf(w) === 3).toLowerCase(), light = names(([, w]) => roleOf(w) === 2).toLowerCase();
    const sec = [strong && `<span class="x-mid">${strong}</span>`, light].filter(Boolean).join(', ');
    return `<span class="x-main"><b>${ex.name}${time}</b><span class="x-m"><span class="x-prim">${names(([, w]) => w >= 1)}</span>${sec ? ` <span class="x-sec">+ ${sec}</span>` : ''}</span></span>`;
  }
  const GRIP = '<svg viewBox="0 0 10 16" width="10" height="16" aria-hidden="true"><path d="M3 3h.01M7 3h.01M3 8h.01M7 8h.01M3 13h.01M7 13h.01"/></svg>';
  const CROSS = '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7"/></svg>';
  // One exercise of a session. no = the number of its block, of `blocks` in the session; pair = 0 for
  // an exercise on its own, 1 and 2 for the first and the second of a superset, which share a number.
  function exRow(d, i, no, blocks, pair) {
    const list = P.days[d].exercises, e = list[i], ex = EXERCISES[e.id], held = sameRef(state.pinEx, { d, i }), ed = state.edit;
    const other = pair ? list[pair === 1 ? i + 1 : i - 1] : null, thru = pair === 1 ? ' x-thru' : '';
    const span = spansOf(list)[i];
    const alone = `${e.setsText} ${e.sets === 1 ? 'set' : 'sets'} of ${SET_S} s, each followed by its rest`, both = other && clock(blockTime(pair === 1 ? [e, other] : [other, e]).secs);
    const tip = pair === 2 ? `What it adds to the session. Its sets are done in the rests of ${EXERCISES[other.id].name}, so they add only the change between the two and what does not fit in those rests. The two take ${both} together.`
      : `About how long it takes: ${alone}.` + (pair ? ` ${EXERCISES[other.id].name} is done in its rests: the two take ${both} together.` : '');
    const time = ` <span class="x-time" title="${attr(tip)}">(${pair === 2 ? '+' : ''}${clock(span)})</span>`;
    // while the program is being changed: a grip to drag the row by, a cross that takes it out, and,
    // for the exercise that is held, its place in the session, the day it is on and its superset
    const free = k => list[k] && !list[k].superset && !list[k + 1]?.superset;   // an exercise on its own
    const place = !ed ? '' : `<div class="x-edit x-move${thru}"><span class="x-cell"><span>Order</span><button data-shift="-1" aria-label="Move up"${no ? '' : ' disabled'}>↑</button>` +
      `<button data-shift="1" aria-label="Move down"${no < blocks - 1 ? '' : ' disabled'}>↓</button></span><span class="x-cell"><span>Move to</span>` +
      DAYS.map((wd, k) => (k === d ? '' : `<button class="x-day" data-to="${k}" aria-label="Move to ${DAY_NAMES[k]}">${wd}</button>`)).join('') + `</span>` +
      (pair ? `<span class="x-cell"><span>Superset</span><button class="x-day" data-join="off" aria-label="End the superset with ${attr(EXERCISES[other.id].name)}">End</button></span>`
        : free(i - 1) || free(i + 1) ? `<span class="x-cell"><span>Superset</span>` +
          (free(i - 1) ? `<button class="x-day" data-join="up" aria-label="Do it as a superset with ${attr(EXERCISES[list[i - 1].id].name)}, the exercise above">With above</button>` : '') +
          (free(i + 1) ? `<button class="x-day" data-join="down" aria-label="Do it as a superset with ${attr(EXERCISES[list[i + 1].id].name)}, the exercise below">With below</button>` : '') + `</span>` : '') + `</div>`;
    return (ed && pair !== 2 ? `<span class="x-grip" data-grip title="Drag to change the order">${GRIP}</span>` : '') +
      `<button class="xrow${held ? ' held' : ''}${pair ? (pair === 1 ? ' x-top' : ' x-bot') : ''}" data-d="${d}" data-i="${i}" aria-pressed="${held}"><span class="x-no">${pair === 2 ? '' : no + 1}</span>` +
      `${exName(ex, time)}<span class="x-sets">${setsLabel(e)}</span>` +
      (pair === 2 || held ? `<span class="x-tags">${pair === 2 ? '<span class="x-ss">Superset</span>' : ''}${held ? '<span class="x-held">Held</span>' : ''}</span>` : '') + `</button>` +
      (ed ? `<button class="x-del" data-del="${i}" aria-label="Remove ${attr(ex.name)}" title="Remove">${CROSS}</button>` : '') +
      // while it is held, its sets, reps and rest time can be set
      // (one row; a single Reset under it puts all three back)
      (held ? `<div class="x-edit${thru}"><span class="x-cell"><span>Sets</span><button data-sets="-1" aria-label="One set fewer">−</button><b class="fig">${e.setsText}</b><button data-sets="1" aria-label="One set more">+</button></span>` +
        `<span class="x-cell"><span>Reps</span><input data-reps value="${attr(e.reps)}" size="6" maxlength="12" autocomplete="off" spellcheck="false" aria-label="Reps per set"></span>` +
        `<span class="x-cell x-pause"><span>Rest</span><button data-rest="-15" aria-label="15 seconds less rest between sets">−</button><b class="fig">${clock(restOf(e))}</b>` +
        `<button data-rest="15" aria-label="15 seconds more rest between sets">+</button></span></div>` +
        `<p class="x-all${thru}">These hold on every day this exercise is in.${changed(e) ? RESET : ''}</p>${place}` : '');
  }
  // the rows of a session: one item for an exercise on its own, one for the two of a superset
  const exList = d => { const list = P.days[d].exercises; return blocksOf(list).map((b, no, all) => `<li${b.length > 1 ? ' class="x-pair"' : ''}>${b.map((e, n) => exRow(d, list.indexOf(e), no, all.length, b.length > 1 ? n + 1 : 0)).join('')}</li>`).join(''); };

  // one session: a heading and its exercises
  const session = (d, title) => listHead(title, daySets(d), length(daySeconds(d))) +
    (state.edit ? `<label class="e-field x-name"><span>Session name</span><input data-dname value="${attr(P.days[d].name)}" maxlength="40" autocomplete="off" spellcheck="false"></label>` : '') +
    `<ol class="x-list">${exList(d)}</ol>`;

  // ---- changing the program on the page ----
  // A step that cannot be taken back asks first, in its own place: the button turns into the question.
  const ask = (key, label, question, yes) => (state.ask === key ? `<span class="e-ask">${question} <button data-yes="${key}">${yes}</button><button data-ask="">Keep</button></span>`
    : `<button data-ask="${key}">${label}</button>`);
  // The library, searched by the words typed: each has to be in the exercise's name or in a muscle
  // it works. Those that match by name come first, then those that train the muscle directly.
  let addText = '';
  function findEx(q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return Object.entries(EXERCISES).map(([id, ex]) => {
      const name = ex.name.toLowerCase(), ms = Object.entries(ex.muscles).map(([m, w]) => [MUSCLES[m].name.toLowerCase(), w]);
      const hit = (w, list) => list.some(([n]) => n.includes(w));
      if (!words.every(w => name.includes(w) || hit(w, ms))) return null;
      return { id, rank: words.every(w => name.includes(w)) ? 0 : words.every(w => name.includes(w) || hit(w, ms.filter(([, x]) => x >= 1))) ? 1 : 2 };
    }).filter(Boolean).sort((a, b) => a.rank - b.rank || EXERCISES[a.id].name.localeCompare(EXERCISES[b.id].name)).slice(0, 8);
  }
  function foundList() {
    const has = new Set((P.days[state.tab]?.exercises || []).map(e => e.id)), found = findEx(addText);
    return found.map(({ id }) => `<li><button class="xrow x-pick" data-pick="${id}">${exName(EXERCISES[id])}<span class="x-sets">${has.has(id) ? 'Add again' : 'Add'}</span></button></li>`).join('') ||
      (addText.trim() ? '<li class="x-nofind">No exercise in the library matches.</li>' : '');
  }
  const addField = () => `<div class="x-add"><input data-add type="text" value="${attr(addText)}" placeholder="Add an exercise: type a name or a muscle" autocomplete="off" spellcheck="false" aria-label="Add an exercise: type a name or a muscle">` +
    `<ul class="x-found" id="found">${foundList()}</ul></div>`;

  function weekPlan() {
    const max = Math.max(1, ...DAYS.map((_, d) => daySets(d)));
    return listHead('Week plan', weekSets()) + `<ol class="x-list">${DAYS.map((wd, d) => {
      const day = P.days[d];
      return `<li><button class="xrow wk${day ? '' : ' rest'}" data-tab="${d}"><span class="x-no">${wd}</span>` +
        `<span class="x-main"><b>${esc(dayName(d))}</b><span class="x-m">${day ? `${day.exercises.length} exercises, about ${length(daySeconds(d))}` : 'No session'}</span></span>` +
        `<span class="x-sets">${day ? `${fmt(daySets(d))} sets` : ''}</span><i class="x-bar"><i style="width:${100 * daySets(d) / max}%"></i></i></button></li>`;
    }).join('')}</ol><p class="x-hint">${state.edit ? 'Choose a day to change its session.' : 'Choose a day to see its session.'}</p>`;
  }

  function renderSide() {
    const d = state.tab, ed = state.edit && !isWeek(), n = P.days[d]?.exercises.length;
    let html;
    if (isWeek()) html = weekPlan();
    else if (P.days[d]) html = session(d, 'Exercises') + (!ed ? HINT : addField() +
      `<p class="x-hint">Drag an exercise by its grip to change the order. ${TOUCH ? 'Tap' : 'Click'} one to set its sets, reps and rest, to move it to another day, or to do it as a superset with the one beside it.</p>` +
      `<p class="e-acts">${ask('rest', 'Make this a rest day', `Take out this session and its ${n} ${plural(n, 'exercise', 'exercises')}?`, 'Take out')}</p>`);
    else {
      const next = [1, 2, 3, 4, 5, 6].map(n => (d + n) % 7).find(n => P.days[n]);
      const others = DAYS.map((_, k) => k).filter(k => P.days[k]);
      html = listHead('Rest day') + `<p class="x-rest">Nothing is planned for today.` +
        (next === undefined ? '' : ` The next session is ${esc(dayName(next))} on ${DAY_NAMES[next]}.`) + `</p>` +
        (!ed ? '' : addField() + (others.length ? `<p class="e-acts x-copy"><span>Or copy a session</span>${others.map(k => `<button data-copy="${k}">${esc(dayName(k))}, ${DAYS[k]}</button>`).join('')}</p>` : ''));
    }
    $('side').innerHTML = html;
    $('side').classList.toggle('editing', ed);
  }

  // ================= analysis =================
  // Violet is load everywhere on the page. Lighter = indirect sets, darkest = over the limit.
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const plural = (n, one, many) => (n === 1 ? one : many);
  const names = ms => {
    let n = ms.map(m => MUSCLES[m].name.toLowerCase());
    if (n.length > 4) n = n.slice(0, 3).concat(`${n.length - 3} more`);
    return n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
  };
  // "2 muscles run over it: triceps and lats."
  const count = (ms, one, many, rest, none = '') => (ms.length ? `${ms.length} ${plural(ms.length, one, many)} ${rest}: ${names(ms)}.` : none);
  const secHead = (h, take, extra = '') => `<header class="sec-head"><div><h2>${h}</h2><p class="take">${take}</p></div>${extra}</header>`;
  const series = m => Array.from({ length: WEEK_H + 1 }, (_, t) => A.at(m, t) / SESSION_CAP);
  const peakOf = s => { const v = Math.max(...s), t = s.indexOf(v); return { v, t, d: Math.min(6, Math.floor(t / 24)) }; };

  // ---- notes: what can be said about the day (the week has its own sections under it) ----
  const noteRow = (m, label, frac, over) => `<li><button data-muscle="${m}" data-note><span class="n-name">${MUSCLES[m].name}</span>` +
    (frac == null ? '' : `<span class="n-bar"><i class="${over ? 'ov' : ''}" style="width:${Math.min(100, frac * 100).toFixed(1)}%"></i></span>`) +
    `<span class="n-val fig">${label || ''}</span></button></li>`;
  const noteList = (h, hint, ms, f) => `<div class="n-list"><h3>${h}<span class="fig">${ms.length}</span></h3><p class="hint">${hint}</p>` +
    (ms.length ? `<ul>${ms.map(m => noteRow(m, ...f(m))).join('')}</ul>` : `<p class="n-none">None</p>`) + `</div>`;

  function renderNotes() {
    $('notes').hidden = isWeek();
    if (isWeek()) return void ($('notes').innerHTML = '');
    $('notes').innerHTML = P.days[state.tab] ? dayBlock(state.tab) : restBlock(state.tab);
    drawDayBody();
  }

  // What can be said about one training day: how hard it is, where it sits in the week, how ready the
  // body is for it, whether its muscles recover before they are trained again, and what is wasted.
  function dayFacts(d) {
    const fa = A.fat[d], ex = P.days[d].exercises, share = v => v / SESSION_CAP;
    // when a muscle is trained next, and how much of today is still in it then
    const next = m => {
      for (let n = 1; n <= 7; n++) { const to = (d + n) % 7; if (A.day[to][m].eff > 0) return { days: n, d: to, left: share(A.fat[to][m].carry) }; }
    };
    const rows = KEYS.filter(m => fa[m].today > 0).map(m => {
      const nx = next(m);
      return { m, today: fa[m].today, carry: share(fa[m].carry), after: share(fa[m].total), rehit: fa[m].rehit, next: nx, late: nx.left >= MODEL.rehitCarry,
               wasted: Math.min(fa[m].today, Math.max(0, fa[m].total - SESSION_CAP)) };
    }).sort((a, b) => b.after - a.after);
    const over = rows.filter(r => r.after > 1), rehit = rows.filter(r => r.rehit), late = rows.filter(r => r.late), peak = rows[0];
    const sizes = DAYS.map((_, i) => daySets(i)), on = sizes.filter(Boolean), mine = sizes[d];
    const place = on.length < 2 ? 'the only session of the week' : on.every(v => v === mine) ? `the same size as the other ${plural(on.length - 1, 'session', `${on.length - 1} sessions`)}`
      : mine === Math.max(...on) ? `the heaviest of the week’s ${on.length}` : mine === Math.min(...on) ? `the lightest of the week’s ${on.length}` : `in the middle of the week’s ${on.length}`;
    // How productive the session is. For every muscle it trains as a primary mover: the sets it gets
    // today against the sets it needs from this session to reach its weekly goal, which is the goal
    // divided by the number of sessions that train it (and never more than a full session). The
    // session's dose is the average of that over those muscles, larger ones counting more. Its effect
    // is the same average after each muscle's share has gone through the fading-returns curve, as
    // the first sets count the most. Fatigue carried in plays no part here: it belongs to readiness.
    const need = m => Math.min(SESSION_CAP, WEEK_MIN / Math.max(1, A.week[m].days.length));
    const dosed = list => list.map(r => ({ ...r, need: need(r.m), share: need(r.m) > 0 ? Math.min(1, r.today / need(r.m)) : 1 })).map(r => ({ ...r, effect: effectOf(r.share) }));
    const direct = rows.filter(r => A.day[d][r.m].direct > 0), main = dosed(direct.length ? direct : rows);
    const mean = key => main.reduce((a, r) => a + MUSCLES[r.m].size * r[key], 0) / main.reduce((a, r) => a + MUSCLES[r.m].size, 0);
    const dose = mean('share'), effect = mean('effect');
    const short = main.filter(r => r.share < 1 - 1e-9).sort((a, b) => MUSCLES[b.m].size * (1 - b.share) - MUSCLES[a.m].size * (1 - a.share));
    const most = rows.reduce((a, r) => (r.today > a.today ? r : a));   // the muscle that gets the most sets today
    // judged on the figures that are shown; "heavy" and "too much" are the limits of one session
    const kind = over.length || rehit.length ? 'over' : Math.round(100 * most.today / SESSION_CAP) >= Math.round(PROD_HI * 100) ? 'heavy'
      : Math.round(effect * 100) >= Math.round(PROD_MARK * 100) ? 'good' : 'light';
    const word = { over: 'Too much in one session', heavy: 'A heavy session', good: 'A productive session', light: 'A light session' }[kind];
    const ready = bodyWeek().ready.find(r => r.d === d), wasted = rows.reduce((a, r) => a + r.wasted, 0), secs = daySeconds(d);
    const lead = `${fmt(mine)} sets in ${ex.length} ${plural(ex.length, 'exercise', 'exercises')}, ${place}.`;
    const n = main.length, of = r => `${names([r.m])} (${fmt(r.today)} of ${fmt(r.need)})`;
    // (the sets a muscle needs today: its weekly goal shared out over the days that train it)
    let why = !short.length ? `Its ${n === 1 ? 'muscle gets' : 'muscles get'} all the sets they need today.`
      : `Its ${n === 1 ? 'muscle gets' : 'muscles get'} ${pct(dose)} of the sets they need today. Furthest short: ${short.slice(0, 2).map(of).join(' and ')}.`;
    if (kind === 'heavy') why += ` ${cap(names([most.m]))} ${MUSCLES[most.m].name.endsWith('s') ? 'get' : 'gets'} ${fmt(most.today)} sets, close to the most one session can use.`;
    if (over.length) why += ' ' + count(over.map(r => r.m), 'muscle ends', 'muscles end', 'above a full session’s load');
    if (rehit.length) why += ' ' + count(rehit.map(r => r.m), 'was', 'were', 'trained before it had recovered');
    return { d, ex, rows, over, rehit, late, peak, most, dose, effect, main, short, sizes, mine, place, kind, word, ready, wasted, secs, lead, why };
  }

  // ---- the day: how ready the body is for it, how hard it is, how long it takes and what it adds
  // to the body's fatigue, each against the range recommended for a good session ----
  // how hard, judged on the muscle loaded most: the name of each step, and what it means
  const STEPS = { light: 'Light', good: 'Productive', heavy: 'Heavy', over: 'Too much' };
  const readyText = f => (f.ready.worst && f.ready.left >= 0.05 ? `${MUSCLES[f.ready.worst].name} still ${MUSCLES[f.ready.worst].name.endsWith('s') ? 'carry' : 'carries'} ${pct(f.ready.left)} from earlier days.` : 'Every muscle it trains is recovered.');
  // One scale for all three readings: a line cut into zones, with a marker where this session sits.
  // The recommended zone is in the "good" colour, so it needs no words. zones: [from, to, tone];
  // ticks: [at, text]; all places are shares of the width.
  const pc = v => (100 * Math.max(0, Math.min(1, v))).toFixed(1) + '%';
  const scale = (v, zones, ticks = [], small = false) => `<span class="sc${small ? ' sm' : ''}" aria-hidden="true">${zones.map(([a, b, tone, more = '']) => `<i class="${tone}" style="left:${pc(a)};width:${pc(b - a)}${more}"></i>`).join('')}<b${zones.some(([a, b, tone]) => tone === 'good' && Math.round(v * 100) >= Math.round(a * 100) && Math.round(v * 100) <= Math.round(b * 100)) ? ' class="in"' : ''} style="left:${pc(v)}"></b></span>` +
    (ticks.length ? `<span class="sc-ticks" aria-hidden="true">${ticks.map(([x, t]) => `<span style="${x < 0.06 ? 'left:0' : x > 0.94 ? 'right:0' : `left:${pc(x)};transform:translateX(-50%)`}">${t}</span>`).join('')}</span>` : '');
  const RANGE = { ok: ['good', 'In range'], low: ['low', 'Below range'], high: ['low', 'Above range'], bad: ['over', 'Over the limit'] };

  function dayBlock(d) {
    const f = dayFacts(d);
    const part = (h, state, big, unit, drawing, text, says = RANGE[state][1]) => `<div class="dp"><h3>${h}<span class="status"><i class="dot ${RANGE[state][0]}"></i>${says}</span></h3>` +
      `<p class="t-big">${big}${unit ? `<span>${unit}</span>` : ''}</p><div class="dp-draw">${drawing}</div><p class="dp-text">${text}</p></div>`;

    // judged on the figures that are shown
    const rv = Math.round(f.ready.v * 100);
    const ready = part('Ready going in', rv >= Math.round(READY_GOOD * 100) ? 'ok' : 'low', rv, '%',
      scale(f.ready.v, [[0, READY_GOOD, ''], [READY_GOOD, 1, 'good']], [[0, '0'], [READY_GOOD, pct(READY_GOOD)]]),
      readyText(f));

    // The effect on a line whose colour rises to the mark from which the session is productive: there
    // is no edge, as the effect grows set by set. Above the line, one short bar per muscle the session
    // trains directly, at that muscle's own effect; the marker on the line is their average. The
    // bars rise from the line like the levels of an equaliser, in the colour the line has under them,
    // and start above the marker where it is; a tall stack hangs half of them under the line. A bar takes the "heavy" colour when its muscle gets
    // close to a full session today, and the "too much" colour when it ends over one or was trained too soon.
    const near = r => Math.round(100 * r.today / SESSION_CAP) >= Math.round(PROD_HI * 100), tooMuch = r => r.after > 1 || r.rehit;
    const tone = r => (tooMuch(r) ? 'hot' : near(r) ? 'warm' : '');
    const extra = f.rows.filter(r => tooMuch(r) && !f.main.some(x => x.m === r.m)).map(r => ({ ...r, share: 1, effect: 1, need: null }));   // overloaded through other exercises
    const said = r => `${MUSCLES[r.m].name}: ${sets(r.today)} today` + (r.need == null ? '' : `, ${fmt(r.need)} needed`) + (tooMuch(r) ? ', too much' : near(r) ? ', close to a full session' : '');
    // Where each muscle's bar goes. Bars stack upward from the line, start above the marker where
    // it is, and a stack that is full starts another beside it. A stack of more than `tall` bars
    // is split: its upper half hangs under the line instead, mirrored. gap = room a bar takes
    // along the line, step = px from one bar to the next, shift = px from one stack to the next,
    // rows / rowsOver = bars in a stack, y0 / yOver = px from the top of the scale up to the lower
    // edge of the first bar, on the line / over the marker; d0 / dOver = the same downward, to the
    // lower edge of the first bar under the line / under the marker.
    const BARS = { gap: 0.036, step: 5, shift: 11, rows: 9, rowsOver: 8, y0: -4, yOver: 5, tall: 4, d0: 17, dOver: 26 };
    const MARK_GAP = 0.065, list = [...f.main, ...extra].sort((x, y) => y.effect - x.effect || MUSCLES[y.m].size - MUSCLES[x.m].size);
    const bars = [];
    for (const r of list) {
      const side = r.effect > 0.5 ? -1 : 1, own = Math.abs(r.effect - f.effect) < MARK_GAP;
      let x = r.effect, y = 0, moved = 0, placed = false, over = false, row = 0;   // moved: how many stacks aside of its own place
      for (; moved < 12 && !placed; moved++) {
        x = r.effect + side * moved * BARS.gap;
        over = own || Math.abs(x - f.effect) < MARK_GAP;   // over the marker, or beside a stack that is
        for (row = 0; row < (over ? BARS.rowsOver : BARS.rows) && !placed; row++) {
          y = (over ? BARS.yOver : BARS.y0) + row * BARS.step;
          placed = !bars.some(p => Math.abs(p.x - x) < BARS.gap - 1e-9 && Math.abs(p.y - y) < BARS.step - 0.5);
        }
      }
      bars.push({ r, x, y, over, row: row - 1, left: `calc(${pc(r.effect)} + ${side * (moved - 1) * BARS.shift}px)` });
    }
    // Split the tall stacks. A stack is the bars that share a place along the line, or overlap
    // there; the bars above its middle keep their order and move under the line.
    const stacks = [];
    for (const p of [...bars].sort((a, b) => a.x - b.x)) {
      const last = stacks[stacks.length - 1];
      if (last && p.x - last[last.length - 1].x < BARS.gap - 1e-9) last.push(p); else stacks.push([p]);
    }
    for (const st of stacks) {
      const high = Math.max(...st.map(p => p.row)) + 1, keep = Math.ceil(high / 2);
      if (high > BARS.tall) for (const p of st) if (p.row >= keep) { p.down = (p.over ? BARS.dOver : BARS.d0) + (p.row - keep) * BARS.step; p.y = -p.down; }
    }
    // The words under the line move down where bars hang over them. Places are shares of the width:
    // the first word sits at the left end, the second at the right end.
    const reach = Math.max(0, ...bars.filter(p => p.down && (p.x < 0.14 || p.x > 0.8)).map(p => p.down));
    const lower = reach > 24 ? reach - 12 : 0;   // px between the scale and the words; 0 = as everywhere else
    // --c: how far the line's colour has risen at the bar's place
    const swarm = `<span class="swarm">${bars.map(p => `<button${tone(p.r) ? ` class="${tone(p.r)}"` : ''} data-muscle="${p.r.m}" data-note style="left:${p.left};bottom:${p.y}px;--c:${Math.round(100 * Math.min(1, p.r.effect / PROD_MARK))}%" ` +
      `aria-label="${attr(said(p.r))}"></button>`).join('')}</span>`;   // pointing at a bar shows the muscle's tag, as on the figures
    const has = t => list.some(r => tone(r) === t);
    const hard = part('How intense it is', { light: 'low', good: 'ok', heavy: 'high', over: 'bad' }[f.kind], STEPS[f.kind], '',
      swarm + scale(f.effect, [[0, 1, 'rise', `;--at:${pc(PROD_MARK)}`]], [[0, STEPS.light], [1, STEPS.good]]).replace('class="sc-ticks"', m => (lower ? `${m} style="margin-top:${lower}px"` : m)) +
      `<p class="key mkey"><span><i class="k-p"></i>One muscle</span><span><i class="k-s"></i>The session</span>` +
      `${has('warm') ? `<span><i class="k-w"></i>${STEPS.heavy}</span>` : ''}${has('hot') ? `<span><i class="k-h"></i>${STEPS.over}</span>` : ''}</p>`,
      f.why);

    // on a line of time that runs past the recommended length
    const total = minutes(f.secs), work = Math.min(total, minutes(f.ex.reduce((a, e) => a + e.sets * SET_S, 0))), spans = spansOf(f.ex), long = f.ex[spans.indexOf(Math.max(...spans))];
    const pairs = blocksOf(f.ex).filter(b => b.length > 1), saved = minutes(savedSeconds(f.ex));
    const paired = !pairs.length || !saved ? '' : pairs.length === 1 ? ` The superset saves about ${saved} min.` : ` The ${pairs.length} supersets save about ${saved} min.`;
    const axis = Math.ceil(Math.max(MIN_HI * 4 / 3, total * 1.05) / 30) * 30;
    const time = part('Session duration', total < MIN_LO ? 'low' : total > MIN_HI ? 'high' : 'ok', total < 60 ? total : `${Math.floor(total / 60)} h ${total % 60}`, 'min',
      scale(total / axis, [[0, MIN_LO / axis, ''], [MIN_LO / axis, MIN_HI / axis, 'good'], [MIN_HI / axis, 1, '']], [[0, '0'], [MIN_LO / axis, fmt(MIN_LO)], [MIN_HI / axis, fmt(MIN_HI)], [1, `${axis} min`]]),
      `${work} min of sets and ${total - work} min of rest.` + (f.ex.length > 1 ? ` ${EXERCISES[long.id].name} takes the longest, ${minutes(Math.max(...spans))} min.` : '') + paired);

    // The body as a whole: what the session adds to its fatigue, and whether it is ready again before
    // the next one. The level after the session is in the drawing, which is this session's piece of
    // the week's curve (see drawDayBody). (The figure is the step between the two levels as they are shown.)
    const bo = bodyWeek().after.find(a => a.d === d), hrs = n => `${n} ${plural(n, 'hour', 'hours')}`, lvl = pct(READY_LEVEL);
    const body = part('Body fatigue', bo.ready == null ? 'low' : 'ok', `+${Math.round(bo.v * 100) - Math.round(bo.from * 100)}`, '% from the session', '<div id="day-body"></div>',
      `From ${pct(bo.from)} to ${pct(bo.v)}. ` + (bo.ready == null ? `Still at ${pct(bo.into)} when the next session starts, ${hrs(bo.next)} later. Ready is under ${lvl}.`
        : bo.ready === 0 ? `Low enough to train again at once.`
        : `Ready again after about ${hrs(bo.ready)}, ${DAY_NAMES[when(bo.at).d]} at ${when(bo.at).text}. The next session is in ${hrs(bo.next)}.`),
      bo.ready == null ? 'Not ready in time' : 'Ready in time');

    return secHead('The session', f.lead) + `<div class="day-parts">${ready}${hard}${time}${body}</div>`;
  }

  // a rest day: what is still recovering, and whether it will be ready
  function restBlock(d) {
    const fa = A.fat[d], v = m => fa[m].total / SESSION_CAP, ms = KEYS.filter(m => v(m) >= FRESH).sort((a, b) => v(b) - v(a));
    const to = [1, 2, 3, 4, 5, 6].map(n => (d + n) % 7).find(n => P.days[n]), ready = to === undefined ? null : bodyWeek().ready.find(r => r.d === to);
    const take = (ms.length ? `${ms.length} ${plural(ms.length, 'muscle is', 'muscles are')} still recovering; ${names([ms[0]])} ${MUSCLES[ms[0]].name.endsWith('s') ? 'have' : 'has'} the most left, at ${pct(v(ms[0]))}.` : 'Nothing is left to recover from.') +
      (ready ? ` By ${DAY_NAMES[to]} the muscles ${esc(dayName(to))} trains will be ${pct(ready.v)} recovered.` : '');
    const scale = Math.max(1, ...ms.map(v));
    return secHead('A rest day', take) + (ms.length ? `<div class="n-grid">${noteList('Still recovering', 'fatigue left from earlier days', ms, m => [pct(v(m)), v(m) / scale, v(m) > 1])}</div>` : '');
  }

  // ---- weekly volume: ranked bars against the target zone ----
  // A muscle can be starred as a target for growth. The stars are kept in this browser and hold in
  // every program; the starred muscles head the chart, in rank order, with the rest ranked under them.
  let stars = new Set();
  try { stars = new Set([].concat(SERVER ? USER.stars || [] : JSON.parse(localStorage.getItem('wo-stars') || '[]')).filter(m => MUSCLES[m])); } catch {}
  // a star with rounded points: filled for a muscle that is a target for growth
  const STAR = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M11.17 4.88Q12.00 3.20 12.83 4.88L14.32 7.90Q14.76 8.80 15.75 8.94L19.09 9.43Q20.94 9.70 19.60 11.00L17.19 13.36Q16.47 14.05 16.64 15.04L17.21 18.36Q17.53 20.20 15.87 19.33L12.88 17.76Q12.00 17.30 11.12 17.76L8.13 19.33Q6.47 20.20 6.79 18.36L7.36 15.04Q7.53 14.05 6.81 13.36L4.40 11.00Q3.06 9.70 4.91 9.43L8.25 8.94Q9.24 8.80 9.68 7.90Z"/></svg>';
  const starTip = m => (stars.has(m) ? `<b>${MUSCLES[m].name}</b><span>A target for growth. Click to take the star away.</span>` : `<b>${MUSCLES[m].name}</b><span>Star it as a target for growth.</span>`);
  function toggleStar(m) {
    if (!stars.delete(m)) stars.add(m);
    if (SERVER) saveUser(); else keep('wo-stars', [...stars]);
    hideTip(); renderVolume();
    $('volume').querySelector(`[data-star="${m}"]`)?.focus();
  }

  // The week's work: how many sets a week the muscles the person trains the most get.
  // Counted are the MODEL.workMuscles muscles with the most sets in the week. Their weekly sets are
  // averaged, every muscle counting the same, and the average is read on the steps that hold for one
  // muscle.
  // Five steps, the same for the week and for one muscle: under a share of the goal the work only
  // keeps what is there, up to the goal it is light, from the goal it is recommended, from a point on
  // the way to the upper limit it is high, and past the limit it is too much.
  const LOAD_STEPS = [
    { kind: 'keep', says: 'Maintenance', dot: 'low', tone: '', why: 'Keeps the muscle you have. Too little to build much.' },
    { kind: 'light', says: 'Light', dot: 'low', tone: 'pale', why: 'Muscles grow, but slower than they could.' },
    { kind: 'ok', says: 'Recommended', dot: 'good', tone: 'good', why: 'The best return: each added set still adds clear growth.' },
    { kind: 'high', says: 'High', dot: 'good', tone: 'warm', why: 'A little more growth for a lot more work. Recovery has to keep up.' },
    { kind: 'over', says: 'Too much', dot: 'over', tone: 'hot', why: 'More than the body can use. Recovery falls behind.' },
  ];
  // the marks between the steps, in weekly sets for one muscle
  const STEP_MARKS = [WEEK_MIN * (PROFILE.weekKeep ?? MODEL.weekKeep), WEEK_MIN, WEEK_MIN + (WEEK_MAX - WEEK_MIN) * MODEL.weekHigh, WEEK_MAX];
  // the step a number of weekly sets is on, judged on the figure as it is shown; the upper limit itself still counts as high
  const stepAt = v => { const r = n => Math.round(n * 10); return r(v) > r(STEP_MARKS[3]) ? 4 : Math.min(3, STEP_MARKS.filter(m => r(v) >= r(m)).length); };
  const stepOf = eff => (eff ? LOAD_STEPS[stepAt(eff)] : { kind: 'none', says: 'Not trained', dot: 'none' });
  // The fatigue a muscle carries into a session that trains it: what earlier days left in it, as a
  // share of a full session. carryOf gives the average over the days the muscle is trained, every
  // day counting the same; null for a muscle that is never trained.
  // Its colour is a spectrum, not steps: green at none, yellow, orange and red at the three shares
  // of MODEL.carryTones, running smoothly from one to the next, and red from the last one on.
  const carryOn = (m, d) => A.fat[d][m].carry / SESSION_CAP;
  const carryOf = m => { const ds = A.week[m].days; return ds.length ? ds.reduce((a, d) => a + carryOn(m, d), 0) / ds.length : null; };
  const CARRY_AT = [0, ...MODEL.carryTones], CARRY_RGB = ['--good', '--yellow', '--orange', '--hot'].map(c => rgb(css(c)));
  function carryColour(v) {
    let k = CARRY_AT.length - 2;   // the stretch of the spectrum the figure is on
    for (let i = 0; i < CARRY_AT.length - 1; i++) if (v < CARRY_AT[i + 1]) { k = i; break; }
    const t = Math.max(0, Math.min(1, (v - CARRY_AT[k]) / (CARRY_AT[k + 1] - CARRY_AT[k])));
    return `rgb(${CARRY_RGB[k].map((c, n) => Math.round(c + (CARRY_RGB[k + 1][n] - c) * t)).join(' ')})`;
  }
  // the same spectrum as a strip, for the key: from none to the share where it is fully red
  const carryStrip = () => `linear-gradient(90deg, ${CARRY_AT.map((a, i) => `rgb(${CARRY_RGB[i].join(' ')}) ${pc(a / CARRY_AT[CARRY_AT.length - 1])}`).join(', ')})`;
  function weekLoad() {
    const counted = [...KEYS].sort((a, b) => A.week[b].eff - A.week[a].eff).slice(0, MODEL.workMuscles);
    const avg = counted.reduce((a, m) => a + A.week[m].eff, 0) / counted.length;
    return { counted, avg, at: avg ? stepAt(avg) : -1, step: avg ? LOAD_STEPS[stepAt(avg)] : null };
  }
  // One reading above the chart of weekly sets. The bar carries words only; its parts and the week's
  // mark can be pointed at (or tapped) for a tag.
  function loadBlock() {
    const L = weekLoad(), top = WEEK_MAX * WEEK_SCALE, x = v => v / top, edges = [0, ...STEP_MARKS.map(x), 1];
    return `<div class="wload"><h3>Weekly work<span class="status"><i class="dot ${L.step ? L.step.dot : 'none'}"></i>${L.step ? L.step.says : 'Nothing trained'}</span></h3>` +
      `<span class="sc wl-sc">${LOAD_STEPS.map((s, i) => `<i class="${s.tone}" data-load="${i}" style="left:${pc(edges[i])};width:${pc(edges[i + 1] - edges[i])}"></i>`).join('')}` +
      (L.avg ? `<b data-load="now" style="left:${pc(x(L.avg))}"></b>` : '') + `</span>` +
      // (a part too narrow for its word says it only when the week is on it)
      `<span class="sc-ticks wl-words" aria-hidden="true">${LOAD_STEPS.map((s, i) => (i !== L.at && edges[i + 1] - edges[i] < 0.18 ? '' : `<span${i === L.at ? ' class="cur"' : ''} style="left:${pc(edges[i])}">${s.says}</span>`)).join('')}</span></div>`;
  }
  // A tag of the bar. A step: what a week on it does. The week's mark: what is counted, the step the
  // week is on, and how far the next one is.
  function loadTip(key) {
    const L = weekLoad(), n = L.counted.length;
    if (!L.avg) return `<b>Weekly work</b><span>Nothing is trained in this program.</span>`;
    if (key !== 'now') return `<b>${LOAD_STEPS[key].says}</b><span>${LOAD_STEPS[key].why}</span>`;
    const next = L.at === 4 ? `over the ${fmt(STEP_MARKS[3])} sets that are the most the body can use` : `${L.at === 3 ? 'Too much' : LOAD_STEPS[L.at + 1].says} starts at ${fmt(STEP_MARKS[L.at])} sets`;
    return `<b>This week: ${fmt(L.avg)} sets a muscle</b>` +
      `<span>The average of your ${n} most trained muscles.</span><span>${L.step.says}: ${next}.</span>`;
  }

  let volOpen = false;   // the chart of weekly sets also has the rows of the muscles' parts, or is folded to the muscles alone
  try { volOpen = localStorage.getItem('wo-vol-parts') === 'open'; } catch {}
  function renderVolume() {
    // the starred muscles lead, as a group of their own; then the most sets
    const order = [...KEYS].sort((a, b) => stars.has(b) - stars.has(a) || A.week[b].eff - A.week[a].eff || MUSCLES[b].size - MUSCLES[a].size);
    // Every muscle is always listed. A button under the chart opens the rows of the parts, under
    // the muscles that have parts, and folds them away again; which it is, is kept in this browser.
    const lastStar = stars.size < KEYS.length ? order.filter(m => stars.has(m)).pop() : null;
    // the axis runs past the target and past the largest value, in steps that leave about five ticks
    const top = Math.max(WEEK_MAX * WEEK_SCALE, ...KEYS.map(m => A.week[m].eff)), step = [1, 2, 5, 10, 20, 50].find(s => top / s <= 6) || 100;
    const max = Math.ceil(top / step) * step, x = v => (v / max * 100).toFixed(2) + '%';
    const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step);
    const by = s => order.filter(m => weekStatus(A.week[m].eff)[0] === s), over = by('over'), none = by('none'), low = by('low');
    let take = `${by('ok').length} of ${KEYS.length} muscles have reached the goal of ${WEEK_MIN} to ${WEEK_MAX} sets.`;
    if (over.length) take += ' ' + count(over, 'runs', 'run', 'over it');
    if (low.length) take += ' ' + count(low, 'falls', 'fall', 'short');
    if (none.length) take += ' ' + count(none, 'gets', 'get', 'nothing');

    // a bar of direct sets, then indirect ones, with what lies past the upper limit in the "over" colour
    const barOf = (direct, eff) => {
      let bar = '';
      const add = (a, b, kind) => {
        if (b <= a) return;
        if (a < WEEK_MAX && b > WEEK_MAX) bar += `<i class="${kind}" style="width:${x(WEEK_MAX - a)}"></i><i class="ov" style="width:${x(b - WEEK_MAX)}"></i>`;
        else bar += `<i class="${a >= WEEK_MAX ? 'ov' : kind}" style="width:${x(b - a)}"></i>`;
      };
      add(0, direct, 'd'); add(direct, eff, 'i');
      return bar;
    };
    const rows = order.map(m => {
      const v = A.week[m], on = stars.has(m), left = carryOf(m), parts = volOpen ? Object.entries(partsOf(m) || {}) : [];
      // Under a muscle that has parts: one row for each, set in from the muscle's, with the part's
      // sets as one solid bar (direct and indirect are told apart in the muscle's own row). A part
      // has no fatigue of its own, so that column stays empty.
      const kids = parts.map(([p, name], n) => {
        return `<div class="v-row v-part${m === state.muscle && p === state.part ? ' sel' : ''}${m === lastStar && n === parts.length - 1 ? ' v-last' : ''}" data-muscle="${m}" data-vpart="${p}">` +
          `<span class="v-who"><button class="v-name">${name}</button></span><div class="v-bar">${barOf(partWeek(m, p), partWeek(m, p))}</div>` +
          `<span class="v-val fig">${fmt(partWeek(m, p))}</span><span class="v-carry"></span></div>`;
      }).join('');
      return `<div class="v-row${m === state.muscle ? ' sel' : ''}${on ? ' starred' : ''}${m === lastStar && !parts.length ? ' v-last' : ''}" data-muscle="${m}"><span class="v-who">` +
        `<button class="v-star" data-star="${m}" aria-pressed="${on}" aria-label="${MUSCLES[m].name}: target for growth">${STAR}</button>` +
        `<button class="v-name">${MUSCLES[m].name}</button></span>` +
        `<div class="v-bar">${barOf(v.direct, v.eff)}</div><span class="v-val fig">${fmt(v.eff)}</span>` +
        `<span class="v-carry fig">${left == null ? '–' : `<i class="dot" style="background:${carryColour(left)}"></i>${pct(left)}`}</span></div>` + kids;
    }).join('');

    $('volume').innerHTML = secHead('Weekly volume', take) + loadBlock() +
      `<h3 class="v-head">Sets per muscle</h3><p class="key"><span><i class="k-h"></i>Direct sets</span><span><i class="k-b"></i>Indirect sets</span>` +
      `<span><i class="k-o"></i>Beyond ${WEEK_MAX} sets</span><span><i class="k-z"></i>Recommended ${fmt(STEP_MARKS[1])}–${fmt(STEP_MARKS[2])}</span><span><i class="k-z k-z2"></i>High ${fmt(STEP_MARKS[2])}–${fmt(STEP_MARKS[3])}</span>` +
      `<span class="k-star">${STAR}Target for growth</span>` +
      `<span class="k-carry"><i style="background:${carryStrip()}"></i>Avg fatigue going into its sessions, from 0% to ${pct(CARRY_AT[CARRY_AT.length - 1])} and more</span></p>` +
      `<div class="vchart"><div class="v-row v-axis"><span></span><div class="v-ticks">${ticks.map(t => `<span style="left:${x(t)}">${t}</span>`).join('')}</div>` +
      `<span class="v-unit">sets</span><span class="v-unit" title="The fatigue the muscle carries into the sessions that train it, on average">avg fatigue</span></div>` +
      `<div class="v-rows"><div class="v-grid"><b style="left:${x(STEP_MARKS[1])};width:${x(STEP_MARKS[2] - STEP_MARKS[1])}"></b><b class="hi" style="left:${x(STEP_MARKS[2])};width:${x(STEP_MARKS[3] - STEP_MARKS[2])}"></b>` +
      `<u style="left:${x(STEP_MARKS[0])}"></u>${ticks.map(t => `<i style="left:${x(t)}"></i>`).join('')}</div>${rows}</div></div>` +
      (KEYS.some(partsOf) ? `<p class="v-more"><button class="btn" data-vol aria-expanded="${volOpen}">${volOpen ? 'Hide muscle parts' : 'Show muscle parts'}` +
        `<svg class="chev" width="10" height="6" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4"/></svg></button></p>` : '');
  }

  function volTip(m) {
    const w = A.week[m], at = w.eff ? stepAt(w.eff) : -1, more = at >= 0 && at < 4 ? STEP_MARKS[at] - w.eff : 0;
    return `<b>${MUSCLES[m].name}</b><span>${sets(w.eff)} per week: ${stepOf(w.eff).says.toLowerCase()}</span>` +
      (more > 0 ? `<span>${fmt(Math.ceil(more * 10) / 10)} more ${at === 3 ? 'would be too much' : `reach ${LOAD_STEPS[at + 1].says.toLowerCase()}`}</span>` : '') +
      `<span>${fmt(w.direct)} direct + ${fmt(w.indirect)} indirect</span>` +
      (w.days.length ? `<span>Fatigue going in: ${w.days.map(d => `${DAYS[d]} ${pct(carryOn(m, d))}`).join(', ')}</span>` : '<span>Never trained</span>');
  }

  // A curve is followed by a line and a dot (`place` puts them and returns the tag for that spot). With a
  // pointer they are there while it is over the curve. A finger puts them where it touches and slides
  // them sideways; they stay when it is lifted, until the page is touched somewhere else or moved.
  let letGo = null;   // takes away the marks a finger left on a curve
  function trace(svg, place) {
    const xh = svg.querySelector('.c-xh'), dot = svg.querySelector('.c-dot');
    const hide = () => { xh.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); hideTip(); if (letGo === hide) letGo = null; };
    const at = e => {
      if (e.pointerType === 'touch') { if (letGo && letGo !== hide) letGo(); letGo = hide; }
      const html = place(e.clientX - svg.getBoundingClientRect().left);
      xh.setAttribute('visibility', 'visible'); dot.setAttribute('visibility', 'visible');
      showTip(html, e);
    };
    svg.addEventListener('pointerdown', at);
    svg.addEventListener('pointermove', at);
    svg.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') hide(); });
  }
  addEventListener('pointerdown', e => { if (letGo && !e.target.closest?.('.chart')) letGo(); }, true);
  addEventListener('scroll', () => letGo?.(), { passive: true });

  // a vertical line and a dot that follow the pointer along a week-long curve
  // mark(x), where it is given, says what is marked on the curve at that place, if anything: the
  // line and the dot go to its hour { t } and the tag is its own { html }
  function follow(svg, ml, PW, X, Y, s, text, mark) {
    const xh = svg.querySelector('.c-xh'), dot = svg.querySelector('.c-dot');
    trace(svg, x => {
      const on = mark?.(x), t = on ? on.t : Math.round(Math.max(0, Math.min(WEEK_H, ((x - ml) / PW) * WEEK_H)));
      xh.setAttribute('x1', X(t)); xh.setAttribute('x2', X(t)); dot.setAttribute('cx', X(t)); dot.setAttribute('cy', Y(s[t]));
      return on ? on.html : `<b>${DAY_NAMES[Math.min(6, Math.floor(t / 24))]}, ${two(t % 24)}:00</b>${text(t)}`;
    });
  }
  const NEAR = 16;   // px to either side of a session's mark that still point at it
  // Now, in hours of the week from Monday 0:00, by this computer's clock. On a chart of fatigue it
  // is a broken upright line with the word at its top, on the side that has room; `word` is false
  // where the word would run into another one.
  const nowHour = () => { const t = new Date(); return ((t.getDay() + 6) % 7) * 24 + t.getHours() + t.getMinutes() / 60; };
  const nowMark = (x, y1, y2, right, word = true) => `<line class="c-now" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${y1}" y2="${y2}"/>` +
    (word ? `<text class="c-note on" x="${(x + (x > right - 34 ? -5 : 5)).toFixed(1)}" y="${y1 + 9}" text-anchor="${x > right - 34 ? 'end' : 'start'}">now</text>` : '');
  const tile = (big, unit, sub) => `<div class="tile"><p class="t-big">${big}<span>${unit}</span></p><p class="t-sub">${sub}</p></div>`;

  // ---- whole-body recovery ----
  // Body fatigue is every muscle's fatigue averaged, larger muscles counting more. A session's
  // readiness is how recovered the muscles it trains are, weighted by the work each gets that day.
  const SIZES = KEYS.reduce((a, m) => a + MUSCLES[m].size, 0);
  // Where body fatigue would peak if every muscle got `sets` a week, split evenly over the days this
  // program trains on (and never more than a full session in one day). With the weekly goal this
  // gives the height a fully covered week reaches; with the weekly upper limit, the height at which
  // more work stops being useful. Both follow from the weekly goal, the training days and the
  // recovery times, so neither is a setting of its own.
  function bodyPeak(sets) {
    const days = DAYS.map((_, d) => d).filter(d => P.days[d]);
    if (!days.length) return 0;
    const per = Math.min(SESSION_CAP, sets / days.length);
    return Math.max(...days.map(d0 => KEYS.reduce((sum, m) => {
      const hl = MUSCLES[m].recovery * Math.log(2) / Math.log(1 / RECOVERED_AT), wrap = 1 / (1 - 2 ** (-WEEK_H / hl));
      return sum + MUSCLES[m].size * days.reduce((v, d) => v + per * 2 ** (-(((d0 - d) * 24 + WEEK_H) % WEEK_H) / hl) * wrap, 0);
    }, 0) / SIZES / SESSION_CAP));
  }
  // The body counts as ready for a session when its fatigue is back under this: the same mark as
  // for the muscles a session trains, which should be recovered by MODEL.readyGood going in.
  const READY_LEVEL = 1 - READY_GOOD;
  const when = t => { const h = ((t % WEEK_H) + WEEK_H) % WEEK_H, hour = h % 24; return { d: Math.floor(h / 24), text: `${Math.floor(hour)}:${two(Math.round(hour % 1 * 60))}` }; };

  // body fatigue going into a day's session: what earlier days left, without the session itself
  const bodyInto = d => KEYS.reduce((a, m) => a + MUSCLES[m].size * A.fat[d][m].carry, 0) / SIZES / SESSION_CAP;

  function bodyWeek() {
    const b = Array.from({ length: WEEK_H + 1 }, (_, t) => A.body(t)), on = DAYS.map((_, d) => !!P.days[d]);
    const ready = [];
    DAYS.forEach((_, d) => {
      if (!on[d]) return;
      const f = A.fat[d], ms = KEYS.filter(m => f[m].today > 0), sum = ms.reduce((a, m) => a + f[m].today, 0) || 1;
      const carried = ms.reduce((a, m) => a + f[m].today * Math.min(1, f[m].carry / SESSION_CAP), 0) / sum;
      const worst = ms.filter(m => f[m].today >= 1).sort((x, y) => f[y].carry - f[x].carry)[0];
      ready.push({ d, v: 1 - carried, worst, left: worst ? f[worst].carry / SESSION_CAP : 0, rehit: ms.some(m => f[m].rehit) });
    });
    // the longest run of training days, with the week repeating
    const rest = on.filter(x => !x).length;
    let run = { n: rest ? 0 : 7, from: 0 };
    if (rest) for (let i = 0, n = 0; i < 14; i++) { n = on[i % 7] ? n + 1 : 0; if (n > run.n) run = { n, from: (i - n + 1) % 7 }; }
    // the shortest gap between two sessions that load the same muscle
    let gap = null;
    KEYS.forEach(m => {
      const ds = DAYS.map((_, d) => d).filter(d => A.day[d][m].eff >= REHIT_LOAD);
      if (ds.length < 2) return;
      ds.forEach((d, i) => {
        const to = ds[(i + 1) % ds.length], days = (to - d + 7) % 7 || 7;
        if (!gap || days < gap.days || (days === gap.days && MUSCLES[m].recovery > MUSCLES[gap.m].recovery)) gap = { m, days, from: d, to };
      });
    });
    // After each session: body fatigue right after it, the hours until it is back under the ready
    // level, and the hours to the next session. "ready" is null when the next session comes first.
    const after = [];
    DAYS.forEach((_, d) => {
      if (!on[d]) return;
      const t0 = d * 24 + WORKOUT_HOUR;
      let next = WEEK_H, to = d;
      for (let n = 1; n <= 7; n++) if (on[(d + n) % 7]) { next = n * 24; to = (d + n) % 7; break; }
      let back = null;
      for (let h = 0; h < next; h++) if (A.body((t0 + h) % WEEK_H) <= READY_LEVEL) { back = h; break; }
      // from = body fatigue going into this session, into = going into the next one
      after.push({ d, v: A.body(t0), from: bodyInto(d), ready: back, next, to, into: bodyInto(to), at: back == null ? null : t0 + back });
    });
    return { b, on, ready, rest, run, gap, after, goal: bodyPeak(WEEK_MIN), limit: bodyPeak(WEEK_MAX) };
  }

  function renderRecovery() {
    const { b, on, ready, rest, run, gap, after, goal, limit } = bodyWeek(), pk = peakOf(b);
    // when the body is ready again after a session, said beside the chart's heading
    const waits = after.filter(a => a.ready != null).map(a => a.ready), late = after.some(a => a.ready == null);
    const again = late ? `Not ready before ${after.filter(a => a.ready == null).length === after.length ? 'any' : 'every'} session`
      : !waits.length ? '' : Math.min(...waits) === Math.max(...waits) ? `Ready again ${Math.max(...waits)} h after a session` : `Ready again ${Math.min(...waits)}–${Math.max(...waits)} h after a session`;
    let take = 'Nothing is trained in this program.';
    if (ready.length) {
      const low = b.slice(0, WEEK_H).reduce((a, v, t) => (v < b[a] ? t : a), 0), ld = Math.floor(low / 24), worst = ready.reduce((a, r) => (r.v < a.v ? r : a));
      take = `Body fatigue peaks at ${pct(pk.v)} after ${DAY_NAMES[pk.d]}’s session and is lowest, at ${pct(b[low])}, on ${DAY_NAMES[ld]}${on[ld] && low % 24 < WORKOUT_HOUR ? ' before the session' : ''}. ` +
        `The least ready session is ${esc(dayName(worst.d))} on ${DAY_NAMES[worst.d]}, at ${pct(worst.v)}` +
        (worst.worst && worst.left >= 0.1 ? `, with ${pct(worst.left)} still left in the ${MUSCLES[worst.worst].name.toLowerCase()}.` : '.');
      // its highest point against the height a fully covered week reaches, and the upper limit
      const top = Math.round(pk.v * 100), all = `every muscle got ${fmt(WEEK_MIN)} sets a week on these days`;
      take += top > Math.round(limit * 100) ? ` Its peak is over the upper limit of ${pct(limit)}: more than the body can use.`
        : top < Math.round(goal * 100) ? ` Its peak is under the ${pct(goal)} it would reach if ${all}, so there is room to train more; the upper limit is ${pct(limit)}.`
        : ` Its peak is past the ${pct(goal)} it would reach if ${all}, and under the upper limit of ${pct(limit)}.`;
    }
    const span = (a, n) => (n === 1 ? DAY_NAMES[a] : `${DAY_NAMES[a]} to ${DAY_NAMES[(a + n - 1) % 7]}`);
    const tiles = tile(rest, plural(rest, 'rest day', 'rest days'), on.map((x, d) => (x ? '' : DAY_NAMES[d])).filter(Boolean).join(', ') || 'training every day') +
      tile(run.n, `${plural(run.n, 'day', 'days')} in a row`, !run.n ? 'no sessions' : run.n === 7 ? 'training with no break in the week' : run.n === 1 ? 'never two training days running' : `training ${span(run.from, run.n)}`) +
      (gap ? tile(gap.days * 24, 'hours', `shortest gap for one muscle: ${MUSCLES[gap.m].name.toLowerCase()}, ${DAYS[gap.from]} to ${DAYS[gap.to]}. It needs about ${MUSCLES[gap.m].recovery} hours.`)
           : tile('–', 'no short gaps', 'no muscle is loaded twice in the week'));
    $('recovery').innerHTML = secHead('Whole-body recovery', take) +
      `<h3>Body fatigue through the week` + (after.length ? `<span class="status"><i class="dot ${late ? 'low' : 'good'}"></i>${again}</span>` : '') + `</h3>` +
      `<p class="key"><span><i class="k-l1"></i>Recovering after a session</span><span><i class="k-l2"></i>Ready for a session, under ${pct(READY_LEVEL)}</span>` +
      (late ? `<span><i class="k-l3"></i>Next session comes before it is ready</span>` : '') + `</p>` +
      `<div id="body-chart"></div>` +
      `<div class="tiles three">${tiles}</div>`;
    drawBody();
  }

  function drawBody() {
    const el = $('body-chart');
    if (!el) return;
    const b = Array.from({ length: WEEK_H + 1 }, (_, t) => A.body(t)), pk = peakOf(b);
    // The axis runs to 100%, and the chart ends there: nothing is drawn above its top line but the
    // figures over a peak that comes close to it. Only when the curve or the upper limit goes beyond
    // 100% does the axis run further: past the peak and past the limit, to the next step.
    const limit = bodyPeak(WEEK_MAX), reach = Math.max(pk.v, limit) > 1 ? Math.max(pk.v * 1.2, limit * 1.08) : 1;
    const step = 0.25, max = Math.ceil(reach / step - 1e-9) * step;
    // room above the top line: only as much as the figures over the highest peak need
    const PH = 336, top = Math.max(12, Math.round(40 - (1 - pk.v / max) * PH)), H = top + PH + 30, base = H - 30;
    const W = Math.max(300, el.clientWidth), ml = 52, mr = 10, PW = W - ml - mr;
    const X = t => ml + (t / WEEK_H) * PW, Y = v => top + (1 - v / max) * (base - top);
    // The axis is the scale of the readings, upright: the "good" colour where the body counts as
    // ready for a session, grey up to the upper limit, and the "too much" colour past it. Faint lines
    // carry both levels across the chart.
    const ax = ml - 12, zone = (cls, from, to) => (from - to > 3 ? `<rect class="${cls}" x="${ax}" y="${(to + 1.5).toFixed(1)}" width="6" height="${(from - to - 3).toFixed(1)}" rx="3"/>` : '');
    const goal = zone('c-good', base + 1.5, Y(READY_LEVEL)) + (limit > 0 ? zone('c-zone', Y(READY_LEVEL), Y(limit)) + zone('c-hot', Y(limit), top - 1.5) : zone('c-zone', Y(READY_LEVEL), top - 1.5)) +   // no sessions: no upper limit
      `<line class="c-goal" x1="${ml}" x2="${W - mr}" y1="${Y(READY_LEVEL)}" y2="${Y(READY_LEVEL)}"/>` +
      (limit > 0 ? `<line class="c-limit" x1="${ml}" x2="${W - mr}" y1="${Y(limit)}" y2="${Y(limit)}"/><text class="c-note" x="${W - mr}" y="${Y(limit) - 7}" text-anchor="end">upper limit ${pct(limit)}</text>` : '');
    const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step), n = v => v.toFixed(1);
    // The curve is drawn one piece per session, from that session to the next, as the day's reading
    // draws it: red at the peak, fading as the fatigue does, and green from where the body is ready
    // for a session again (amber at the end when the next session comes first). A piece that runs
    // past Sunday comes back in on Monday: every piece is drawn a second time, one week to the left.
    const after = bodyWeek().after;
    let defs = '', pieces = '', marks = '', rests = '';
    after.forEach((a, i) => {
      const t0 = a.d * 24 + WORKOUT_HOUR, at = h => (h === 0 ? a.v : h === a.next ? a.into : b[(t0 + h) % WEEK_H]);   // h: hours after the session
      const late = a.ready == null, calm = a.ready === 0;
      const stops = (calm ? [[0, GOOD]] : late ? [[0, LOAD], [1, WARM]] : [[0, LOAD], [0.999, RAMP[2]], [1, GOOD]]).map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
      defs += `<linearGradient id="bc-g${i}" gradientUnits="userSpaceOnUse" x1="${n(X(t0))}" x2="${n(X(t0 + (late ? a.next : Math.max(1, a.ready))))}" y1="0" y2="0">${stops}</linearGradient>`;
      const fall = Array.from({ length: a.next + 1 }, (_, h) => `L${n(X(t0 + h))} ${n(Y(at(h)))}`).join('');
      pieces += `<path d="M${n(X(t0))} ${base}${fall}L${n(X(t0 + a.next))} ${base}Z" fill="url(#bc-g${i})" opacity=".13"/>` +
        `<path class="c-line" d="M${n(X(t0))} ${n(Y(a.from))}${fall}" stroke="url(#bc-g${i})" style="stroke-width:2.5"/>`;
      const cx = X(t0), cy = Y(a.v);
      marks += `<circle cx="${cx}" cy="${cy}" r="4.5" fill="${calm ? GOOD : LOAD}" stroke="${SURFACE}" stroke-width="2"/>` +
        `<text class="c-val" x="${cx}" y="${cy - 25}" text-anchor="middle">${pct(a.v)}</text><text class="c-note" x="${cx}" y="${cy - 12}" text-anchor="middle">+${fmt(daySets(a.d))} sets</text>`;
    });
    if (!after.length) pieces = `<path class="c-line" d="M${ml} ${n(Y(0))}H${W - mr}" stroke="${GOOD}" style="stroke-width:2.5"/>`;   // nothing is trained: the body is ready all week
    const curve = `<g clip-path="url(#bc-plot)">${pieces}<g transform="translate(${n(-PW)} 0)">${pieces}</g></g>`;
    DAYS.forEach((_, d) => { if (!P.days[d]) rests += `<rect class="c-band" x="${X(d * 24)}" y="${top}" width="${PW / 7}" height="${base - top}"/>`; });
    el.innerHTML = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Whole-body fatigue through the week">` +
      `<defs><clipPath id="bc-plot"><rect x="${ml}" y="0" width="${PW}" height="${H}"/></clipPath>${defs}</defs>${rests}${nowMark(X(nowHour()), top, base, W - mr)}${goal}` +
      ticks.map(v => `<line class="${v === 0 ? 'c-axis' : 'c-grid'}" x1="${ml}" x2="${W - mr}" y1="${Y(v)}" y2="${Y(v)}"/>` +
        `<text class="c-tick" x="${ax - 7}" y="${Y(v) + 4}" text-anchor="end">${pct(v)}</text>`).join('') +
      DAYS.map((d, i) => `<line class="c-axis" x1="${X(i * 24)}" x2="${X(i * 24)}" y1="${base}" y2="${base + 5}"/>` +
        `<text class="c-day${state.tab === i ? ' cur' : ''}" x="${X(i * 24 + 12)}" y="${H - 8}" text-anchor="middle">${d}</text>`).join('') +
      `${curve}${marks}` +
      `<line class="c-xh" y1="${top}" y2="${base}" visibility="hidden"/><circle class="c-dot" r="5" visibility="hidden"/>` +
      `<rect x="${ml}" y="0" width="${PW}" height="${H}" fill="transparent"/></svg>`;
    follow(el.firstChild, ml, PW, X, Y, b, t => {
      const m = KEYS.reduce((a, k) => (A.at(k, t) > A.at(a, t) ? k : a));
      return `<span>Body fatigue ${pct(b[t])}</span><span>Most tired: ${MUSCLES[m].name.toLowerCase()}, ${pct(A.at(m, t) / SESSION_CAP)}</span>`;
    }, x => {
      // a session's mark: pointing at it, or at the figures over it, says which session it is
      const a = after.find(a => Math.abs(X(a.d * 24 + WORKOUT_HOUR) - x) <= NEAR), n = a && P.days[a.d].exercises.length;
      return a && { t: a.d * 24 + WORKOUT_HOUR, html: `<b>${esc(dayName(a.d))}</b><span>${DAY_NAMES[a.d]}</span>` +
        `<span>${sets(daySets(a.d))} in ${n} ${plural(n, 'exercise', 'exercises')}, about ${length(daySeconds(a.d))}</span><span>Body fatigue ${pct(a.from)} going in, ${pct(a.v)} after</span>` };
    });
  }

  // The day's reading of body fatigue: this session's piece of the week's curve, from a few hours
  // before it to the next session. The line starts red at the peak and turns green where the body
  // is ready for a session again (amber at the end when the next session comes first). The height
  // is the same on every day of a program, so the days can be compared.
  function drawDayBody() {
    const el = $('day-body'), d = state.tab, bw = el && bodyWeek(), bo = bw && bw.after.find(a => a.d === d);
    if (!bo) return;
    // base and ticks: where the other readings of the row have their line and the words under it
    const W = Math.max(220, el.clientWidth), H = 92, base = 53, ticks = 84.5, top = 2, x0 = 0, x1 = W - 5, n = v => v.toFixed(1);
    const t0 = d * 24 + WORKOUT_HOUR, pre = Math.max(4, Math.round(bo.next / 8));   // pre: hours shown before the session
    const at = h => (h === 0 ? bo.v : h === bo.next ? bo.into : A.body((((t0 + h) % WEEK_H) + WEEK_H) % WEEK_H));   // h: hours after the session
    const max = Math.max(Math.max(...bw.after.map(a => a.v)) * 1.12, READY_LEVEL * 2.5);
    const X = h => x0 + (h + pre) / (bo.next + pre) * (x1 - x0), Y = v => base - Math.min(1, v / max) * (base - top);
    const start = `${n(X(0))} ${n(Y(bo.from))}`, fall = Array.from({ length: bo.next + 1 }, (_, h) => `L${n(X(h))} ${n(Y(at(h)))}`).join('');
    const lead = Array.from({ length: pre }, (_, i) => `${i ? 'L' : 'M'}${n(X(i - pre))} ${n(Y(at(i - pre)))}`).join('') + `L${start}`;
    const run = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => `L${n(X(from + i))} ${n(Y(at(from + i)))}`).join('');   // the curve between two hours
    const turn = bo.ready ?? bo.next;   // the hour the body is ready, or the next session when that comes first
    const late = bo.ready == null, calm = bo.ready === 0, ry = Y(READY_LEVEL), ink = 'rgba(23, 21, 31, 0.28)';
    // red fades to a lighter red as the fatigue does, and the green starts at the ready mark; with no such mark it runs to amber
    const stops = (calm ? [[0, GOOD]] : late ? [[0, LOAD], [1, WARM]] : [[0, LOAD], [0.999, RAMP[2]], [1, GOOD]]).map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
    let marks = '', labels = '';
    // the upper limit, when the chart reaches that high
    if (bw.limit <= max) marks += `<line class="c-limit" x1="${x0}" x2="${x1}" y1="${n(Y(bw.limit))}" y2="${n(Y(bw.limit))}"/><text class="c-note" x="${x1}" y="${n(Y(bw.limit) - 6)}" text-anchor="end">upper limit ${pct(bw.limit)}</text>`;
    // ready again: where the curve comes back under the ready level. Its label starts at the mark;
    // with no room there it ends at the right edge instead, lifted clear of the curve under it.
    const w = bo.ready ? when(bo.at) : null, rx = bo.ready ? X(bo.ready) : null, ryy = bo.ready ? Y(at(bo.ready)) : null, far = rx != null && rx + 96 > x1 - 8;
    const lx = far ? x1 - 104 : rx - 2, ly = !bo.ready ? 0 : far ? Math.min(ryy - 11, Y(at(Math.max(0, Math.floor((lx - x0) / (x1 - x0) * (bo.next + pre) - pre)))) - 8) : ryy - 11;
    const tight = rx != null && Math.abs(ly - Y(bo.v) + 4) < 14 && lx < X(0) + 48;   // the two labels would meet
    if (!tight) labels += `<text class="c-val" x="${n(X(0) + 9)}" y="${n(Y(bo.v) - 4)}">${pct(bo.v)}</text>`;
    if (bo.ready) labels += `<circle class="c-ready" cx="${n(rx)}" cy="${n(ryy)}" r="4.5"/><text class="c-note on" x="${n(far ? x1 - 8 : lx)}" y="${n(ly)}" text-anchor="${far ? 'end' : 'start'}">ready ${DAYS[w.d]} ${w.text}</text>`;
    if (late) labels += `<text class="c-note on" x="${n(x1 - 8)}" y="${n(Y(bo.into) - 10)}" text-anchor="end">still ${pct(bo.into)}</text>`;
    const mid = bo.ready && X(bo.ready) - X(0) > 66 && x1 - X(bo.ready) > 124;   // room for the hours under the ready mark
    // now, in hours after the session: on the chart when it falls between the hours shown
    let since = ((nowHour() - t0) % WEEK_H + WEEK_H) % WEEK_H;
    if (since > bo.next) since -= WEEK_H;
    const nowAt = since >= -pre && since <= bo.next ? nowMark(X(since), top, base, x1, Math.abs(X(since) - X(0)) > 46) : '';
    el.innerHTML = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Body fatigue from this session to the next">` +
      `<defs><linearGradient id="db-g" gradientUnits="userSpaceOnUse" x1="${n(X(0))}" x2="${n(X(late ? bo.next : Math.max(1, bo.ready)))}" y1="0" y2="0">${stops}</linearGradient></defs>` +
      `<rect class="c-good" x="${x0}" y="${n(ry)}" width="${x1 - x0}" height="${n(base - ry)}" opacity=".1"/><line class="c-goal" x1="${x0}" x2="${x1}" y1="${n(ry)}" y2="${n(ry)}"/>` +
      `<line class="c-axis" x1="${x0}" x2="${x1}" y1="${base}" y2="${base}"/>${marks}` +
      // under the curve: the line's colour above the ready level, green once the body is ready
      (calm ? '' : `<path d="M${n(X(0))} ${n(ry)}${run(0, turn)}L${n(X(turn))} ${n(ry)}Z" fill="url(#db-g)" opacity=".2"/>`) +
      (late ? '' : `<path d="M${n(X(turn))} ${base}${run(turn, bo.next)}L${n(X(bo.next))} ${base}Z" fill="${GOOD}" opacity=".22"/>`) +
      `<path class="c-line" d="${lead}" stroke="${bo.from <= READY_LEVEL ? GOOD : ink}"/>` +
      // the next session: where this one's curve ends, and the rise that follows
      `<path class="c-line" d="M${n(X(bo.next))} ${n(Y(bo.into))}V${n(Y(A.body((t0 + bo.next) % WEEK_H)))}" stroke="${ink}" stroke-dasharray="1 4"/>` +
      `<path class="c-line" d="M${start}${fall}" stroke="url(#db-g)" style="stroke-width:2.5"/>` +
      `<circle cx="${n(X(0))}" cy="${n(Y(bo.v))}" r="4.5" fill="${calm ? GOOD : LOAD}" stroke="${SURFACE}" stroke-width="2"/>` +
      `<circle cx="${n(X(bo.next))}" cy="${n(Y(bo.into))}" r="4" fill="${SURFACE}" stroke="${late ? WARM : 'rgba(23, 21, 31, 0.55)'}" stroke-width="2"/>${nowAt}${labels}` +
      `<text class="c-tick" x="${n(Math.max(x0 + 32, X(0)))}" y="${ticks}" text-anchor="middle">${DAYS[d]} ${WORKOUT_HOUR}:00</text>` +
      (mid ? `<text class="c-tick" x="${n(X(bo.ready))}" y="${ticks}" text-anchor="middle">${bo.ready} h</text>` : '') +
      `<text class="c-tick" x="${x1}" y="${ticks}" text-anchor="end">next session, ${bo.next} h</text>` +
      `<line class="c-xh" y1="${top - 6}" y2="${base}" visibility="hidden"/><circle class="c-dot" r="5" visibility="hidden"/>` +
      `<rect x="0" y="0" width="${W}" height="${H}" fill="transparent"/></svg>`;
    // a line and a dot that follow the pointer along the curve
    const svg = el.firstChild, xh = svg.querySelector('.c-xh'), dot = svg.querySelector('.c-dot');
    trace(svg, x => {
      const h = Math.round(Math.max(-pre, Math.min(bo.next, (x - X(0)) / (X(bo.next) - X(0)) * bo.next)));
      const v = at(h), t = when(t0 + h);
      xh.setAttribute('x1', X(h)); xh.setAttribute('x2', X(h)); dot.setAttribute('cx', X(h)); dot.setAttribute('cy', Y(v));
      return `<b>${DAY_NAMES[t.d]}, ${t.text.padStart(5, '0')}</b><span>Body fatigue ${pct(v)}</span>` +
        `<span>${h < 0 ? `${hrs(-h)} before the session` : h === 0 ? 'Right after the session' : h === bo.next ? 'Going into the next session' : `${hrs(h)} after the session`}</span>`;
    });
    function hrs(k) { return `${k} ${plural(k, 'hour', 'hours')}`; }
  }

  // ---- one muscle: a sheet that takes the place of the day's exercises, beside the figures ----
  function renderMuscle() {
    const el = $('muscle'), m = state.muscle;
    el.hidden = !m;
    $('hero').classList.toggle('detail', !!m);
    if (!m) return;
    const w = A.week[m], [cls, label] = weekStatus(w.eff), pk = peakOf(series(m));
    let take = 'Nothing in this program trains this muscle.';
    if (w.days.length) {
      const re = w.days.filter(d => A.fat[d][m].rehit), carry = Math.max(...w.days.map(d => A.fat[d][m].carry)) / SESSION_CAP;
      take = `Fatigue peaks at ${pct(pk.v)} after ${DAY_NAMES[pk.d]}’s session. ` + (re.length
        ? `On ${re.map(d => DAY_NAMES[d]).join(' and ')} it is trained again with ${pct(A.fat[re[0]][m].carry / SESSION_CAP)} still left from the session before.`
        : `It goes into every session with ${carry < 0.1 ? 'almost nothing' : `no more than ${pct(carry)}`} left over.`);
    }
    const ms = Math.max(WEEK_MAX * WEEK_SCALE, w.eff), mx = v => (Math.min(v, ms) / ms * 100).toFixed(1) + '%';
    const meter = `<span class="meter"><i class="zone" style="left:${mx(WEEK_MIN)};width:${mx(WEEK_MAX - WEEK_MIN)}"></i><i class="fill" style="width:${mx(Math.min(w.eff, WEEK_MAX))}"></i>` +
      (w.eff > WEEK_MAX ? `<i class="fill ov" style="left:${mx(WEEK_MAX)};width:${mx(w.eff - WEEK_MAX)}"></i>` : '') + `</span>`;
    const gap = cls === 'over' ? `${fmt(w.eff - WEEK_MAX)} over the ${WEEK_MIN}–${WEEK_MAX} goal` : cls === 'low' ? `${fmt(WEEK_MIN - w.eff)} short of the ${WEEK_MIN}–${WEEK_MAX} goal`
      : cls === 'ok' ? `inside the ${WEEK_MIN}–${WEEK_MAX} goal` : 'not trained';
    const items = A.day.flatMap(load => load[m].items), maxC = Math.max(1, ...items.map(it => it.sets * it.w));
    // when the muscle is ready again after a session, said beside the chart's heading
    const after = muscleWeek(m), waits = after.filter(a => a.ready != null).map(a => a.ready), late = after.some(a => a.ready == null);
    const again = late ? `Not ready before ${after.length - waits.length} of its ${after.length} ${plural(after.length, 'session', 'sessions')}`
      : Math.min(...waits) === Math.max(...waits) ? `Ready again ${Math.max(...waits)} h after a session` : `Ready again ${Math.min(...waits)}–${Math.max(...waits)} h after a session`;
    // With one of its parts chosen, the list is that part's: what each exercise gives it, which is
    // less than it gives the muscle where the exercise reaches the part only partly.
    const parts = partsOf(m), part = parts && state.part && parts[state.part] ? state.part : null, share = it => (part ? partShare(it.id, m, part) : 1);
    // For a muscle with parts, a row has one bar per part, in the part's own colour (the one its
    // row above the list has): what the exercise gives each of them. Pointing at a row shows the
    // exercise on the figures, where a part it reaches less is paler.
    const pkeys = parts ? Object.keys(parts) : [];
    const bar = (it, p) => { const f = p ? partShare(it.id, m, p) : 1, n = pkeys.indexOf(p); return `<span class="n-bar${n > 0 ? ` p${n + 1}` : ''}"><i class="${it.w * f >= 1 ? '' : 'soft'}" style="width:${(it.sets * it.w * f / maxC * 100).toFixed(1)}%"></i></span>`; };
    const hits = items.filter(it => share(it) > 0).map(it => `<li data-hit="${it.d}:${it.i}"><span class="fig h-day">${DAYS[it.d]}</span><span class="h-name">${EXERCISES[it.id].name}<small>${fmt(it.sets)} sets as ${ROLE[roleOf(it.w)]} mover` +
      `${share(it) < 1 ? `, ${share(it) >= 0.75 ? 'most' : share(it) >= 0.5 ? 'half' : 'little'} of it here` : ''}</small></span>` +
      (part ? bar(it, part) : parts ? `<span class="n-bars" title="${attr(pkeys.map(p => `${parts[p]} +${fmt(it.sets * it.w * partShare(it.id, m, p))}`).join(', '))}">${pkeys.map(p => bar(it, p)).join('')}</span>` : bar(it, null)) +
      `<span class="fig h-val">+${fmt(it.sets * it.w * share(it))}</span></li>`).join('');
    // The muscle's parts: sets in the week for each, against the larger of them. Choosing one shows
    // it on the figures and turns the list under it into that part's.
    const pmax = parts ? Math.max(1e-9, ...Object.keys(parts).map(p => partWeek(m, p))) : 0;
    const partRows = !parts ? '' : `<h3>Its parts<small>sets in the week</small></h3><ul class="p-list">` +
      Object.entries(parts).map(([p, name], n) => `<li><button data-part="${p}" aria-pressed="${p === part}"${p === part ? ' class="on"' : ''}><span class="p-name">${name}</span>` +
        `<span class="n-bar${n ? ` p${n + 1}` : ''}"><i style="width:${(partWeek(m, p) / pmax * 100).toFixed(1)}%"></i></span><span class="fig h-val">${fmt(partWeek(m, p))}</span></button></li>`).join('') + `</ul>` +
      `<p class="hint p-hint">${part ? `Showing the ${parts[part].toLowerCase()}. <button data-part="all">Show the whole muscle</button>`
        : `${TOUCH ? 'Tap' : 'Click'} a part, here or on the figure, for what trains it.`} The figures show each part's own fatigue; the goal and the chart are for the whole muscle.</p>`;

    el.innerHTML = `<header class="sec-head"><h2>${MUSCLES[m].name}<span class="status"><i class="dot ${cls}"></i>${label}</span></h2><button class="btn" data-close>Close</button></header>` +
      `<p class="take">${take}</p>` +
      `<div class="tiles">${tile(fmt(w.eff), 'sets per week', meter + gap)}${tile(w.days.length, plural(w.days.length, 'session', 'sessions'), w.days.map(d => DAYS[d]).join(', ') || 'none in this program')}` +
      `${tile(pk.v < FRESH ? '0%' : pct(pk.v), 'peak fatigue', pk.v < FRESH ? 'never loaded' : `${DAY_NAMES[pk.d]}, after the session`)}` +
      `${tile(MUSCLES[m].recovery, 'hours to recover', `until about ${pct(RECOVERED_AT)} is left`)}</div>` + partRows +
      `<h3>Fatigue through the week` + (after.length ? `<span class="status"><i class="dot ${late ? 'low' : 'good'}"></i>${again}</span>` : '') + `</h3>` +
      `<p class="key"><span><i class="k-l1"></i>Recovering after a session</span><span><i class="k-l2"></i>Ready to train again, under ${pct(READY_LEVEL)}</span>` +
      (late ? `<span><i class="k-l3"></i>Trained again before it is ready</span>` : '') + (pk.v > 1 ? `<span><i class="k-o"></i>Above a full session</span>` : '') + `</p>` +
      `<div id="chart"></div>` +
      `<h3>${part ? `What hits the ${parts[part].toLowerCase()}` : 'What hits it'}<small>${items.length} ${plural(items.length, 'exercise', 'exercises')}</small></h3>` +
      (items.length ? `<ul class="hits">${hits}</ul>` : `<p class="n-none">Nothing in this program trains it.</p>`);
    drawChart();
  }

  // One muscle's week, session by session, as bodyWeek() gives the body's: its fatigue right after a
  // session (v) and going into it (from), the hours until it is back under the ready level (ready;
  // null when the next session that trains it comes first), the hours to that session (next), and
  // what is left going into it (into). All as shares of a full session.
  function muscleWeek(m) {
    const s = series(m), days = A.week[m].days;
    return days.map((d, i) => {
      const to = days[(i + 1) % days.length], next = (((to - d + 7) % 7) || 7) * 24, t0 = d * 24 + WORKOUT_HOUR;
      let ready = null;
      for (let h = 0; h < next; h++) if (s[(t0 + h) % WEEK_H] <= READY_LEVEL) { ready = h; break; }
      return { d, t0, v: s[t0], from: A.fat[d][m].carry / SESSION_CAP, ready, next, to, into: A.fat[to][m].carry / SESSION_CAP };
    });
  }

  // The muscle's fatigue through the week, drawn as the body's is: on the axis the "good" colour
  // where the muscle counts as ready to be trained again, grey up to the upper limit, which is a
  // full session, and the "too much" colour past it. The curve is one piece per session: red at
  // the peak, fading as the fatigue does, and green from where the muscle is ready again (amber at
  // the end when it is trained again first). What is above a full session is in the "over" colour.
  function drawChart() {
    const el = $('chart'), m = state.muscle;
    if (!el || !m) return;
    const W = Math.max(280, el.clientWidth), H = 250, ml = 52, mr = 10, top = 40, base = H - 30, PW = W - ml - mr;
    const s = series(m), pk = peakOf(s), max = Math.max(1.25, pk.v * 1.12), n = v => v.toFixed(1);
    const X = t => ml + (t / WEEK_H) * PW, Y = v => top + (1 - v / max) * (base - top);
    const line = s.map((v, t) => `${t ? 'L' : 'M'}${n(X(t))} ${n(Y(v))}`).join(''), area = `${line}L${X(WEEK_H)} ${base}L${ml} ${base}Z`;
    const ticks = [0, 0.5, 1].concat(max > 1.65 ? [1.5] : []).concat(max > 2.15 ? [2] : []);
    const ax = ml - 12, zone = (cls, from, to) => (from - to > 3 ? `<rect class="${cls}" x="${ax}" y="${(to + 1.5).toFixed(1)}" width="6" height="${(from - to - 3).toFixed(1)}" rx="3"/>` : '');
    const goal = zone('c-good', base + 1.5, Y(READY_LEVEL)) + zone('c-zone', Y(READY_LEVEL), Y(1)) + zone('c-hot', Y(1), top - 1.5) +
      `<line class="c-goal" x1="${ml}" x2="${W - mr}" y1="${Y(READY_LEVEL)}" y2="${Y(READY_LEVEL)}"/>` +
      `<line class="c-limit" x1="${ml}" x2="${W - mr}" y1="${Y(1)}" y2="${Y(1)}"/><text class="c-note" x="${W - mr}" y="${Y(1) - 7}" text-anchor="end">upper limit: a full session</text>`;
    const after = muscleWeek(m);
    let defs = '', pieces = '', marks = '';
    after.forEach((a, i) => {
      const at = h => (h === 0 ? a.v : h === a.next ? a.into : s[(a.t0 + h) % WEEK_H]);   // h: hours after the session
      const late = a.ready == null, calm = a.ready === 0, f = A.fat[a.d][m];
      const stops = (calm ? [[0, GOOD]] : late ? [[0, LOAD], [1, WARM]] : [[0, LOAD], [0.999, RAMP[2]], [1, GOOD]]).map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
      defs += `<linearGradient id="mc-g${i}" gradientUnits="userSpaceOnUse" x1="${n(X(a.t0))}" x2="${n(X(a.t0 + (late ? a.next : Math.max(1, a.ready))))}" y1="0" y2="0">${stops}</linearGradient>`;
      const fall = Array.from({ length: a.next + 1 }, (_, h) => `L${n(X(a.t0 + h))} ${n(Y(at(h)))}`).join('');
      pieces += `<path d="M${n(X(a.t0))} ${base}${fall}L${n(X(a.t0 + a.next))} ${base}Z" fill="url(#mc-g${i})" opacity=".13"/>` +
        `<path class="c-line" d="M${n(X(a.t0))} ${n(Y(a.from))}${fall}" stroke="url(#mc-g${i})" style="stroke-width:2.5"/>`;
      const cx = X(a.t0), cy = Y(a.v);
      if (f.rehit) marks += `<circle cx="${cx}" cy="${cy}" r="9" fill="none" stroke="${OVER}" stroke-width="1.5"/>` +
        `<text class="c-note" x="${cx - 8}" y="${Y(a.from) + 14}" text-anchor="end">${pct(a.from)} left</text>`;
      marks += `<circle cx="${cx}" cy="${cy}" r="4.5" fill="${a.v > 1 ? OVER : calm ? GOOD : LOAD}" stroke="${SURFACE}" stroke-width="2"/>` +
        `<text class="c-val" x="${cx}" y="${cy - 25}" text-anchor="middle">${pct(a.v)}</text><text class="c-note" x="${cx}" y="${cy - 12}" text-anchor="middle">+${fmt(f.today)} sets</text>`;
    });
    if (!after.length) pieces = `<path class="c-line" d="M${ml} ${n(Y(0))}H${W - mr}" stroke="${GOOD}" style="stroke-width:2.5"/>`;   // never trained: ready all week
    // a piece that runs past Sunday comes back in on Monday: every piece is drawn a second time, one week to the left
    const curve = `<g clip-path="url(#mc-plot)">${pieces}<g transform="translate(${n(-PW)} 0)">${pieces}</g></g>`;
    el.innerHTML = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Fatigue of ${MUSCLES[m].name} through the week">` +
      `<defs><clipPath id="mc-plot"><rect x="${ml}" y="0" width="${PW}" height="${H}"/></clipPath><clipPath id="cap-clip"><rect x="${ml}" y="0" width="${PW}" height="${Y(1)}"/></clipPath>${defs}</defs>` +
      (isWeek() ? '' : `<rect class="c-band" x="${X(state.tab * 24)}" y="${top - 30}" width="${PW / 7}" height="${base - top + 30}"/>`) + nowMark(X(nowHour()), top - 8, base, W - mr) + goal +
      ticks.map(v => `<line class="${v === 0 ? 'c-axis' : 'c-grid'}" x1="${ml}" x2="${W - mr}" y1="${Y(v)}" y2="${Y(v)}"/>` +
        `<text class="c-tick" x="${ax - 7}" y="${Y(v) + 4}" text-anchor="end">${pct(v)}</text>`).join('') +
      DAYS.map((d, i) => `<line class="c-axis" x1="${X(i * 24)}" x2="${X(i * 24)}" y1="${base}" y2="${base + 5}"/>` +
        `<text class="c-day${state.tab === i ? ' cur' : ''}" x="${X(i * 24 + 12)}" y="${H - 8}" text-anchor="middle">${d}</text>`).join('') +
      curve + `<g clip-path="url(#cap-clip)"><path d="${area}" fill="${OVER}" opacity=".14"/><path class="c-line" d="${line}" stroke="${OVER}" style="stroke-width:2.5"/></g>${marks}` +
      `<line class="c-xh" y1="${top - 30}" y2="${base}" visibility="hidden"/><circle class="c-dot" r="5" visibility="hidden"/>` +
      `<rect x="${ml}" y="0" width="${PW}" height="${H}" fill="transparent"/></svg>`;
    follow(el.firstChild, ml, PW, X, Y, s, t => `<span>Fatigue ${pct(s[t])} of a full session</span><span>${s[t] > 1 ? 'Above a full session' : s[t] <= READY_LEVEL ? 'Ready to train again' : 'Recovering'}</span>`);
  }

  // ================= export =================
  // The week of the program as plain text (Markdown), to hand to an AI assistant for a review.
  // It holds what the page shows and nothing else: how to read the numbers, the schedule, every
  // session with its exercises and what it does to each muscle, the week per muscle, and what the
  // page marks as a problem.
  const table = (head, rows) => [head, head.map(() => '---'), ...rows].map(r => `| ${r.map(c => String(c).replace(/\|/g, '/')).join(' | ')} |`).join('\n');

  function exportText() {
    const name = m => MUSCLES[m].name, share = v => pct(v / SESSION_CAP);
    const list = (ms, f) => ms.map(m => (f ? `${name(m)} ${f(m)}` : name(m))).join(', ') || 'none';
    const both = l => `${fmt(l.eff)} (${fmt(l.direct)} + ${fmt(l.indirect)})`;
    const hour = `${Math.floor(WORKOUT_HOUR)}:${two(Math.round(WORKOUT_HOUR % 1 * 60))}`;
    const { b, on, ready, rest, run, gap, after, goal, limit } = bodyWeek(), pk = peakOf(b);
    // what a set counts for a secondary muscle; said once if it is the same everywhere
    const parts = [...new Set(Object.values(EXERCISES).flatMap(x => Object.values(x.muscles)).filter(w => w < 1))];
    const movers = (x, keep) => Object.entries(x.muscles).filter(([, w]) => keep(w)).map(([m, w]) => name(m) + (w < 1 && parts.length > 1 ? ` (${w})` : '')).join(', ') || '–';
    const out = [], add = (...lines) => out.push(...lines, '');

    add(`# ${P.name}: one training week`);
    add('One week of a weight-training program, as a dashboard that estimates load and fatigue per muscle shows it. The week is taken to repeat, so Monday carries what is left from the week before.');

    add('## How to read the numbers');
    add(`- **Sets per muscle:** a set counts as 1 for each muscle its exercise works as a primary mover and as ${parts.length === 1 ? parts[0] : 'the share given beside the muscle'} for each secondary mover. “4.5 (3 + 1.5)” is 4.5 sets: 3 direct and 1.5 indirect.`,
      `- **Fatigue:** what is in a muscle as a per cent of a full session, which is ${fmt(SESSION_CAP)} sets for one muscle. It fades with time: after the muscle’s recovery time, ${pct(RECOVERED_AT)} of a session’s fatigue is left. It is read at the end of the day’s session, at ${hour}. Above 100% the muscle counts as overloaded.`,
      `- **Weekly goal:** ${fmt(WEEK_MIN)} to ${fmt(WEEK_MAX)} sets per muscle. Fewer is “Below goal”, more is “More than useful”.`,
      `- **Trained too soon:** a muscle gets ${fmt(REHIT_LOAD)} sets or more while ${pct(MODEL.rehitCarry)} of a full session or more is still left in it.`,
      `- **Wasted sets:** the part of a day’s sets for a muscle that lands above 100% fatigue.`,
      `- **Readiness:** how recovered the muscles a session trains are when it starts, weighted by the work each gets.`,
      `- **Body fatigue:** every muscle’s fatigue averaged, larger muscles counting more. The body counts as ready for a session when it is under ${pct(READY_LEVEL)}.`,
      `- **Session length:** ${SET_S} seconds per set plus the rest after it. The last rest and any warm-up are not counted. Two exercises marked as a superset are done in turn, each in the other’s rests: a round of one set each lasts as long as the one that needs longer for a set and its rest, plus ${SWITCH_S} seconds for changing between the two.`,
      `- **A session’s dose, effect and rating:** for every muscle a session trains as a primary mover, the sets it gets that day are set against the sets it needs from that session to reach its weekly goal (the goal divided by the number of sessions that train it, at most a full session). The dose is the average of that share, larger muscles counting more. The effect counts each extra set a little less: a muscle’s share is raised to the power ${fmt(RETURNS)} before averaging${RETURNS === 0.5 ? ' (a square root, so a quarter of the sets gives half the effect)' : ''}; the shape of that curve is an assumption. An effect under ${pct(PROD_MARK)} is light, from ${pct(PROD_MARK)} productive, which is what ${pct(PROD_LO)} of the sets gives. A session is heavy when one muscle gets ${pct(PROD_HI)} of a full session or more in the day, and too much when a muscle ends above a full session or was trained too soon.`,
      `- **Recommended for a session:** readiness of ${pct(READY_GOOD)} or more, a productive rating, and a length of ${fmt(MIN_LO)} to ${fmt(MIN_HI)} minutes (the length is a rule of thumb).`,
      `- **Not recorded:** weights, and how close to failure the sets are taken. Every figure is an estimate from a model, not a measurement.`);

    add('## Person');
    add(`${PERSON.sex ? `${cap(String(PERSON.sex))}, ` : ''}${AGE} years old. ${PROFILE.name} profile` + (PROFILE.recovery === 1 ? '.' : `, with recovery times ×${PROFILE.recovery}.`));

    add('## The week');
    add(table(['Day', 'Session', 'Exercises', 'Sets', 'Length', 'Readiness going in', `Body fatigue at ${hour}`], DAYS.map((_, d) => {
      const day = P.days[d], r = ready.find(x => x.d === d);
      return [DAY_NAMES[d], dayName(d), day ? day.exercises.length : '–', day ? fmt(daySets(d)) : '–', day ? length(daySeconds(d)) : '–', r ? pct(r.v) : '–', pct(b[d * 24 + WORKOUT_HOUR] ?? A.body(d * 24 + WORKOUT_HOUR))];
    })));
    const wl = weekLoad();
    add(`- Sets in the week: ${fmt(weekSets())}`,
      ...(wl.avg ? [`- Weekly work: ${wl.step.says.toLowerCase()}. Counted are the ${wl.counted.length} most trained muscles (${wl.counted.map(m => name(m).toLowerCase()).join(', ')}): they get ${fmt(wl.avg)} sets a week each on average. For the ${PROFILE.name} profile the steps for one muscle are: maintenance under ${fmt(STEP_MARKS[0])} sets a week, light to ${fmt(STEP_MARKS[1])}, recommended to ${fmt(STEP_MARKS[2])}, high to ${fmt(STEP_MARKS[3])}, too much above`] : []),
      `- Rest days: ${rest}` + (rest ? ` (${on.map((x, d) => (x ? '' : DAY_NAMES[d])).filter(Boolean).join(', ')})` : ''),
      `- Most training days in a row: ${run.n}`,
      gap ? `- Shortest gap between two sessions that load the same muscle: ${gap.days * 24} hours (${name(gap.m).toLowerCase()}, ${DAY_NAMES[gap.from]} to ${DAY_NAMES[gap.to]}; it needs about ${MUSCLES[gap.m].recovery} hours)` : '- No muscle is loaded in two sessions of the week',
      `- Body fatigue peaks at ${pct(pk.v)}, after ${DAY_NAMES[pk.d]}’s session`,
      `- Upper limit for body fatigue: ${pct(limit)}, the peak it would reach if every muscle got ${fmt(WEEK_MAX)} sets a week on these training days. With ${fmt(WEEK_MIN)} sets a week for every muscle it would peak at ${pct(goal)}`);

    add('## Sessions');
    const facts = {};
    DAYS.forEach((_, d) => {
      const day = P.days[d], fa = A.fat[d];
      if (!day) {
        const ms = KEYS.filter(m => fa[m].total / SESSION_CAP >= FRESH).sort((x, y) => fa[y].total - fa[x].total);
        return add(`### ${DAY_NAMES[d]}: rest`, '', ms.length ? `Still recovering at ${hour}: ${list(ms, m => share(fa[m].total))}.` : 'Nothing is left to recover from.');
      }
      const f = facts[d] = dayFacts(d);
      add(`### ${DAY_NAMES[d]}: ${day.name}`);
      const bo = after.find(a => a.d === d);
      add(`${fmt(f.mine)} sets in ${day.exercises.length} exercises, about ${length(f.secs)}. The muscles it trains are ${pct(f.ready.v)} recovered going in. ` +
        `Body fatigue is ${pct(bo.v)} right after it and ` + (bo.ready == null ? `still ${pct(bo.into)} when the next session starts, ${bo.next} hours later.` : bo.ready === 0 ? 'the body is ready again at once.' : `back under ${pct(READY_LEVEL)} after about ${bo.ready} hours; the next session is ${bo.next} hours away.`));
      add('Exercises, in order:');
      add(table(['#', 'Exercise', 'Sets × reps', 'Rest between sets', 'Primary muscles', 'Secondary muscles'], day.exercises.map((e, i) =>
        [i + 1, EXERCISES[e.id].name + (e.superset ? ` (superset with ${EXERCISES[day.exercises[i - 1].id].name})` : day.exercises[i + 1]?.superset ? ` (superset with ${EXERCISES[day.exercises[i + 1].id].name})` : ''), e.reps ? `${e.setsText} × ${e.reps}` : `${e.setsText} sets`, clock(restOf(e)), movers(EXERCISES[e.id], w => w >= 1), movers(EXERCISES[e.id], w => w < 1)])));
      add('What it does to each muscle:');
      add(table(['Muscle', 'Sets today (direct + indirect)', 'Fatigue going in', 'Fatigue after', 'Trained again', 'Fatigue going into that session'], f.rows.map(r =>
        [name(r.m), both(A.day[d][r.m]), pct(r.carry), pct(r.after), `${r.next.days === 7 ? 'next ' : ''}${DAY_NAMES[r.next.d]}, in ${r.next.days} ${plural(r.next.days, 'day', 'days')}`, pct(r.next.left)])));
    });

    add('## The week per muscle');
    add(table(['Muscle', 'Weekly sets (direct + indirect)', 'Sessions', 'Avg fatigue going in', 'Peak fatigue', 'Recovery time', 'Against the weekly goal'], [...KEYS].sort((x, y) => A.week[y].eff - A.week[x].eff).map(m => {
      const w = A.week[m], p = peakOf(series(m));
      return [name(m), w.eff ? both(w) : '0', w.days.length ? `${w.days.length} (${w.days.map(d => DAYS[d]).join(', ')})` : '0', w.days.length ? pct(carryOf(m)) : '–', w.eff ? `${pct(p.v)} (${DAYS[p.d]})` : '–', `${MUSCLES[m].recovery} h`, weekStatus(w.eff)[1]];
    })));

    add('## What the dashboard marks');
    const by = s => KEYS.filter(m => weekStatus(A.week[m].eff)[0] === s).sort((x, y) => A.week[y].eff - A.week[x].eff), wk = m => fmt(A.week[m].eff);
    add('The week:', '',
      `- More than useful (over ${fmt(WEEK_MAX)} sets): ${list(by('over'), wk)}`,
      `- Below goal (under ${fmt(WEEK_MIN)} sets): ${list(by('low'), wk)}`,
      `- Not trained: ${list(by('none'))}`);
    const days = Object.values(facts), ms = rows => rows.map(r => r.m);
    if (days.length) {
      add('Each session:', '', ...days.map(f => `- ${DAY_NAMES[f.d]}, ${dayName(f.d)}: rated “${f.word}”, effect ${pct(f.effect)}, dose ${pct(f.dose)}${f.short.length ? ` (short: ${f.short.map(r => `${name(r.m)} ${fmt(r.today)} of ${fmt(r.need)}`).join(', ')})` : ''}. Overloaded: ${list(ms(f.over), m => share(A.fat[f.d][m].total))}. Trained too soon: ${list(ms(f.rehit))}. ` +
        `Not recovered by their next session: ${list(ms(f.late), m => `${pct(f.rows.find(r => r.m === m).next.left)} left`)}. Wasted sets: ${fmt(f.wasted)}.`));
      const worst = ready.reduce((a, r) => (r.v < a.v ? r : a));
      add(`The least ready session is ${dayName(worst.d)} on ${DAY_NAMES[worst.d]}, at ${pct(worst.v)}` + (worst.worst && worst.left >= 0.05 ? `, with ${pct(worst.left)} still left in the ${name(worst.worst).toLowerCase()}.` : '.'));
    }
    return out.join('\n').trim() + '\n';
  }

  // to the clipboard; the older way stands in where the page may not use the clipboard directly
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch {}
    const ta = document.createElement('textarea');
    ta.value = text; ta.readOnly = true; ta.style.cssText = 'position:fixed;top:0;opacity:0';
    document.body.append(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch {}
    ta.remove();
    return ok;
  }

  // The export button copies the text, says so beside itself, and offers the same text as a file.
  let exportTimer;
  function hideExport() { clearTimeout(exportTimer); $('export-note').hidden = true; }
  async function exportWeek() {
    const text = exportText(), note = $('export-note'), file = $('export-file');
    if (file.href) URL.revokeObjectURL(file.href);
    file.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
    file.download = `workout-${P.id}.md`;
    const ok = await copyText(text);
    $('export').focus();
    $('export-said').textContent = ok ? 'Copied.' : 'Could not copy.';
    note.hidden = false;
    clearTimeout(exportTimer);
    // stays while it is pointed at or holds the focus
    const wait = () => { exportTimer = setTimeout(() => (note.matches(':hover') || note.contains(document.activeElement) ? wait() : hideExport()), 8000); };
    wait();
  }

  // ---- pointer tag ----
  const tip = $('tip');
  function showTip(html, e) {
    tip.innerHTML = html; tip.hidden = false;
    const r = tip.getBoundingClientRect();
    let x = e.clientX + 16, y = e.clientY + 16;
    if (e.pointerType === 'touch') {   // a finger covers what is under it: the tag sits above it, centred
      x = Math.min(innerWidth - r.width - 8, e.clientX - r.width / 2); y = e.clientY - r.height - 30;
      if (y < 8) y = e.clientY + 30;
    } else {
      if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 16;
      if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 16;
    }
    tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px';
  }
  const hideTip = () => { tip.hidden = true; };

  function fatigueLines(m, d) {
    const f = A.fat[d][m];
    return `<span>Fatigue ${pct(f.total / SESSION_CAP)}</span><span>Today ${sets(f.today)}, carried over ${fmt(f.carry)}</span>` +
      (f.rehit ? `<span>Trained before it had recovered</span>` : '');
  }
  function muscleTip(m) {
    const w = A.week[m];
    return `<b>${MUSCLES[m].name}</b>` + (isWeek() ? '' : fatigueLines(m, state.tab)) +
      `<span>Week ${sets(w.eff)}: ${fmt(w.direct)} direct, ${fmt(w.indirect)} indirect</span><span>${weekStatus(w.eff)[1]}</span>`;
  }

  function partTip(m, p) {
    return `<b>${MUSCLES[m].parts[p]}</b><span>Part of the ${MUSCLES[m].name.toLowerCase()}</span>` +
      (isWeek() ? '' : `<span>Fatigue ${pct(partFat(m, p, state.tab)[showBefore() ? 'carry' : 'total'])} ${showBefore() ? 'before' : 'after'} the session</span><span>${sets(partDay(m, p, state.tab))} on ${DAY_NAMES[state.tab]}</span>`) +
      `<span>${sets(partWeek(m, p))} in the week</span>`;
  }

  // ---- hover and selection ----
  function setHoverMuscle(m, part = null) {
    if (m === state.hoverMuscle && part === state.hoverPart) return;
    state.hoverMuscle = m; state.hoverPart = m ? part : null;
    document.querySelectorAll('.bm, .rm').forEach(p => { p.classList.toggle('hov', hovOf(p)); p.classList.toggle('near', nearOf(p)); });
    $('stage').classList.toggle('hovering', !!m);
    document.querySelectorAll('[data-d][data-i]').forEach(el => {
      const hits = m && EXERCISES[P.days[el.dataset.d].exercises[el.dataset.i].id].muscles[m];
      el.classList.toggle('dim', !!m && !hits);
      el.querySelectorAll('[data-m]').forEach(t => t.classList.toggle('on', !!m && t.dataset.m === m));
    });
  }

  function setHoverEx(ref) {
    if (sameRef(ref, state.hoverEx)) return;
    state.hoverEx = ref; renderLegend(); paintBody();
  }

  // the figures can show fatigue going into the session instead of after it
  function showMoment() { renderSummary(); renderLegend(); paintBody(); }

  // A selected muscle that has parts is shown in them at once: each part in the tone of its own
  // sets, and pointed at on its own. Choosing one gives a closer look at it (choosing it again lets it go).
  function selectPart(p) {
    state.part = p === state.part ? null : p;
    renderMuscle(); paintBody(); renderVolume(); hideTip();
  }
  function select(m) {
    state.muscle = m; state.part = null; renderMuscle(); paintBody(); renderVolume();
    if (!m) return;
    // bring the sheet into view when it opens from further down the page, or sits below the figures
    const r = $('muscle').getBoundingClientRect();
    if (r.top < 0 || r.top > innerHeight - 220) {
      (innerWidth > 760 ? $('hero') : $('muscle')).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    }
  }

  // ================= the log: sets that were done =================
  // Served by server.js, the person's data may come with a log of their sets (log.json, which
  // tools/log makes from an app's export). The page then has one more tab. It is about what was
  // done and has no figures; nothing of the log can be changed on the page.
  // A name is an exercise as the person logged it, with the library's exercise it is, if any. A
  // session is a day's sets; its runs are its exercises in the order they were started, each with
  // one value for the day: the estimated maximum of its best set (weight × (1 + reps / 30)), or
  // the most reps in a set where the weight logged is the person's body weight, or there is none.
  const LOG_FLAT = 0.015;   // a change within this share either way is flat (one rep more on a set of 20 is 2%)
  const LOG_SHARE = 12;     // a muscle's history: an exercise counts by its share of the muscle's sets over this many weeks
  const LOG_GAIN = 3, LOG_LOSS = 10;   // and its line closes about two thirds of its distance to what the sessions say in this many weeks, upwards and downwards
  const LOG_VIEW = 13;      // a line over time shows this many weeks in its width; the rest is reached by moving it sideways
  const LOG_TOP = 0.5;      // muscles: the bars run to this change at most
  const LOG_MATCH = 0.6;    // a session is one of the plan's days when this share of the two's exercises is shared
  const estOf = x => (x.kg ? x.kg * (1 + x.reps / 30) : x.reps);
  const LOG = (() => {
    const raw = SERVER && SAVED.log;
    if (!raw || !Array.isArray(raw.names) || !Array.isArray(raw.sessions)) return null;
    const names = raw.names.map((n, i) => ({ i, name: String(n?.[0] ?? ''), id: EXERCISES[n?.[1]] ? n[1] : null, body: n?.[2] === 'body', days: [] }));
    const sessions = [];
    for (const s of raw.sessions) {
      const at = new Date(String(s?.at).replace(' ', 'T'));
      const sets = (Array.isArray(s?.sets) ? s.sets : []).filter(x => Array.isArray(x) && names[x[0]] && x[2] > 0).map(x => ({ n: names[x[0]], kg: +x[1] || 0, reps: +x[2], t: +x[3] || 0 }));
      if (isNaN(at) || !sets.length) continue;
      const runs = [];
      for (const x of sets) { let r = runs.find(r => r.n === x.n); if (!r) runs.push(r = { n: x.n, sets: [] }); r.sets.push(x); }
      // an exercise that was started before the one above it was finished: the two were done in turn
      runs.forEach((r, i) => { r.joined = i > 0 && r.sets[0].t < runs[i - 1].sets[runs[i - 1].sets.length - 1].t; });
      // its length, from the first set to the last (the times are those of logging a set, so one set's time is added);
      // none when the sets were typed in together afterwards
      const span = sets[sets.length - 1].t - sets[0].t;
      const gaps = runs.flatMap(r => r.sets.slice(1).map((x, k) => x.t - r.sets[k].t)).filter(g => g >= 20 && g <= 900).sort((a, b) => a - b);
      sessions.push({ at, sets, runs, secs: span >= 300 && span <= 4 * 3600 ? span + SET_S : null, gap: gaps.length ? gaps[Math.floor(gaps.length / 2)] : null });
    }
    if (!sessions.length) return null;
    sessions.sort((a, b) => a.at - b.at);
    // the programs the person has trained by: the day each was started and its id (and, for one
    // that is no longer in the file or has changed since, its name). A session belongs to the
    // last one started by its day; before the first, to none.
    const programs = (Array.isArray(raw.programs) ? raw.programs : []).map(e => ({ at: new Date(String(e?.[0]) + 'T00:00:00'), id: String(e?.[1] ?? ''), own: typeof e?.[2] === 'string' ? e[2] : null }))
      .filter(e => !isNaN(e.at) && e.id).sort((a, b) => a.at - b.at);
    sessions.forEach((ses, i) => { ses.i = i; ses.prog = programs.filter(e => e.at <= ses.at).pop() || null; for (const r of ses.runs) { r.ses = ses; r.n.days.push(r); } });
    for (const n of names) {
      n.byReps = n.body || !n.days.some(r => r.sets.some(x => x.kg));
      for (const r of n.days) {
        r.est = Math.max(...r.sets.map(estOf));   // with a body weight logged, that is the weight
        r.val = n.byReps ? Math.max(...r.sets.map(x => x.reps)) : r.est;
      }
    }
    return { names: names.filter(n => n.days.length), sessions, programs, from: typeof raw.from === 'string' ? raw.from : '', last: sessions[sessions.length - 1].at };
  })();
  const isLog = () => state.tab === 'log';
  const kg = v => String(Math.round(v * 100) / 100);
  const date = (at, o = {}) => at.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(at.getFullYear() === LOG.last.getFullYear() && !o.year ? {} : { year: 'numeric' }), ...(o.wd ? { weekday: 'short' } : {}) });
  const valOf = (n, v) => (n.byReps ? `${fmt(v)} ${plural(v, 'rep', 'reps')}` : `${fmt(v)} kg`);
  // the sets of a run, as they were done: "45 kg · 3×10, 8; 47.5 kg · 8"; a new weight starts a new
  // group, and sets in a row that are the same are said once, with their number before them. On the
  // page the numbers carry the line: units, and the body weight sets were done at, are quieter.
  const packed = (a, key) => a.reduce((out, x) => { const k = key(x), last = out[out.length - 1]; if (last && last.k === k) last.all.push(x); else out.push({ k, all: [x] }); return out; }, []);
  const times = (g, text) => (g.all.length > 1 ? `${g.all.length}×${text}` : text);
  const repsText = sets => packed(sets, x => x.reps).map(g => times(g, fmt(g.k))).join(', ');
  const bodyOf = r => (r.n.body && r.sets[0].kg ? `body weight ${kg(r.sets[0].kg)} kg` : '');
  function runText(r) {
    if (r.n.byReps) return `${repsText(r.sets)} reps${bodyOf(r) ? ` · ${bodyOf(r)}` : ''}`;
    return packed(r.sets, x => x.kg).map(g => `${kg(g.k)} kg · ${repsText(g.all)}`).join('; ');
  }
  // What the program allows an exercise: the top of its reps ("8–15": 15) and its sets, the most
  // that any of the program's days gives it. Fewer are fine; more are marked wherever sets are shown.
  let logLim = new Map();
  const topOf = text => { const n = (String(text ?? '').match(/\d+(?:\.\d+)?/g) || []).map(Number); return n.length ? Math.max(...n) : null; };
  function readLimits() {
    logLim = new Map();
    for (const day of P.days) for (const e of day?.exercises || []) {
      const was = logLim.get(e.id), reps = topOf(e.reps), sets = topOf(e.setsText);
      logLim.set(e.id, !was ? { reps, sets, repsText: e.reps, setsText: e.setsText } : { reps: was.reps == null || reps == null ? null : Math.max(was.reps, reps), sets: Math.max(was.sets, sets),
        repsText: reps > was.reps ? e.reps : was.repsText, setsText: sets > was.sets ? e.setsText : was.setsText });
    }
  }
  // (only in sessions of the program trained now, and only while that is the program looked at:
  // sets done before it was started were not done by its numbers)
  const limitOf = r => { const now = LOG.sessions[LOG.sessions.length - 1].prog; return (r.n.id && now && r.ses.prog === now && now.id === P.id && logLim.get(r.n.id)) || null; };
  const repsOver = (r, x) => { const l = limitOf(r); return !!l && l.reps != null && x.reps > l.reps; };
  // The sets of a run with their marks: above the program's range are reps over the top of its
  // reps, and every set past its number of sets. After them stands an exclamation mark, which
  // says what is above and what the program gives, when it is pointed at or touched.
  const listOf = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
  const warnOf = why => (why.length ? `<i class="lwarn" role="img" aria-label="Above the program" data-why="${attr(`<b>Above the program</b>${why.map(w => `<span>${w}</span>`).join('')}`)}">!</i>` : '');
  function runHtml(r) {
    const l = limitOf(r), high = l && l.reps != null ? [...new Set(r.sets.filter(x => x.reps > l.reps).map(x => fmt(x.reps)))] : [];
    const why = !l ? [] : [
      high.length ? `${listOf(high)} reps in a set: the program gives this exercise ${esc(l.repsText)} reps.` : '',
      l.sets != null && r.sets.length > l.sets ? `${r.sets.length} sets: the program gives it ${esc(l.setsText)}.` : '',
    ].filter(Boolean);
    // (sets are said together only when they are the same in their mark too)
    const sets = r.sets.map((x, k) => ({ ...x, over: !!l && ((l.reps != null && x.reps > l.reps) || (l.sets != null && k >= l.sets)) }));
    const reps = list => packed(list, x => x.reps + (x.over ? '!' : '')).map(g => `<span${g.all[0].over ? ' class="over"' : ''}>${times(g, fmt(g.all[0].reps))}</span>`).join(', ');
    const unit = text => `<span class="lu">${text}</span>`;
    if (r.n.byReps) return `<span class="lsets">${reps(sets)} ${unit('reps')}${bodyOf(r) ? `<span class="lu lbody">${bodyOf(r)}</span>` : ''}${warnOf(why)}</span>`;
    return `<span class="lsets">${packed(sets, x => x.kg).map(g => `${kg(g.k)} ${unit('kg ·')} ${reps(g.all)}`).join(unit('; '))}${warnOf(why)}</span>`;
  }
  // What a run added against the one before it, each as its own figure: the weight (of its
  // heaviest set), the reps (set by set, where the weight is no less), and the sets. Only what
  // went up is said.
  const gainHtml = parts => (parts.length ? `<span class="lgain">${parts.map(t => `<span>${t}</span>`).join('')}</span>` : '');
  function runGain(r, prev) {
    if (!prev) return '';
    const heavier = Math.max(...r.sets.map(x => x.kg)) - Math.max(...prev.sets.map(x => x.kg));
    const reps = r.sets.reduce((a, x, k) => a + (prev.sets[k] && x.kg >= prev.sets[k].kg ? Math.max(0, x.reps - prev.sets[k].reps) : 0), 0), more = r.sets.length - prev.sets.length;
    return gainHtml([heavier > 0 && !r.n.body ? `+${kg(heavier)} kg` : '', reps > 0 ? `+${fmt(reps)} ${plural(reps, 'rep', 'reps')}` : '', more > 0 ? `+${more} ${plural(more, 'set', 'sets')}` : ''].filter(Boolean));
  }
  // a line through values, drawn to fill its box whatever its width (the stroke keeps its own)
  const lineOf = pts => `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts.map(([x, y]) => `${(x * 100).toFixed(2)},${(y * 100).toFixed(2)}`).join(' ')}"/></svg>`;
  const spread = vals => { const lo = Math.min(...vals), hi = Math.max(...vals); return v => (hi > lo ? 1 - (v - lo) / (hi - lo) : 0.5); };

  // ---- the time looked at, and how every exercise moved in it ----
  // The time is the last 4 or 12 weeks up to the last session, or the time since the program the
  // last session belongs to was started (the log says when). An exercise's change is its estimated maximum at its last session in
  // that time against the one it had when the time began. Both are the average of two sessions,
  // so that one good or bad day does not make the change: its last two in the time, against the
  // two it starts from, which are its last two before the time unless they lie too far back
  // (further than the time is long, or than four weeks if that is more), and else its first in
  // it. With fewer than four sessions to read from, it is one against one. Within LOG_FLAT
  // either way the exercise is flat. With the same best set in its last LOG_STALL sessions or
  // more it is stalled, whatever it did before. With fewer than three sessions in the log it is
  // new; with one session in the time and nothing in reach before it, it has been taken up
  // again, and is set against its last session before the break.
  const LOG_SPANS = [['4', '4 weeks'], ['12', '12 weeks'], ['plan', 'This program']];
  const VERDICT = { up: 'Rising', flat: 'Flat', down: 'Falling', stall: 'Stalled', new: 'New', back: 'Resumed' };
  const LOG_STALL = 4;
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  // the sessions in a row, up to the last, with the same best set (and no long break between them)
  function stallOf(n) {
    const d = n.days, end = d.length - 1; let k = 1;
    while (k <= end && Math.abs(d[end - k].est / d[end].est - 1) < 0.005 && d[end - k + 1].ses.at - d[end - k].ses.at < LOG_SHARE * WEEK_MS) k++;
    return k;
  }
  const WEEK_MS = 7 * 864e5;
  const verdictOf = c => (c >= LOG_FLAT ? 'up' : c <= -LOG_FLAT ? 'down' : 'flat');
  const signed = c => { const p = Math.round(c * 100); return (p > 0 ? '+' : p < 0 ? '−' : '') + Math.abs(p) + '%'; };
  const mark = v => `<span class="lv ${v}"><i></i>${VERDICT[v]}</span>`;
  const planOf = e => PROGRAMS.find(p => p.id === e.id);
  const progName = e => e.own ?? planOf(e)?.name ?? e.id;
  function logMoves() {
    const prog = LOG.sessions[LOG.sessions.length - 1].prog, start = prog && prog.at, span = state.logSpan === 'plan' && !start ? '12' : state.logSpan;
    const from = span === 'plan' ? start : new Date(LOG.last.getTime() - span * WEEK_MS);
    const old = new Date(from.getTime() - Math.max(LOG.last - from, 4 * WEEK_MS));
    const text = span === 'plan' ? `since “${esc(progName(prog))}” was started, on ${date(start, { year: true })}` : `over the ${span} weeks to ${date(LOG.last, { year: true })}`;
    const moves = LOG.names.map(n => {
      const inside = n.days.filter(r => r.ses.at >= from);
      if (!inside.length) return { n, verdict: 'out' };
      const before = n.days.slice(0, n.days.length - inside.length), now = inside[inside.length - 1], sets = inside.reduce((a, r) => a + r.sets.length, 0);
      let line = [...before.filter(r => r.ses.at >= old).slice(-2), ...inside];
      if (n.days.length < 3) return { n, now, sets, line, verdict: 'new' };
      const back = line.length < 2;
      if (back) line = [before[before.length - 1], now];
      const k = !back && line.length >= 4 ? 2 : 1, then = line[k - 1], was = mean(line.slice(0, k).map(r => r.est)), stall = stallOf(n);
      const change = mean(line.slice(-k).map(r => r.est)) / was - 1;
      return { n, then, now, sets, line, change, stall, verdict: back ? 'back' : stall >= LOG_STALL ? 'stall' : verdictOf(change) };
    });
    // a muscle: how far its line (see muscleLine) has moved in the time, from where it stood when the time began
    const muscles = KEYS.map(m => {
      const own = moves.filter(x => x.verdict !== 'out' && x.n.id && EXERCISES[x.n.id].muscles[m] >= 1), line = muscleLine(m), now = line[line.length - 1];
      const then = line.filter(x => x.at < from).pop() || line[0];
      const change = now && now.at >= from && then !== now ? now.v / then.v - 1 : null;
      return { m, own, then, change, verdict: change == null ? null : verdictOf(change) };
    });
    return { span, start, from, text, moves, muscles };
  }
  // the set a session's value comes from, as it was done
  // (reps above the program's are marked)
  const topSet = r => r.sets.reduce((a, b) => (estOf(b) > estOf(a) ? b : a));
  function bestSet(r) {
    const x = topSet(r), over = repsOver(r, x), l = limitOf(r);
    const reps = `<span${over ? ' class="over"' : ''}>${fmt(x.reps)}</span>`, warn = over ? warnOf([`${fmt(x.reps)} reps in a set: the program gives this exercise ${esc(l.repsText)} reps.`]) : '';
    return `<span>${r.n.byReps ? `${reps} ${plural(x.reps, 'rep', 'reps')}` : `${kg(x.kg)} kg × ${reps}`}${warn}</span>`;
  }
  // what the one best set added against the other: the weight, and the reps where the weight is no less
  function setGain(now, then) {
    const x = topSet(now), was = topSet(then), reps = x.kg >= was.kg ? x.reps - was.reps : 0;
    return gainHtml([x.kg > was.kg && !now.n.body ? `+${kg(x.kg - was.kg)} kg` : '', reps > 0 ? `+${fmt(reps)} ${plural(reps, 'rep', 'reps')}` : ''].filter(Boolean));
  }

  // A section's lead is one sentence; how its numbers are read opens under it on a click.
  const howOf = (key, short, long) => `${short} <button class="lhow-btn" data-lhow="${key}" aria-expanded="${!!state.logHow[key]}">How this is read</button>` +
    (state.logHow[key] ? `<span class="lhow">${long}</span>` : '');

  // ---- the overview: how many exercises are rising, flat and falling, and what stands out ----
  function logTop(L) {
    const done = L.moves.filter(x => x.verdict !== 'out'), count = v => done.filter(x => x.verdict === v).length;
    const moved = done.filter(x => x.change != null && x.verdict !== 'back').sort((a, b) => b.change - a.change), top = moved[0], low = moved[moved.length - 1];
    const stalled = done.filter(x => x.verdict === 'stall');
    const focus = L.muscles.filter(r => stars.has(r.m)), rising = focus.filter(r => r.verdict === 'up'), others = focus.filter(r => r.verdict !== 'up');
    const opt = ([k, label]) => `<button class="${L.span === k ? 'on' : ''}" data-lspan="${k}" aria-pressed="${L.span === k}"` +
      `${k === 'plan' && !L.start ? ' disabled title="The log does not say when a program was started"' : ''}>${label}</button>`;
    const facts = [
      top && top.change >= LOG_FLAT ? `<li><b>Biggest gain</b>${esc(top.n.name)}, ${signed(top.change)}</li>` : '',
      low && low !== top && low.change <= -LOG_FLAT ? `<li><b>Biggest drop</b>${esc(low.n.name)}, ${signed(low.change)}</li>` : '',
      stalled.length ? `<li><b>Stalled</b>${stalled.map(x => `${esc(x.n.name)}, the same best set for ${x.stall} sessions`).join('; ')}</li>` : '',
      focus.length ? `<li><b>Focus muscles</b>${rising.length} of ${focus.length} rising` +
        (others.length ? `; ${others.map(r => `${MUSCLES[r.m].name.toLowerCase()} ${r.verdict ? VERDICT[r.verdict].toLowerCase() : 'not measured'}`).join(', ')}` : '') + '</li>' : '',
    ].join('');
    return `<div class="sec lo"><p class="s-day">What was done</p><h2 class="s-title">Progress</h2>` +
      `<p class="s-lede">How your exercises and muscles moved ${L.text}.</p>` +
      `<p class="lo-span"><span class="seg" role="group" aria-label="The time looked at">${LOG_SPANS.map(opt).join('')}</span></p>` +
      `<dl class="s-stats">${[[count('up'), 'exercises rising'], [count('flat'), 'flat'], [count('stall'), 'stalled', true], [count('down'), 'falling', true], [count('new') + count('back'), 'new or resumed']].map(([n, l, warn]) => `<div${n && warn ? ' class="warn"' : ''}><dt>${n}</dt><dd>${l}</dd></div>`).join('')}</dl>` +
      `<ul class="lo-facts">${facts}</ul></div>`;
  }

  // ---- muscles: each with its verdict and its change; the starred ones lead; a click opens its history ----
  // A muscle over the whole log, in two steps.
  // What the sessions say (raw): it starts at 1, and every session of an exercise that trains it
  // as a primary mover moves it by that exercise's step from its session before (its estimated
  // maximum now over the one then), counted by the exercise's share of the muscle's sets in the
  // LOG_SHARE weeks up to the session. A first session, and one after a longer break than that,
  // has nothing to step from and leaves it where it is.
  // What the muscle is taken to be (v): strength is not gained or lost in a session, so the line
  // only follows the sessions over time. At each session it closes a part of its distance to
  // what the sessions say: the longer since the session before, the more of it, and far more
  // slowly downwards (LOG_LOSS weeks to close about two thirds) than upwards (LOG_GAIN weeks).
  const muscleLines = new Map();
  function muscleLine(m) {
    if (muscleLines.has(m)) return muscleLines.get(m);
    const runs = LOG.names.filter(n => n.id && EXERCISES[n.id].muscles[m] >= 1).flatMap(n => n.days.map((r, k) => ({ r, prev: n.days[k - 1] }))).sort((a, b) => a.r.ses.at - b.r.ses.at);
    const items = []; let raw = 1;
    runs.forEach(({ r, prev }, i) => {
      const from = r.ses.at - LOG_SHARE * WEEK_MS;
      if (prev && prev.est > 0 && prev.ses.at >= from) {
        let own = 0, all = 0;
        for (let k = i; k >= 0 && runs[k].r.ses.at >= from; k--) { all += runs[k].r.sets.length; if (runs[k].r.n === r.n) own += runs[k].r.sets.length; }
        raw *= (r.est / prev.est) ** (own / all);
      }
      const last = items[items.length - 1];
      if (last && last.ses === r.ses) { last.raw = raw; last.runs.push(r); } else items.push({ ses: r.ses, at: r.ses.at, raw, runs: [r] });
    });
    items.forEach((x, i) => {
      const was = items[i - 1];
      x.v = !was ? x.raw : was.v + (x.raw - was.v) * (1 - Math.exp(-(x.at - was.at) / WEEK_MS / (x.raw >= was.v ? LOG_GAIN : LOG_LOSS)));
    });
    muscleLines.set(m, items);
    return items;
  }
  // the two sets an exercise's change is shown by: the best of the session it starts from, with its day, and of its last
  const movedSets = x => `<span class="lx-sets fig">${x.then ? `${bestSet(x.then)}<small>${date(x.then.ses.at)}</small><u>→</u><b>${bestSet(x.now)}</b>${setGain(x.now, x.then)}` : `<b>${bestSet(x.now)}</b>`}</span>`;
  // (every value of its chart is set against where the muscle stood when the time looked at began: r.then)
  function muscleOpen(r, L) {
    const line = muscleLine(r.m), base = r.then, pc = v => (Math.abs(v) < 0.005 ? '0%' : signed(v)), when = date(base.at, { year: true });
    const items = line.map(x => ({ at: x.at, v: x.v / base.v - 1, raw: x.raw / base.v - 1,
      tip: `<b>${date(x.at, { wd: true, year: true })}</b><span>${x === base ? 'Where the time looked at begins' : `${pc(x.v / base.v - 1)} against ${when}`}</span>` +
        `<span>This session alone: ${pc(x.raw / base.v - 1)}</span>${x.runs.map(run => `<span>${esc(run.n.name)}: ${runText(run)}</span>`).join('')}` }));
    const own = r.own.map(x => `<li><span class="lm-ex">${esc(x.n.name)}</span>${mark(x.verdict)}<b class="fig">${x.change == null ? '' : signed(x.change)}</b>${movedSets(x)}</li>`).join('');
    return `<div class="lx-open lm-open"><p class="lx-what">Estimated strength: ${r.change == null ? `not trained ${L.text}` : `<b class="fig">${pc(r.change)}</b> ${L.text}`}. ` +
      `Every value is set against where the muscle stood on ${when}. Drag the line or scroll sideways for earlier.</p>` +
      plotOf('m:' + r.m, items, { label: pc, from: L.from, dots: true }) +
      (own ? `<ul class="lm-list">${own}</ul>` : `<p class="lx-more">None of its exercises was done ${L.text}.</p>`) + '</div>';
  }
  // The bars run to LOG_TOP; a larger change fills its side.
  function logMuscles(L) {
    const rows = [...L.muscles].sort((a, b) => stars.has(b.m) - stars.has(a.m) || (b.change != null) - (a.change != null) || (b.change ?? 0) - (a.change ?? 0));
    const top = Math.min(LOG_TOP, Math.max(0.1, ...rows.map(r => Math.abs(r.change ?? 0)))), w = c => (Math.min(1, Math.abs(c) / top) * 50).toFixed(1) + '%';
    const known = rows.filter(r => r.change != null), count = v => known.filter(r => r.verdict === v).length;
    const lastStar = stars.size < KEYS.length ? rows.filter(r => stars.has(r.m)).pop() : null;
    const hasLine = m => LOG.names.some(n => n.id && EXERCISES[n.id].muscles[m] >= 1);   // only a muscle with a history opens
    const none = rows.filter(r => r.change == null && !stars.has(r.m));   // not measured in this time: one line for them all
    const html = rows.filter(r => !none.includes(r)).map(r => {
      const c = r.change;
      const has = hasLine(r.m), open = has && state.logMus === r.m;
      return `<${has ? 'button' : 'div'} class="lm-row${stars.has(r.m) ? ' starred' : ''}${r === lastStar && !open ? ' lm-last' : ''}${open ? ' open' : ''}"${has ? ` data-lmus="${r.m}" aria-expanded="${open}"` : ''}><span class="lm-name">${stars.has(r.m) ? STAR : ''}${MUSCLES[r.m].name}</span>` +
        `<span class="lm-v">${c == null ? '' : mark(r.verdict)}</span>` +
        `<div class="lm-bar">${c == null ? '' : `<i class="${r.verdict}" style="${c >= 0 ? 'left' : 'right'}:50%;width:${w(c)}"></i>`}</div>` +
        `<span class="lm-val fig">${c == null ? '–' : signed(c)}</span>` +
        `<span class="lm-from">${r.own.map(x => esc(x.n.name)).join(', ')}</span></${has ? 'button' : 'div'}>` + (open ? muscleOpen(r, L) : '');
    }).join('');
    const lost = !none.length ? '' : `<p class="lm-none">Not measured in this time: ${none.map(r => (hasLine(r.m) ? `<button data-lmus="${r.m}" aria-expanded="${state.logMus === r.m}">${MUSCLES[r.m].name.toLowerCase()}</button>` : MUSCLES[r.m].name.toLowerCase())).join(', ')}.</p>` +
      none.filter(r => hasLine(r.m) && state.logMus === r.m).map(r => muscleOpen(r, L)).join('');
    const take = howOf('mus', `Change in estimated strength ${L.text}: of ${known.length} measured ${plural(known.length, 'muscle', 'muscles')}, ${count('up')} ${plural(count('up'), 'is', 'are')} rising, ${count('flat')} flat and ${count('down')} falling. A click on a muscle opens its history.`,
      `A muscle is read from the exercises that train it as a primary mover, each counting by its share of the muscle’s sets; they are named beside it. Its line follows the sessions over weeks, not at once, and more slowly down than up: strength is not gained or lost in a session. In its history, the faint line is what each session alone says. It stands in for growth: nothing here measures size.`);
    return `<div class="sec">${secHead('Muscles', take)}<div class="lm">${html}${lost}</div></div>`;
  }

  // ---- exercises: one row each, with its verdict, its change and the two sets it is read from; a click opens the whole of it ----
  // Values over time as a line: items of { at, v, tip } and, for a second, faint line, raw.
  // The values run between round ticks. LOG_VIEW weeks fill the width, with the last session at
  // the right edge; what lies before is reached by moving the line sideways (it scrolls, and a
  // mouse can drag it). Every month is named under it and ruled off; the time looked at is a band
  // behind it, and the day a program was started is a line with its name. A pointer anywhere on it marks the session nearest to it and says what it is
  // (plotAt); the items wait for that in "plots", by the plot's key.
  const plots = new Map();
  function ticksOf(lo, hi) {
    const span = hi - lo || Math.abs(hi) || 1, rough = span / 4, mag = 10 ** Math.floor(Math.log10(rough)), step = [1, 2, 2.5, 5, 10].map(k => k * mag).find(k => k >= rough);
    const out = [];
    for (let v = Math.floor(lo / step + 1e-9) * step; out.length < 12; v += step) { out.push(+v.toFixed(10)); if (v >= hi - step * 1e-9) break; }
    return out.length > 1 ? out : [out[0], +(out[0] + step).toFixed(10)];
  }
  function plotOf(key, items, { label, from = null, dots = false }) {
    const t1 = items[items.length - 1].at, t0 = new Date(Math.min(items[0].at, t1 - LOG_VIEW * WEEK_MS)), span = t1 - t0, all = items.flatMap(x => (x.raw == null ? [x.v] : [x.v, x.raw]));
    const ticks = ticksOf(Math.min(...all), Math.max(...all)), lo = ticks[0], hi = ticks[ticks.length - 1];
    const X = at => (at - t0) / span, Y = v => 1 - (v - lo) / (hi - lo), pct = f => (f * 100).toFixed(3) + '%';
    const pts = items.map(x => [X(x.at), Y(x.v)]);
    plots.set(key, { items, pts });
    let months = '', names = '';
    for (let d = new Date(t0.getFullYear(), t0.getMonth() + 1, 1); d <= t1; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      months += `<i class="lp-month" style="left:${pct(X(d))}"></i>`;
      names += `<span style="left:${pct(X(d))}">${d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}</span>`;
    }
    const band = (from && from > t0 && from < t1 ? `<i class="lp-band" style="left:${pct(X(from))}"></i>` : '') +
      LOG.programs.filter(e => e.at > t0 && e.at <= t1).map(e => `<i class="lp-prog${t1 - e.at < LOG_VIEW * WEEK_MS / 3 ? ' left' : ''}" style="left:${pct(X(e.at))}"><span>${esc(progName(e))}</span></i>`).join('');
    return `<div class="lp" data-plot="${attr(key)}"><div class="lp-y">${ticks.map(v => `<span style="top:${pct(Y(v))}">${label(v)}</span>`).join('')}</div>` +
      `<div class="lp-scroll"><div class="lp-wide" style="width:${(span / (LOG_VIEW * WEEK_MS) * 100).toFixed(1)}%">` +
      `<div class="lp-area">${band}${months}${ticks.map(v => `<i class="lp-grid${v === 0 ? ' zero' : ''}" style="top:${pct(Y(v))}"></i>`).join('')}` +
      (items.length > 1 ? (items[0].raw == null ? '' : `<span class="lp-raw">${lineOf(items.map(x => [X(x.at), Y(x.raw)]))}</span>`) + lineOf(pts) : '') +
      (dots || items.length === 1 ? pts.map(([x, y]) => `<i class="lp-dot" style="left:${pct(x)};top:${pct(y)}"></i>`).join('') : '') +
      `<i class="lp-cross" hidden></i><i class="lp-at" hidden></i></div><div class="lp-x">${names}</div></div></div></div>`;
  }
  // the session of a plot that is nearest to the pointer: a line and a mark on it, and what it is in a tag
  let plotOn = null;
  function plotAt(e) {
    const area = e.target.closest ? e.target.closest('.lp-area') : null, plot = area && plots.get(area.closest('.lp').dataset.plot);
    if (!plot) return plotOff();
    const box = area.getBoundingClientRect(), f = (e.clientX - box.left) / box.width;
    const k = plot.pts.reduce((best, p, i) => (Math.abs(p[0] - f) < Math.abs(plot.pts[best][0] - f) ? i : best), 0);
    if (plotOn && plotOn !== area) plotOff();
    plotOn = area;
    const cross = area.querySelector('.lp-cross'), at = area.querySelector('.lp-at');
    cross.hidden = at.hidden = false;
    cross.style.left = at.style.left = (plot.pts[k][0] * 100).toFixed(2) + '%'; at.style.top = (plot.pts[k][1] * 100).toFixed(2) + '%';
    showTip(plot.items[k].tip, e);
    return true;
  }
  function plotOff() {
    if (plotOn) { plotOn.querySelectorAll('.lp-cross, .lp-at').forEach(el => { el.hidden = true; }); plotOn = null; hideTip(); }
    return false;
  }
  function logChart(n, from) {
    const days = n.days, last = days[days.length - 1], best = days.reduce((a, r) => (r.val >= a.val ? r : a));
    const items = days.map(r => ({ at: r.ses.at, v: r.val, tip: `<b>${date(r.ses.at, { wd: true, year: true })}</b><span>${runText(r)}</span>${n.byReps ? '' : `<span>Estimated maximum ${fmt(r.val)} kg</span>`}` }));
    const list = days.map((r, k) => `<li><span class="lx-when">${date(r.ses.at, { year: true })}</span><span class="fig">${runHtml(r)}${runGain(r, days[k - 1])}</span><span class="lx-est fig">${n.byReps ? '' : fmt(r.val) + ' kg'}</span></li>`).slice(-10).reverse().join('');
    return `<div class="lx-open"><p class="lx-what">${n.byReps ? 'Most reps in a set' : 'Estimated maximum'}: <b class="fig">${valOf(n, last.val)}</b> now, ` +
      (best === last ? 'the highest in the log.' : `<b class="fig">${valOf(n, best.val)}</b> at its highest, on ${date(best.ses.at, { year: true })}.`) + ' The line shows the last three months: drag it or scroll sideways for earlier.</p>' +
      plotOf('x:' + n.i, items, { label: v => valOf(n, v), from, dots: true }) +
      `<ul class="lx-list">${list}</ul>${days.length > 10 ? `<p class="lx-more">The last 10 of ${days.length} sessions. Every session is a point on the line.</p>` : ''}</div>`;
  }
  // The day of the plan that is trained next: today's until its session is over by the clock (the
  // hour the person trains and the length the plan works out for the day), else the first after it.
  function nextDay() {
    const t = new Date(), d0 = (t.getDay() + 6) % 7, hour = t.getHours() + t.getMinutes() / 60;
    for (let k = 0; k < 8; k++) { const d = (d0 + k) % 7; if (P.days[d] && (k || hour < WORKOUT_HOUR + daySeconds(d) / 3600)) return { d, today: !k }; }
    return null;
  }
  function logExercises(L) {
    // one day's exercises only, in its order: the day that is trained next (it moves on with the days), or one that was chosen
    const next = nextDay(), d = state.logDay === 'next' ? next?.d : P.days[state.logDay] ? state.logDay : null;
    const only = d == null ? null : { d, next: !!next && next.d === d, today: !!next && next.d === d && next.today };
    const planned = [...new Set((only ? [P.days[only.d]] : P.days).flatMap(day => (day ? day.exercises.map(e => e.id) : [])))];
    const recent = (a, b) => b.n.days[b.n.days.length - 1].ses.at - a.n.days[a.n.days.length - 1].ses.at;
    const found = planned.map(id => L.moves.filter(x => x.n.id === id).sort(recent)[0] || id), first = found.filter(x => x.n);
    const rest = only ? [] : L.moves.filter(x => !first.includes(x)).sort(recent);
    const row = x => {
      const n = x.n, days = n.days, last = days[days.length - 1], open = state.logEx === n.i, line = x.line || [];
      const y = spread(line.map(r => r.val)), pts = line.map((r, k) => [line.length > 1 ? k / (line.length - 1) : 1, y(r.val)]);
      return `<button class="lx-row${open ? ' open' : ''}${x.verdict === 'out' ? ' out' : ''}" data-lex="${n.i}" aria-expanded="${open}"><span class="lx-name">${esc(n.name)}<small>${days.length} ${plural(days.length, 'session', 'sessions')}, last on ${date(last.ses.at)}${x.verdict === 'stall' ? `<em>same best set for ${x.stall} sessions</em>` : ''}</small></span>` +
        `<span class="lx-spark">${line.length > 1 ? lineOf(pts) + `<i style="left:100%;top:${(pts[pts.length - 1][1] * 100).toFixed(1)}%"></i>` : ''}</span>` +
        `<span class="lx-v">${x.verdict === 'out' ? '<span class="lv">Not done in this time</span>' : mark(x.verdict)}${x.change == null ? '' : `<b class="fig">${signed(x.change)}</b>`}</span>` +
        `${movedSets({ ...x, now: x.now || last })}</button>` + (open ? logChart(n, L.from) : '');
    };
    const none = id => `<p class="lx-row out"><span class="lx-name">${esc(EXERCISES[id].name)}<small>No sets in the log</small></span></p>`;
    const days = P.days.map((day, k) => k).filter(k => P.days[k]), isNext = k => !!next && next.d === k;
    const pick = !days.length ? '' : `<span class="seg lx-pick" role="group" aria-label="The exercises listed">` +
      [['', 'Whole program', !only, ''], ...days.map(k => [isNext(k) ? 'next' : k, isNext(k) ? `${next.today ? 'Today' : 'Next'}: ${DAYS[k]}` : DAYS[k], only?.d === k, `${DAY_NAMES[k]}: ${dayName(k)}`])]
        .map(([v, label, on, tip]) => `<button class="${on ? 'on' : ''}" data-lday="${v}" aria-pressed="${on}"${tip ? ` title="${attr(tip)}"` : ''}>${label}</button>`).join('') + '</span>';
    const take = howOf('ex', (only ? `Only the exercises of “${esc(dayName(only.d))}”, ${only.today ? 'the day of the program that is trained today' : only.next ? `the day of the program that is trained next, on ${DAY_NAMES[only.d]}` : `the program’s ${DAY_NAMES[only.d]}`}, in its order. ` : '') +
      `How each exercise moved ${L.text}: its change, and its best set then and now.`,
      `The change is read from the estimated maximum of an exercise’s best sets, weight × (1 + reps ÷ 30): the average of its last two sessions against the average of the two it starts from, or one against one when there are fewer than four. The two sets shown are the best of the later session of each pair. Within ${fmt(LOG_FLAT * 100)}% either way it is flat. ` +
      `“Stalled” has had the same best set for ${LOG_STALL} sessions or more in a row. “New” has too few sessions to compare; “Resumed” is set against its last session before a long break. Green is what was added. Red, with a mark that says why, is above the program’s reps or sets; only sessions of the program trained now are marked.`);
    return `<div class="sec">${secHead('Exercises', take, pick)}<div class="lx">${(only ? found : first).map(x => (x.n ? row(x) : none(x))).join('')}${state.logOld ? rest.map(row).join('') : ''}</div>` +
      (rest.length ? `<p class="v-more"><button class="btn" data-lold aria-expanded="${state.logOld}">${state.logOld ? 'Hide the others' : `Show ${rest.length} more, not in this plan`}` +
        `<svg class="chev" width="10" height="6" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4"/></svg></button></p>` : '') + '</div>';
  }

  // ---- sessions: newest first, one line each; a click opens its exercises ----
  // A session is one of the plan's days when most of the two's exercises are shared; the plan's
  // own numbers for that day then stand beside what was done.
  function planDay(ses) {
    const ids = new Set(ses.runs.map(r => r.n.id).filter(Boolean)), plan = ses.prog && planOf(ses.prog);
    let best = null, share = 0;
    for (const day of plan ? plan.days : []) {
      if (!day) continue;
      const own = new Set(day.exercises.map(e => e.id)), both = [...own].filter(id => ids.has(id)).length, s = both / (own.size + ids.size - both);
      if (s > share) { share = s; best = day; }
    }
    return share >= LOG_MATCH ? best : null;
  }
  // An exercise of an open session, against the time before it: what it added, the sets of that
  // time, its value (estimated maximum, or most reps), the change of its estimated maximum, and
  // whether that is the highest the log had seen by then.
  function sesRun(r) {
    const days = r.n.days, k = days.indexOf(r), prev = days[k - 1], top = Math.max(0, ...days.slice(0, k).map(x => x.est));
    const change = prev && prev.est > 0 ? r.est / prev.est - 1 : null;
    return `<li><span class="ls-name">${esc(r.n.name)}${r.joined ? '<small>in turn with the one above</small>' : ''}</span>` +
      `<span class="ls-sets fig">${runHtml(r)}${runGain(r, prev)}<small>${prev ? `Before, on ${date(prev.ses.at)}: ${runText(prev)}` : 'First time in the log'}</small></span>` +
      `<span class="ls-est fig">${valOf(r.n, r.val)}<small>${r.n.byReps ? 'most reps' : 'est. maximum'}</small></span>` +
      `<span class="ls-move">${change == null ? '' : `<span class="lv ${verdictOf(change)}"><i></i><b class="fig">${signed(change)}</b></span>`}${prev && r.est > top ? '<small class="top">highest so far</small>' : ''}</span></li>`;
  }
  // how a session went: its exercises that went up, stayed flat and went down against the time before
  function sesMoves(ses) {
    const c = { up: 0, flat: 0, down: 0 };
    for (const r of ses.runs) { const prev = r.n.days[r.n.days.indexOf(r) - 1]; if (prev && prev.est > 0) c[verdictOf(r.est / prev.est - 1)]++; }
    const said = ['up', 'flat', 'down'].filter(v => c[v]);
    return `<span class="ls-res" title="${said.length ? `Its exercises against the time before: ${listOf(said.map(v => `${c[v]} ${v}`))}` : ''}">${said.map(v => `<span class="lv ${v}"><i></i>${c[v]} ${v}</span>`).join('')}</span>`;
  }
  function logSessions() {
    const all = LOG.sessions, shown = all.slice(-state.logMore).reverse();
    const rows = shown.map(ses => {
      const d = planDay(ses), open = state.logSes === ses.i, before = all[ses.i - 1];
      const plan = (text, title) => (d ? `<small title="${title}">plan ${text()}</small>` : '');
      return `<button class="ls-row${open ? ' open' : ''}" data-lses="${ses.i}" aria-expanded="${open}"><span class="ls-when">${date(ses.at, { wd: true, year: true })}</span>` +
        `<span class="ls-day">${d ? esc(d.name) : ''}</span>${sesMoves(ses)}` +
        `<span class="ls-n fig">${ses.secs == null ? '–' : length(ses.secs)}${ses.secs == null ? '' : plan(() => length(listSeconds(d.exercises)), 'The length the plan works out for this day')}</span>` +
        `<span class="ls-n fig">${ses.sets.length} sets${plan(() => fmt(d.exercises.reduce((a, e) => a + e.sets, 0)), 'The sets the plan has for this day')}</span>` +
        `<span class="ls-n fig">${ses.gap == null ? '–' : clock(ses.gap)}<small>set to set</small></span></button>` +
        (open ? `<ul class="ls-open">${ses.runs.map(sesRun).join('')}</ul>` : '') +
        (ses.prog && (!before || before.prog !== ses.prog) ? `<p class="ls-start"><b>${esc(progName(ses.prog))}</b> started on ${date(ses.prog.at, { year: true })}${before ? '' : ', before the first session in the log'}</p>` : '');
    }).join('');
    const last = all[all.length - 1].prog, mine = last ? all.filter(s => s.prog === last).length : 0;
    const take = howOf('ses', `${all.length} sessions, from ${date(all[0].at, { year: true })} to ${date(LOG.last, { year: true })}` +
      (last ? `; the last ${mine === 1 ? 'one belongs' : `${mine} belong`} to “${esc(progName(last))}”` : '') + '. A click opens a session.',
      `Beside a session stands how many of its exercises went up, stayed flat and went down against the time before. Its length runs from its first set to its last; “set to set” is the usual time from one set of an exercise to the next, the set itself included. ` +
      `A session that is a day of its program is named after it, with what the plan has for that day. An open session sets each exercise against the time before it: what was added, the sets of that time, and how far its estimated maximum moved. A line marks where a program was started.`);
    return `<div class="sec">${secHead('Sessions', take)}<div class="ls">${rows}</div>` +
      (all.length > shown.length ? `<p class="v-more"><button class="btn" data-lmore>Show older sessions</button></p>` : '') +
      `<p class="log-from">${esc(LOG.from)}. The log is read as it is: nothing in it can be changed here.</p></div>`;
  }
  function renderLog() {
    const el = $('log'), moved = new Map([...el.querySelectorAll('.lp')].map(lp => { const sc = lp.querySelector('.lp-scroll'); return [lp.dataset.plot, sc.scrollWidth - sc.scrollLeft]; }));
    readLimits(); plots.clear(); plotOn = null;
    const L = logMoves();
    el.innerHTML = logTop(L) + logMuscles(L) + logExercises(L) + logSessions();
    el.querySelectorAll('.lp').forEach(lp => { const sc = lp.querySelector('.lp-scroll'); sc.scrollLeft = sc.scrollWidth - (moved.get(lp.dataset.plot) ?? 0); });   // a line stays where it was moved to; a new one stands at its end
  }

  function render() {
    page.classList.toggle('logging', isLog()); $('log').hidden = !isLog();
    if (isLog()) { renderBar(); renderDays(); return renderLog(); }
    renderBar(); renderDays(); renderSummary(); renderLegend(); paintBody(); renderSide();
    renderMuscle(); renderNotes(); renderVolume(); renderRecovery();
  }

  function setProgram(id) {
    state.program = id; P = PROGRAMS.find(p => p.id === id); A = analyze(P);
    state.pinEx = state.hoverEx = state.peek = state.ask = null; state.before = false; addText = '';
    hideExport();
    render();
  }

  // ---- wiring ----
  const sel = $('program'), page = $('page');
  const fillSelect = () => { sel.innerHTML = PROGRAMS.map(p => `<option value="${attr(p.id)}">${esc(p.name)}</option>`).join(''); sel.value = state.program; };
  fillSelect();
  // The chosen program is kept in the address, so a reload opens it again, and in the browser, for
  // an address that does not name one.
  function choose(id) {
    sel.value = id; setProgram(id);
    try { localStorage.setItem('wo-program', id); } catch {}
    try { const u = new URL(location.href); u.searchParams.set('program', id); history.replaceState(null, '', u); } catch {}
  }
  sel.addEventListener('change', () => choose(sel.value));
  $('export').addEventListener('click', exportWeek);

  // ================= changing the program and the person on the page =================
  // The programs as they are written in a file: an exercise by its id, or with its own values for the day.
  const rawEx = e => { const own = Object.fromEntries(Object.entries(e.src).filter(([, v]) => v != null)); return Object.keys(own).length > 1 ? own : e.id; };
  // (a note on a program, a day or an exercise is not shown on the page; it is carried along and written back)
  const noted = o => (o.note ? { note: o.note } : {});
  const rawProgram = p => ({ id: p.id, name: p.name, ...noted(p), days: p.days.map(day => day && { name: day.name, ...noted(day), exercises: day.exercises.map(rawEx) }) });
  const made = raw => ({ id: raw.id, name: raw.name, ...noted(raw), days: raw.days.map(day => day && { name: day.name, ...noted(day), exercises: day.exercises.map(e => entry(typeof e === 'string' ? { id: e } : { ...e })) }) });
  // Kept in this browser, with what the file's programs were when the first change was made; or sent to the server.
  function saveList() { if (SERVER) return void saveUser(); kept = { base: kept ? kept.base : FILE_MARK, list: PROGRAMS.map(rawProgram) }; keep('wo-programs', kept); }

  // ---- saving to the server ----
  // What the person has changed, as it is written into user.json: who they are, their own sets,
  // reps and rest by exercise, the muscles they starred, and their programs.
  let personNext = null;   // the person as just set on the page, until the page has started again with it
  function userData() {
    const was = USER.exercises || {}, exercises = {};
    for (const id of new Set([...Object.keys(was), ...Object.keys(edits), ...Object.keys(rests)])) {
      const e = { ...(Number.isFinite(edits[id]?.sets) ? { sets: edits[id].sets } : {}), ...(typeof edits[id]?.reps === 'string' ? { reps: edits[id].reps } : {}),
        ...(Number.isFinite(rests[id]) ? { rest: rests[id] } : {}), ...noted(was[id] || {}) };
      if (Object.keys(e).length) exercises[id] = e;
    }
    const person = personNext || USER.person;
    return { ...noted(USER), ...(typeof USER.id === 'string' ? { id: USER.id } : {}), ...(person ? { person } : {}), exercises, stars: [...stars], programs: PROGRAMS.map(rawProgram) };
  }
  // Every change is sent a moment after it is made, so a run of changes goes as one. The server
  // asks for the PIN when this device has not given it: a pop-up takes it and the save goes again.
  // Until a save has gone through, a line in the head of the page says that it has not.
  const SEND = { 'Content-Type': 'application/json', 'X-Workout-Overview': '1' };
  let saveTimer = null, unsaved = false, waiting = [];
  function saveUser(now) {
    if (SAVED.broken) return Promise.resolve();   // a user.json that cannot be read is left as it is
    unsaved = true; clearTimeout(saveTimer);
    return new Promise(done => { waiting.push(done); saveTimer = setTimeout(sendSave, now ? 0 : 400); });
  }
  async function sendSave() {
    clearTimeout(saveTimer);
    let r = null;
    try { r = await fetch('api/user', { method: 'PUT', headers: { ...SEND, 'X-Version': SAVED.version || '' }, body: JSON.stringify(userData()) }); } catch {}
    if (!r) return saveNote('The server cannot be reached. Your changes are not saved.', 'Try again', sendSave);
    if (r.status === 401) {
      const j = await r.json().catch(() => ({}));
      SAVED.pin = !!j.pin; SAVED.local = !!j.local;
      saveNote('Not saved yet.', SAVED.pin ? 'Enter the PIN' : 'Set a PIN', askPin);
      return askPin();
    }
    // the file is not the one this page was loaded with: it was changed on another device or by hand
    if (r.status === 409) return saveNote('user.json was changed somewhere else since this page was loaded. Your last change here is not saved.', 'Load it again', () => { unsaved = false; location.reload(); });
    if (!r.ok) return saveNote('The server did not take the changes. They are not saved.', 'Try again', sendSave);
    SAVED.version = (await r.json().catch(() => ({}))).version || '';
    unsaved = false; saveNote();
    waiting.splice(0).forEach(done => done());
  }
  let saveAct = null;
  function saveNote(text, act, run) {
    const el = $('save');
    el.hidden = !text; saveAct = run || null;
    el.innerHTML = text ? `<span>${text}</span>${act ? `<button>${act}</button>` : ''}` : '';
  }
  if (SERVER) {
    $('save').addEventListener('click', e => { if (e.target.closest('button')) saveAct?.(); });
    addEventListener('beforeunload', e => { if (unsaved) { e.preventDefault(); e.returnValue = ''; } });
  }

  // The PIN's pop-up. A device gives the PIN once and the server remembers it. When no PIN is set
  // yet, the first one is chosen here, which the server allows only on the computer it runs on.
  const pinBox = $('pin'), pinA = $('pin-a'), pinB = $('pin-b');
  const pinSay = text => { $('pin-err').textContent = text || ''; };
  function askPin() {
    if (!pinBox || pinBox.open) return;
    const set = !SAVED.pin, can = SAVED.pin || SAVED.local;
    $('pin-title').textContent = set ? 'Choose a PIN' : 'Enter the PIN';
    $('pin-text').textContent = !can ? 'No PIN is set yet. Choose one on the computer that runs the server, then try here again.'
      : set ? 'Changes are saved to a file on this computer. The PIN keeps other devices on your network from changing it. At least 6 digits.'
      : 'This device has not given the PIN yet. It is asked for once, then remembered for 30 days.';
    pinA.hidden = !can; pinB.hidden = !can || !set; pinA.value = pinB.value = ''; pinSay('');
    pinA.placeholder = set ? 'New PIN' : 'PIN'; pinA.autocomplete = set ? 'new-password' : 'current-password';
    $('pin-ok').textContent = !can ? 'Close' : set ? 'Set the PIN' : 'Save';
    $('pin-cancel').hidden = !can;
    pinBox.showModal();
    if (can) pinA.focus();
  }
  const waitText = s => (s >= 90 ? `${Math.ceil(s / 60)} minutes` : `${s} seconds`);
  if (SERVER && pinBox) {
    $('pin-cancel').addEventListener('click', () => pinBox.close());
    $('pin-form').addEventListener('submit', async e => {
      e.preventDefault();
      const set = !SAVED.pin, a = pinA.value.trim();
      if (!(SAVED.pin || SAVED.local)) return pinBox.close();
      if (set && !/^\d{6,64}$/.test(a)) { pinSay('A PIN is 6 digits or more.'); return pinA.focus(); }
      if (set && a !== pinB.value.trim()) { pinSay('The two are not the same.'); return pinB.focus(); }
      $('pin-ok').disabled = true;
      let r = null;
      try { r = await fetch('api/pin', { method: 'POST', headers: SEND, body: JSON.stringify(set ? { set: a } : { pin: a }) }); } catch {}
      $('pin-ok').disabled = false;
      if (!r) return pinSay('The server cannot be reached.');
      const j = await r.json().catch(() => ({}));
      if (r.ok) { SAVED.pin = SAVED.signedIn = true; pinBox.close(); pinA.value = pinB.value = ''; return sendSave(); }
      pinSay(j.error === 'wait' ? `Too many wrong tries. Try again in ${waitText(j.wait)}.`
        : j.error === 'wrong' ? `That is not the PIN.${j.left ? ` ${j.left} more ${plural(j.left, 'try', 'tries')} before a wait.` : ''}`
        : j.error === 'unset' ? 'Choose the PIN on the computer that runs the server first.' : j.error === 'short' ? 'A PIN is 6 digits or more.' : 'That did not work.');
      pinA.value = ''; pinA.focus();
    });
  }
  // after a change to the program: keep it, work the week out again and draw the page
  function commit(hold) {
    if (!hold) state.pinEx = state.hoverEx = null;
    state.peek = state.ask = null;
    applyEdits(); saveList(); A = analyze(P); render();
  }
  const newId = name => {
    const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'program';
    let id = base;
    for (let n = 2; PROGRAMS.some(p => p.id === id); n++) id = `${base}-${n}`;
    return id;
  };
  const dayOf = d => (P.days[d] ||= { name: `${DAY_NAMES[d]} session`, exercises: [] });
  // the exercise at i leaves its superset, if it is in one: the other of the two is on its own again
  const unpair = (ex, i) => { if (ex[i].superset) join(ex[i], false); else if (ex[i + 1]?.superset) join(ex[i + 1], false); };
  function addProgram(p) {
    PROGRAMS.push(p); applyEdits(); saveList(); fillSelect(); choose(p.id);
    const name = $('ebar').querySelector('[data-pname]');
    name?.focus(); name?.select();
  }
  const reload = () => {   // the page is worked out from its data when it loads, so some changes start it again; it opens where it was
    try { const u = new URL(location.href); u.searchParams.set('program', state.program); u.searchParams.set('tab', state.tab); history.replaceState(null, '', u); } catch {}
    location.reload();
  };

  // The line that shows while the program can be changed: its name, a new one, a copy, and where the changes are kept.
  function renderBar() {
    const el = $('ebar'), btn = $('edit');
    btn.textContent = state.edit ? 'Done' : 'Edit'; btn.setAttribute('aria-pressed', state.edit); btn.classList.toggle('on', state.edit);
    el.hidden = !state.edit;
    if (!state.edit) return;
    el.innerHTML = `<label class="e-field"><span>Program name</span><input data-pname value="${attr(P.name)}" size="30" maxlength="60" autocomplete="off" spellcheck="false"></label>` +
      `<span class="e-acts"><button data-prog="new">New program</button><button data-prog="copy">Duplicate</button>` +
      (PROGRAMS.length > 1 ? ask('delete', 'Delete', `Delete “${esc(P.name)}”?`, 'Delete') : '') + `</span>` +
      `<span class="e-acts e-note">` + (SERVER ? `<span>Changes are saved to user.json at once.</span>` : kept ? `<span>Your changes are kept in this browser.</span><button data-prog="file" title="A user.js with the programs, the person and the sets as the page has them now. Put it beside index.html to keep them in a file.">Save as user.js</button>` +
        ask('discard', 'Discard changes', `Go back to the programs in ${FILE}?`, 'Go back') : `<span>Changes are kept in this browser.</span>`) + `</span>`;
  }

  // The person: sex, birth year and the hour they train. The profile, the goals and the recovery
  // times follow from them when the page loads, so a change starts the page again.
  function renderPerson() {
    const el = $('person'), sex = String(PERSON.sex || '').toLowerCase();
    el.hidden = !state.who; $('who').setAttribute('aria-expanded', state.who);
    if (!state.who) return;
    const opt = (v, text) => `<button data-sex="${v}" aria-pressed="${sex === v}"${sex === v ? ' class="on"' : ''}>${text}</button>`;
    el.innerHTML = `<span class="e-field"><span>Sex</span><span class="seg" role="group" aria-label="Sex">${opt('man', 'Man')}${opt('woman', 'Woman')}${opt('', 'Not given')}</span></span>` +
      `<label class="e-field"><span>Born</span><input data-born type="number" min="1900" max="${new Date().getFullYear()}" value="${PERSON.born ?? new Date().getFullYear() - AGE}"></label>` +
      `<label class="e-field"><span>Trains at</span><input data-hour type="number" min="0" max="23" value="${Math.floor(WORKOUT_HOUR)}"><span>:00</span></label>` +
      `<span class="e-acts"><button data-person="save">Save</button><button data-person="close">Cancel</button>${keptPerson ? `<button data-person="file">Use the one in ${FILE}</button>` : ''}</span>` +
      `<span class="e-note">${SERVER ? 'Saved to user.json.' : 'Kept in this browser.'} The goals and recovery times follow the age.</span>`;
  }
  function savePerson() {
    const el = $('person'), year = new Date().getFullYear(), born = Math.round(+el.querySelector('[data-born]').value), hour = Math.round(+el.querySelector('[data-hour]').value);
    const sex = el.querySelector('[data-sex].on')?.dataset.sex;
    if (!(born >= 1900 && born <= year)) return el.querySelector('[data-born]').focus();
    if (!(hour >= 0 && hour <= 23)) return el.querySelector('[data-hour]').focus();
    const next = { ...(sex ? { sex } : {}), born, workoutHour: hour };
    if (SERVER) { personNext = next; return void saveUser(true).then(reload); }   // the page starts again once the server has it
    keep('wo-person', next);
    reload();
  }

  // A user.js that holds what the page has now: the person, the programs, and the sets, reps and
  // rest that differ from the library's (the file's own, with what was set on the page over them).
  function userFile() {
    // a value as it is written in a file: single quotes, as in the example file, and bare keys where they can be
    const str = v => (/['\\\n\r\u2028\u2029]/.test(v) ? JSON.stringify(v) : `'${v}'`), key = k => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : str(k));
    const out = v => (v === null ? 'null' : Array.isArray(v) ? `[${v.map(out).join(', ')}]` : typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${key(k)}: ${out(x)}`).join(', ')} }` : typeof v === 'string' ? str(v) : String(v));
    const ex = {};
    for (const [id, o] of Object.entries(OWN.EXERCISES || {})) if (EXERCISES[id]) ex[id] = { ...o };
    for (const [id, o] of Object.entries(edits)) if (EXERCISES[id]) { if (Number.isFinite(o.sets)) (ex[id] ||= {}).sets = o.sets; if (typeof o.reps === 'string') (ex[id] ||= {}).reps = o.reps; }
    for (const [id, v] of Object.entries(rests)) if (EXERCISES[id] && Number.isFinite(v)) (ex[id] ||= {}).rest = v;
    return `// Your own data for Workout Overview, saved from the page on ${new Date().toISOString().slice(0, 10)}.\n` +
      `// It is laid over data.js when the page loads and is not part of the repository. See user.example.js.\n` +
      `window.WO_USER = (() => {\n` +
      `  // who the numbers are for: sex, birth year, and the hour of the day you train\n` +
      `  const PERSON = ${out(Object.fromEntries(['sex', 'born', 'age', 'workoutHour'].filter(k => PERSON[k] != null).map(k => [k, PERSON[k]])))};\n\n` +
      `  // your own sets, reps or rest (in seconds) for an exercise, where they differ from the library's\n` +
      `  const EXERCISES = {\n${Object.entries(ex).map(([id, o]) => `    ${key(id)}: ${out(o)},   // ${EXERCISES[id].name}\n`).join('')}  };\n\n` +
      `  // your programs: seven days from Monday, null for a rest day; exercises by their id in data.js\n` +
      `  const PROGRAMS = [\n${PROGRAMS.map(rawProgram).map(p => `    { id: ${out(p.id)}, name: ${out(p.name)}, days: [\n${p.days.map(d => `      ${d ? out(d) : 'null'},\n`).join('')}    ] },\n`).join('')}  ];\n\n` +
      `  return { PERSON, EXERCISES, PROGRAMS };\n})();\n`;
  }
  function saveFile() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([userFile()], { type: 'text/javascript' })); a.download = 'user.js';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  $('edit').addEventListener('click', () => {
    state.edit = !state.edit; state.ask = state.peek = null; addText = '';
    renderBar(); renderSide(); renderLegend(); paintBody();
  });
  $('who').addEventListener('click', () => { state.who = !state.who; renderPerson(); });

  page.addEventListener('click', e => {
    const t = e.target, d = state.tab;
    let el;
    if ((el = t.closest('[data-tab]'))) {
      state.tab = el.dataset.tab === 'week' ? 'week' : el.dataset.tab === 'log' ? 'log' : +el.dataset.tab;
      hideTip();
      state.pinEx = state.hoverEx = state.peek = state.ask = null; state.before = false; addText = '';
      return render();
    }
    // ---- the log ----
    // the mark on sets above the program says why; it does not open or close the row it is in
    if ((el = t.closest('[data-why]'))) { showTip(el.dataset.why, e); letGo = () => { hideTip(); letGo = null; }; return; }
    if ((el = t.closest('[data-lex]'))) { state.logEx = state.logEx === +el.dataset.lex ? null : +el.dataset.lex; hideTip(); return renderLog(); }
    if ((el = t.closest('[data-lmus]'))) { state.logMus = state.logMus === el.dataset.lmus ? null : el.dataset.lmus; hideTip(); return renderLog(); }
    if ((el = t.closest('[data-lses]'))) { state.logSes = state.logSes === +el.dataset.lses ? null : +el.dataset.lses; return renderLog(); }
    if ((el = t.closest('[data-lhow]'))) { state.logHow[el.dataset.lhow] = !state.logHow[el.dataset.lhow]; return renderLog(); }
    if (t.closest('[data-lold]')) { state.logOld = !state.logOld; return renderLog(); }
    if ((el = t.closest('[data-lday]'))) { const v = el.dataset.lday; state.logDay = v === 'next' ? v : v ? +v : false; try { localStorage.setItem('wo-log-day', v === 'next' || !v ? v : 'd' + v); } catch {} return renderLog(); }
    if ((el = t.closest('[data-lspan]'))) { state.logSpan = el.dataset.lspan; try { localStorage.setItem('wo-log-span', state.logSpan); } catch {} return renderLog(); }
    if (t.closest('[data-lmore]')) { state.logMore += 20; return renderLog(); }
    // ---- the person ----
    if ((el = t.closest('[data-sex]'))) return void $('person').querySelectorAll('[data-sex]').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); });
    if ((el = t.closest('[data-person]'))) {
      if (el.dataset.person === 'save') return savePerson();
      if (el.dataset.person === 'file') { keep('wo-person', null); return reload(); }
      state.who = false; renderPerson();
      return $('who').focus();
    }
    // ---- the file's programs have changed since the page's were made from them ----
    if ((el = t.closest('[data-stale]'))) {
      if (el.dataset.stale === 'file') { keep('wo-programs', null); return reload(); }
      kept.base = FILE_MARK; keep('wo-programs', kept);
      return void el.closest('.n-stale').remove();
    }
    // ---- changing the program ----
    if ((el = t.closest('[data-ask]'))) {   // a step that asks first, or its "Keep"
      state.ask = el.dataset.ask || null;
      renderBar(); renderSide();
      return void page.querySelector(state.ask ? `[data-yes="${state.ask}"]` : '[data-ask]')?.focus();
    }
    if ((el = t.closest('[data-yes]'))) {
      const what = el.dataset.yes;
      if (what === 'discard') { keep('wo-programs', null); return reload(); }
      if (what === 'rest' && P.days[d]) { P.days[d] = null; return commit(); }
      if (what === 'delete' && PROGRAMS.length > 1) {
        PROGRAMS.splice(PROGRAMS.indexOf(P), 1); saveList(); state.program = PROGRAMS[0].id; fillSelect();
        return choose(PROGRAMS[0].id);
      }
      return;
    }
    if ((el = t.closest('[data-prog]'))) {
      const what = el.dataset.prog;
      if (what === 'file') return saveFile();
      if (what === 'new') return addProgram({ id: newId('program'), name: 'New program', days: DAYS.map(() => null) });
      if (what === 'copy') { const name = `${P.name}, copy`; return addProgram(made({ ...rawProgram(P), id: newId(name), name })); }
      return;
    }
    if (state.edit && !isWeek()) {
      if ((el = t.closest('[data-pick]'))) {   // an exercise of the library, added to the day
        dayOf(d).exercises.push(entry({ id: el.dataset.pick }));
        addText = ''; commit();
        return $('side').querySelector('[data-add]')?.focus();
      }
      if ((el = t.closest('[data-copy]')) && !P.days[d]) {   // a rest day takes the session of another day
        const from = P.days[el.dataset.copy];
        P.days[d] = { name: from.name, exercises: from.exercises.map(x => entry({ ...x.src })) };
        return commit();
      }
      if ((el = t.closest('[data-del]')) && P.days[d]) {
        unpair(P.days[d].exercises, +el.dataset.del);
        P.days[d].exercises.splice(+el.dataset.del, 1);
        if (!P.days[d].exercises.length) P.days[d] = null;   // a day with nothing in it is a rest day
        return commit();
      }
      if ((el = t.closest('[data-shift]')) && state.pinEx) {   // the held exercise, one place up or down
        // (a superset moves as one, and past one as a whole)
        const ex = P.days[d].exercises, e = ex[state.pinEx.i], bl = blocksOf(ex), k = bl.findIndex(b => b.includes(e)), to = k + +el.dataset.shift;
        if (to < 0 || to >= bl.length) return;
        [bl[k], bl[to]] = [bl[to], bl[k]]; P.days[d].exercises = bl.flat(); state.pinEx = { d, i: P.days[d].exercises.indexOf(e) }; commit(true);
        const again = $('side').querySelector(`[data-shift="${el.dataset.shift}"]`);
        return void (again?.disabled ? $('side').querySelector('[data-shift]:not([disabled])') : again)?.focus();
      }
      if ((el = t.closest('[data-to]')) && state.pinEx) {   // the held exercise, to another day
        unpair(P.days[d].exercises, state.pinEx.i);
        const [moved] = P.days[d].exercises.splice(state.pinEx.i, 1);
        if (!P.days[d].exercises.length) P.days[d] = null;
        dayOf(+el.dataset.to).exercises.push(moved);
        return commit();
      }
      if ((el = t.closest('[data-join]')) && state.pinEx) {   // the held exercise, as a superset with the one above or below it, or on its own again
        const ex = P.days[d].exercises, i = state.pinEx.i, how = el.dataset.join;
        if (how === 'off') unpair(ex, i); else join(ex[how === 'up' ? i : i + 1], true);
        commit(true);
        return void $('side').querySelector('[data-join]')?.focus();
      }
    }
    if ((el = t.closest('[data-when]'))) {
      state.before = el.dataset.when === 'before';
      showMoment();
      return $('legend').querySelector(`[data-when="${el.dataset.when}"]`).focus();
    }
    if ((el = t.closest('[data-edit]')) && state.pinEx) {   // Reset: the held exercise's sets, reps and rest go back to the data's
      const e = exOf(state.pinEx);
      delete edits[e.id]; delete rests[e.id];
      keepRests();
      saveEdits(); render();
      return $('side').querySelector('[data-sets="1"]')?.focus();
    }
    if ((el = t.closest('[data-sets]')) && state.pinEx) {   // the sets of the exercise that is held
      const e = exOf(state.pinEx), step = el.dataset.sets;
      (edits[e.id] ||= {}).sets = Math.max(1, Math.min(12, (step > 0 ? Math.floor(e.sets) : Math.ceil(e.sets)) + +step));
      saveEdits(); render();
      return $('side').querySelector(`[data-sets="${step}"]`)?.focus();
    }
    if ((el = t.closest('[data-rest]')) && state.pinEx) {   // the rest time of the exercise that is held
      const e = exOf(state.pinEx), step = el.dataset.rest;
      rests[e.id] = Math.max(0, Math.min(600, restOf(e) + +step));
      keepRests();
      renderSummary(); renderSide(); renderNotes();
      return $('side').querySelector(`[data-rest="${step}"]`)?.focus();
    }
    if ((el = t.closest('[data-load]'))) {   // a part of the week's load bar: a tap shows its tag, which stays until the page is touched somewhere else
      showTip(loadTip(el.dataset.load), e);
      if (TOUCH) letGo = () => { hideTip(); letGo = null; };
      return;
    }
    if ((el = t.closest('[data-star]'))) return toggleStar(el.dataset.star);   // before the row it sits in, which opens the muscle
    if (t.closest('[data-close]')) return select(null);
    if ((el = t.closest('[data-part]'))) return selectPart(el.dataset.part === 'all' ? state.part : el.dataset.part);   // in the muscle's sheet: one of its parts, or the whole muscle again
    if (t.classList.contains('bm')) {
      const m = t.dataset.m;
      if (m !== state.muscle) return select(m);
      return partsOf(m) && t.dataset.p ? selectPart(t.dataset.p) : select(null);   // one of its parts; a muscle without parts is let go
    }
    if (state.muscle && t.closest('.figs')) return select(null);   // a click beside the muscles lets go of the selected one
    if ((el = t.closest('[data-vol]'))) {   // the chart of weekly sets: the rows of the muscles' parts, opened or folded away
      volOpen = !volOpen;
      try { localStorage.setItem('wo-vol-parts', volOpen ? 'open' : 'shut'); } catch {}
      renderVolume();
      return void $('volume').querySelector('[data-vol]')?.focus({ preventScroll: true });
    }
    if ((el = t.closest('[data-vpart]'))) {   // a part's row in the chart of weekly sets: its muscle is selected, and the part in it
      const same = el.dataset.muscle === state.muscle && el.dataset.vpart === state.part;
      if (el.dataset.muscle !== state.muscle) select(el.dataset.muscle);
      return selectPart(same ? state.part : el.dataset.vpart);
    }
    if ((el = t.closest('[data-muscle]'))) return select(el.dataset.muscle === state.muscle && !('note' in el.dataset) ? null : el.dataset.muscle);
    if ((el = t.closest('[data-d][data-i]'))) {
      const ref = { d: +el.dataset.d, i: +el.dataset.i };
      state.pinEx = sameRef(state.pinEx, ref) ? null : ref;
      renderSide(); renderLegend(); paintBody();
    }
  });

  // the reps of the exercise that is held, typed in. The row is brought up to date in place: drawing
  // the list again here would take away a button that is being clicked at the same moment.
  page.addEventListener('change', e => {
    const t = e.target;
    if (!t.matches?.('[data-reps]') || !state.pinEx) return;
    const ex = exOf(state.pinEx), v = t.value.trim().slice(0, 12);
    if (v !== ex.own.reps) (edits[ex.id] ||= {}).reps = v; else if (edits[ex.id]) delete edits[ex.id].reps;
    saveEdits();
    t.value = ex.reps;
    const row = t.closest('li');
    row.querySelector('.x-sets').innerHTML = setsLabel(ex);
    const note = row.querySelector('.x-all'), reset = note.querySelector('[data-edit]');
    if (changed(ex) && !reset) note.insertAdjacentHTML('beforeend', RESET);
    else if (!changed(ex) && reset) reset.remove();
  });

  // Names are taken as they are typed: only the parts that show the name are drawn again, so the
  // field keeps the caret. The search fills its list the same way.
  page.addEventListener('input', e => {
    const t = e.target;
    if (t.matches('[data-add]')) { addText = t.value; state.peek = null; return void ($('found').innerHTML = foundList()); }
    if (t.matches('[data-pname]')) { P.name = t.value.trim() || 'Program'; saveList(); return void (sel.options[sel.selectedIndex].textContent = P.name); }
    if (t.matches('[data-dname]') && P.days[state.tab]) { P.days[state.tab].name = t.value.trim() || `${DAY_NAMES[state.tab]} session`; saveList(); renderDays(); renderSummary(); }
  });
  page.addEventListener('focusout', e => {
    const t = e.target;
    if (t.matches?.('[data-pname]')) t.value = P.name;
    if (t.matches?.('[data-dname]') && P.days[state.tab]) { t.value = P.days[state.tab].name; renderNotes(); renderRecovery(); }
  });
  page.addEventListener('keydown', e => {
    const t = e.target;
    if (t.matches?.('[data-add]')) {
      if (e.key === 'Enter') { e.preventDefault(); $('found').querySelector('[data-pick]')?.click(); }
      if (e.key === 'Escape' && addText) { addText = t.value = ''; $('found').innerHTML = ''; }
    } else if (e.key === 'Enter' && t.matches?.('[data-pname], [data-dname]')) t.blur();
    else if (e.key === 'Enter' && t.matches?.('[data-born], [data-hour]')) savePerson();
  });

  // An exercise is dragged by its grip to another place in the session. The row follows the pointer
  // and a line shows where it will land; the list itself is put in order when the row is let go.
  page.addEventListener('pointerdown', e => {
    const grip = e.target.closest?.('[data-grip]');
    if (!grip || !state.edit || !P.days[state.tab]) return;
    e.preventDefault();
    const li = grip.closest('li'), items = [...li.parentNode.children], others = items.filter(x => x !== li), from = items.indexOf(li), y0 = e.clientY;
    let to = from;
    li.classList.add('drag'); document.body.classList.add('dragging');
    const move = ev => {
      li.style.transform = `translateY(${ev.clientY - y0}px)`;
      to = others.filter(x => { const r = x.getBoundingClientRect(); return r.top + r.height / 2 < ev.clientY; }).length;
      others.forEach((x, k) => { x.classList.toggle('drop-above', to !== from && k === to); x.classList.toggle('drop-below', to !== from && to === others.length && k === to - 1); });
    };
    const end = ev => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      document.body.classList.remove('dragging');
      const ex = P.days[state.tab].exercises;
      if (ev.type === 'pointerup' && to !== from) { const bl = blocksOf(ex); bl.splice(to, 0, ...bl.splice(from, 1)); P.days[state.tab].exercises = bl.flat(); return commit(); }   // a row of the list is a block: a superset moves as one
      li.classList.remove('drag'); li.style.transform = '';
      others.forEach(x => x.classList.remove('drop-above', 'drop-below'));
    };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  });

  // What is pointed at is shown on the figures and in a tag. A finger does not point: its touch is
  // a click, which selects a muscle or holds an exercise. (While a row is dragged, nothing is pointed at.)
  page.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || document.body.classList.contains('dragging')) return;
    const t = e.target, onBody = t.classList.contains('bm');
    const prow = t.closest('.p-list [data-part]'), vrow = t.closest('[data-vpart]');   // a part in the muscle's sheet, or in the chart of weekly sets, is pointed at as on the figure
    const m = onBody ? t.dataset.m : prow ? state.muscle : t.closest('[data-muscle]')?.dataset.muscle || null;
    setHoverMuscle(m, prow ? prow.dataset.part : vrow ? vrow.dataset.vpart : onBody && opened(m, t.dataset.p) ? t.dataset.p : null);
    if (onBody && opened(m, t.dataset.p)) showTip(partTip(m, t.dataset.p), e);   // a part of the muscle that is shown in parts
    else if (onBody || t.closest('.swarm [data-muscle]')) showTip(muscleTip(m), e);   // a muscle on the figures, or its bar in the day's readings
    else if (t.closest('[data-star]')) showTip(starTip(m), e);
    else if (vrow) showTip(partTip(m, vrow.dataset.vpart), e);
    else if (t.closest('.v-row[data-muscle]')) showTip(volTip(m), e);
    else if (t.closest('[data-load]')) showTip(loadTip(t.closest('[data-load]').dataset.load), e);
    else if (t.closest('[data-why]')) showTip(t.closest('[data-why]').dataset.why, e);   // the mark on sets above the program, in the log
    else if (!t.closest('.chart, .lp-area')) hideTip();   // (a line of the log has its own tag, see plotAt)
    const row = t.closest('[data-d][data-i]'), hit = t.closest('[data-hit]')?.dataset.hit.split(':');   // an exercise of the day, or one in the list of what hits a muscle
    setHoverEx(row ? { d: +row.dataset.d, i: +row.dataset.i } : hit ? { d: +hit[0], i: +hit[1] } : null);
    // an exercise of the library that could be added: the figures show the muscles it works
    const peek = t.closest('[data-pick]')?.dataset.pick || null;
    if (peek !== state.peek) { state.peek = peek; renderLegend(); paintBody(); }
  });
  page.addEventListener('pointerleave', e => { if (e.pointerType === 'touch') return; setHoverMuscle(null); setHoverEx(null); hideTip(); if (state.peek) { state.peek = null; renderLegend(); paintBody(); } });

  // A line of the log: the pointer anywhere on it marks the nearest session. A finger does the same
  // when it touches the line or slides along it; the mark stays until the page is touched elsewhere.
  $('log').addEventListener('pointermove', e => { if (e.target.closest('.lp-area')) plotAt(e); else if (e.pointerType !== 'touch') plotOff(); });
  $('log').addEventListener('pointerdown', e => { if (e.pointerType === 'touch') plotAt(e); });
  $('log').addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') plotOff(); });
  addEventListener('pointerdown', e => { if (plotOn && !(e.target.closest && e.target.closest('.lp-area'))) plotOff(); });
  // a mouse drags a line sideways, to earlier or later sessions (a finger or a trackpad scrolls it)
  $('log').addEventListener('pointerdown', e => {
    const sc = e.pointerType === 'mouse' && e.button === 0 ? e.target.closest('.lp-scroll') : null;
    if (!sc) return;
    const x0 = e.clientX, left = sc.scrollLeft;
    const move = ev => { sc.scrollLeft = left - (ev.clientX - x0); if (Math.abs(ev.clientX - x0) > 3) sc.classList.add('dragging'); };
    const end = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); sc.classList.remove('dragging'); };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
    e.preventDefault();
  });

  let resizeTimer;
  addEventListener('resize', () => { clearTimeout(resizeTimer); letGo?.(); resizeTimer = setTimeout(() => { if (isLog()) return; drawChart(); drawBody(); drawDayBody(); paintBody(); }, 120); });
  // the charts mark now: they are drawn again every few minutes, unless a tag is showing on one
  setInterval(() => { if (tip.hidden && !document.hidden && !isLog()) { drawChart(); drawBody(); drawDayBody(); } }, 5 * 60 * 1000);

  VIEWS.forEach(view => { buildBody($('body-' + view), view); buildBody($('mini-' + view), view, true); });

  // who the numbers are for
  $('who').textContent = `${PROFILE.name} profile: ${PERSON.sex ? `${PERSON.sex}, ` : ''}${AGE}`;
  $('who').title = `Weekly goal ${fmt(WEEK_MIN)} to ${fmt(WEEK_MAX)} sets per muscle, a full session is ${fmt(SESSION_CAP)} sets` +
    (PROFILE.recovery === 1 ? '' : `, recovery times ×${PROFILE.recovery}`) + '. Click to change who the numbers are for.';

  // what the check of data.js and user.js found
  if (problems.length) {
    const el = $('notice');
    el.hidden = false;
    el.innerHTML = `<b>${problems.length} ${plural(problems.length, 'thing', 'things')} in ${SERVER ? 'data.js or user.json' : window.WO_USER ? 'data.js or user.js' : 'data.js'}${kept || keptPerson ? ', or in what this browser keeps,' : ''} ${plural(problems.length, 'needs', 'need')} a look</b>` +
      `<ul>${problems.map(p => `<li>${esc(p)}</li>`).join('')}</ul>`;
  }
  // a user.json that the server could not read: the page runs on the defaults, and leaves the file alone
  if (SERVER && SAVED.broken) {
    const el = $('notice');
    el.hidden = false;
    el.insertAdjacentHTML('beforeend', `<div class="n-stale"><b>user.json could not be read</b><p class="e-acts"><span>The page shows the default programs and saves nothing, so the file stays as it is. Mend it or take it away, then load the page again.</span></p></div>`);
  }
  // the file's programs are not the ones the page's own were made from: the person chooses
  if (STALE) {
    const el = $('notice');
    el.hidden = false;
    el.insertAdjacentHTML('beforeend', `<div class="n-stale"><b>The programs in ${FILE} have changed since you changed them on this page</b>` +
      `<p class="e-acts"><span>The page shows the ones kept in this browser.</span><button data-stale="page">Keep these</button><button data-stale="file">Use the ones in ${FILE}</button></p></div>`);
  }
  if (!PROGRAMS.length) { $('notice').hidden = false; $('notice').innerHTML = '<b>There are no programs</b><ul><li>Add at least one to PROGRAMS, in user.js or data.js.</li></ul>'; return; }

  // optional deep link: ?program=full-body&tab=week&muscle=lats
  const q = new URLSearchParams(location.search);
  let chosen = q.get('program');
  if (!PROGRAMS.some(p => p.id === chosen)) try { chosen = localStorage.getItem('wo-program'); } catch {}
  if (PROGRAMS.some(p => p.id === chosen)) state.program = sel.value = chosen;
  if (LOG) state.logSes = LOG.sessions.length - 1;   // the last session is open
  try { const span = localStorage.getItem('wo-log-span'); if (LOG_SPANS.some(([k]) => k === span)) state.logSpan = span; const day = localStorage.getItem('wo-log-day') || ''; state.logDay = day === 'next' || day === '1' ? 'next' : /^d[0-6]$/.test(day) ? +day[1] : false; } catch {}   // the time looked at in the log is kept in this browser
  if (q.get('tab') === 'week') state.tab = 'week'; else if (q.get('tab') === 'log' && LOG) state.tab = 'log'; else if (/^[0-6]$/.test(q.get('tab') || '')) state.tab = +q.get('tab');
  if (MUSCLES[q.get('muscle')]) state.muscle = q.get('muscle');
  setProgram(state.program);
})();
