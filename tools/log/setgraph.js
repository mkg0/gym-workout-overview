#!/usr/bin/env node
// Turns a set export of the Setgraph app (Account settings, "Export", a CSV file) into log.json,
// the file the page reads a person's done sets from. Plain Node, no packages.
//
//   node tools/log/setgraph.js Setgraph_Set_Export_2026-12-03.csv /path/to/log.json
//
// log.json must be there already, with who it belongs to and the names it knows:
//
//   { "user": "the id in that person's user.json",
//     "since": "2024-06-06",                       (optional: sets before this day are left out)
//     "programs": [ ["2026-11-27", "tfs"] ],       (optional: the day a program was started, and its id in user.json)
//     "names": [ ["Seated Row Wide", "cable_row_hammer"], ["Chin Up", "chinup", "body"], ["Cardio", null] ] }
//
// "names" is the mapping: an exercise as the person named it in the app, and the exercise of the
// library in data.js it is (null: none, it is listed in the sessions and counts for no muscle).
// "body" says the weight logged with it is the person's body weight, so it is read by its reps.
// The matching is done once, by hand, and kept: a name the export has and the mapping does not
// stops the run, with nothing written, until a line for it is added. A set refers to its name by
// the line's place in the list, so lines are only ever added at the end.
// "programs" says which program a session belongs to: the last one started by its day. A line is
// added, by hand, when the person changes to another program or starts a changed one (the same id
// again); a third field names a program that is no longer in user.json or has changed since.
//
// What is written: the same head, and "sessions", one per day that has sets, each set as
// [name, kg, reps, seconds since the session's first set] and, where its note gave one ("Rpe 8"), the RPE.

const fs = require('fs');
const [csvFile, logFile] = process.argv.slice(2);
if (!csvFile || !logFile) { console.error('usage: node tools/log/setgraph.js <export.csv> <log.json>'); process.exit(2); }

// a CSV file as rows of fields; a field in quotes may hold commas, line ends and doubled quotes
function rowsOf(text) {
  const rows = []; let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; } else field += c; }
    else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(field); field = ''; if (row.length > 1 || row[0]) rows.push(row); row = []; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const log = JSON.parse(fs.readFileSync(logFile, 'utf8'));
if (typeof log.user !== 'string' || !Array.isArray(log.names)) { console.error(`${logFile} needs "user" and "names" (see the head of this file).`); process.exit(2); }
const place = new Map(log.names.map((n, i) => [n[0], i]));

const [head, ...rows] = rowsOf(fs.readFileSync(csvFile, 'utf8').replace(/^\uFEFF/, ''));
const col = Object.fromEntries(['Exercise', 'Date', 'Repetitions', 'Weight (kg)', 'Note'].map(k => [k, head.indexOf(k)]));
const lost = Object.keys(col).filter(k => col[k] < 0 && k !== 'Note');
if (lost.length) { console.error(`This is not a Setgraph set export: no column "${lost.join('", "')}".`); process.exit(2); }

const sets = rows.map(r => ({ name: r[col.Exercise], at: r[col.Date], reps: +r[col.Repetitions], kg: +r[col['Weight (kg)']] || 0, note: col.Note < 0 ? '' : r[col.Note] || '' }))
  .filter(s => /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(s.at) && s.reps > 0 && (!log.since || s.at.slice(0, 10) >= log.since))
  .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
if (!sets.length) { console.error('The export has no sets to take.'); process.exit(1); }

const unknown = [...new Set(sets.map(s => s.name))].filter(n => !place.has(n));
if (unknown.length) {
  console.error(`Nothing written. ${unknown.length} name(s) are not in "names" of ${logFile} yet; add a line for each, at the end:`);
  for (const n of unknown) console.error(`  ${JSON.stringify([n, null])}   ${sets.filter(s => s.name === n).length} sets, last on ${sets.filter(s => s.name === n).pop().at.slice(0, 10)}`);
  process.exit(1);
}

const seconds = at => Date.parse(at.replace(' ', 'T') + 'Z') / 1000;
const num = n => Math.round(n * 100) / 100;
const sessions = [];
for (const s of sets) {
  let ses = sessions[sessions.length - 1];
  if (!ses || ses.at.slice(0, 10) !== s.at.slice(0, 10)) sessions.push(ses = { at: s.at, sets: [] });
  const rpe = /rpe\s*(\d+(?:\.\d+)?)/i.exec(s.note);
  ses.sets.push([place.get(s.name), num(s.kg), num(s.reps), seconds(s.at) - seconds(ses.at), ...(rpe ? [+rpe[1]] : [])]);
}

const { names, sessions: _, from: __, programs, ...rest } = log;
const out = { ...rest, from: `Setgraph, sets up to ${sets[sets.length - 1].at.slice(0, 10)}` };
const text = JSON.stringify(out, null, 2).replace(/\n}$/, '') +
  (Array.isArray(programs) ? `,\n  "programs": [\n${programs.map(e => '    ' + JSON.stringify(e)).join(',\n')}\n  ]` : '') +
  `,\n  "names": [\n${names.map(n => '    ' + JSON.stringify(n)).join(',\n')}\n  ],\n  "sessions": [\n${sessions.map(s => '    ' + JSON.stringify(s)).join(',\n')}\n  ]\n}\n`;
JSON.parse(text);   // it must read back
fs.writeFileSync(logFile + '.tmp', text);
fs.renameSync(logFile + '.tmp', logFile);
console.log(`${logFile}: ${sessions.length} sessions, ${sets.length} sets, ${sessions[0].at.slice(0, 10)} to ${sessions[sessions.length - 1].at.slice(0, 10)}, ${Math.round(text.length / 1024)} KB.`);
