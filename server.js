#!/usr/bin/env node
// Workout Overview, served with a place to save: this small server hands out the page and keeps
// what the person changes on it in one file, user.json, beside it. Plain Node, no packages.
//
//   node server.js              serves on port 8765, to this computer and the home network
//   PORT=9000 node server.js    another port
//   HOST=127.0.0.1 node server.js   this computer only
//   WO_DIR=/some/folder node server.js   keep user.json, its backups and the PIN in another folder
//
// Reading is open to whoever can reach the server. Changing anything needs the PIN: it is set once,
// from this computer, and a device that has given it stays signed in for 30 days.
// To set a new PIN, stop the server, delete .auth.json and start it again.
//
// A log of the sets the person has done may lie beside user.json, as log.json (tools/log makes it
// from an app's export). The page is given it with the saved data, for reading only, when it
// names the person it belongs to: its "user" is the "id" in user.json.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), os = require('os');

const ROOT = __dirname;
const DIR = path.resolve(process.env.WO_DIR || ROOT);          // where the person's data is kept
const USER = path.join(DIR, 'user.json'), LOG = path.join(DIR, 'log.json'), AUTH = path.join(DIR, '.auth.json'), BACKUPS = path.join(DIR, 'backups');
const PORT = +process.env.PORT || 8765, HOST = process.env.HOST || '0.0.0.0';

// ---- what is handed out: the page's own files and nothing else ----
const FILES = new Set(['index.html', 'styles.css', 'app.js', 'data.js', 'body.js']);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'",
};

// ---- the PIN, and the devices that have given it ----
// Kept in .auth.json: the PIN as a salted scrypt hash, never the PIN itself; a hash of each
// device's token with the day it runs out; and the count of wrong tries.
const PIN_MIN = 6, PIN_MAX = 64;
const SESSION_DAYS = 30, SESSION_MAX = 20;
const FREE_TRIES = 5;                       // wrong tries before the wait starts
const WAIT_FIRST = 60, WAIT_MAX = 3600;     // seconds: the wait after that, doubling with every further wrong try, up to this
const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

let auth = { pin: null, sessions: [], fails: { local: { n: 0, until: 0 }, remote: { n: 0, until: 0 } } };
try { auth = { ...auth, ...JSON.parse(fs.readFileSync(AUTH, 'utf8')) }; } catch {}
const saveAuth = () => writeFile(AUTH, JSON.stringify(auth, null, 2), 0o600);
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const hashPin = (pin, salt) => new Promise((ok, no) => crypto.scrypt(String(pin), Buffer.from(salt, 'hex'), 32, SCRYPT, (e, key) => (e ? no(e) : ok(key))));
async function pinFits(pin) {
  const key = await hashPin(pin, auth.pin.salt), want = Buffer.from(auth.pin.hash, 'hex');
  return key.length === want.length && crypto.timingSafeEqual(key, want);
}
const okPin = pin => typeof pin === 'string' && pin.length >= PIN_MIN && pin.length <= PIN_MAX && /^\d+$/.test(pin);

// Wrong tries are counted apart for this computer and for everything else, so a device on the
// network that guesses cannot lock out the person sitting at the computer.
const side = req => (isLocal(req) ? 'local' : 'remote');
const waitLeft = who => Math.max(0, Math.ceil((auth.fails[who].until - Date.now()) / 1000));
function wrongTry(who) {
  const f = auth.fails[who];
  f.n++;
  if (f.n >= FREE_TRIES) f.until = Date.now() + Math.min(WAIT_MAX, WAIT_FIRST * 2 ** (f.n - FREE_TRIES)) * 1000;
  saveAuth();
  return { left: Math.max(0, FREE_TRIES - f.n), wait: waitLeft(who) };
}

function cookieOf(req, name) {
  for (const part of String(req.headers.cookie || '').split(';')) { const [k, ...v] = part.trim().split('='); if (k === name) return v.join('='); }
  return '';
}
function signedIn(req) {
  const token = cookieOf(req, 'wo_session');
  if (!token || !auth.pin) return false;
  const h = sha(token), now = Date.now();
  return auth.sessions.some(s => s.until > now && s.hash.length === h.length && crypto.timingSafeEqual(Buffer.from(s.hash), Buffer.from(h)));
}
function signIn(res) {
  const token = crypto.randomBytes(32).toString('base64url'), now = Date.now();
  auth.sessions = auth.sessions.filter(s => s.until > now).slice(-(SESSION_MAX - 1));
  auth.sessions.push({ hash: sha(token), until: now + SESSION_DAYS * 864e5 });
  saveAuth();
  res.setHeader('Set-Cookie', `wo_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_DAYS * 86400}`);
}

// ---- who is asking ----
const isLocal = req => { const a = req.socket.remoteAddress || ''; return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1'; };
// The names this server answers to: its own addresses. A request under another name (a web page
// elsewhere that points its own name at this computer) is turned away.
function hostOk(req) {
  const host = String(req.headers.host || '').toLowerCase().replace(/:\d+$/, '').replace(/^\[|\]$/g, '');
  const mine = new Set(['localhost', '127.0.0.1', '::1', os.hostname().toLowerCase(), os.hostname().toLowerCase().replace(/\.local$/, '') + '.local']);
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) mine.add(a.address.toLowerCase());
  return mine.has(host);
}
// a change has to come from the page itself: same origin, as JSON, with the page's own header
function fromPage(req) {
  const origin = req.headers.origin;
  if (origin) { try { if (new URL(origin).host !== req.headers.host) return false; } catch { return false; } }
  return req.headers['x-workout-overview'] === '1' && String(req.headers['content-type'] || '').startsWith('application/json');
}

// ---- the saved data: only what the page keeps, in the shape it keeps it ----
const text = (v, max) => (typeof v === 'string' && v.length <= max ? v : undefined);
const count = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : undefined);
const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const ID = /^[A-Za-z0-9_-]{1,60}$/;
function setsOf(v) { if (Array.isArray(v)) { const a = v.map(x => count(x, 0.5, 50)); return a.length && a.length <= 2 && a.every(x => x !== undefined) ? a : undefined; } return count(v, 0.5, 50); }
function exerciseIn(e) {
  if (typeof e === 'string') return ID.test(e) ? e : null;
  if (!e || typeof e !== 'object' || !ID.test(String(e.id))) return null;
  const out = clean({ id: e.id, sets: setsOf(e.sets), reps: text(e.reps, 20), rest: count(e.rest, 0, 3600), superset: e.superset === true ? true : undefined, note: text(e.note, 2000) });
  return Object.keys(out).length > 1 ? out : out.id;
}
function userIn(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('not an object');
  const out = {};
  if (text(d.note, 4000)) out.note = d.note;
  if (typeof d.id === 'string' && ID.test(d.id)) out.id = d.id;   // who the file is about: a log of done sets names it
  if (d.person && typeof d.person === 'object') out.person = clean({ sex: text(d.person.sex, 20), born: count(d.person.born, 1900, 2100), age: count(d.person.age, 1, 120), workoutHour: count(d.person.workoutHour, 0, 23.99) });
  if (d.exercises && typeof d.exercises === 'object') {
    out.exercises = {};
    for (const [id, o] of Object.entries(d.exercises).slice(0, 500)) {
      if (!ID.test(id) || !o || typeof o !== 'object') continue;
      const e = clean({ sets: count(o.sets, 0.5, 50), reps: text(o.reps, 20), rest: count(o.rest, 0, 3600), note: text(o.note, 2000) });
      if (Object.keys(e).length) out.exercises[id] = e;
    }
  }
  if (Array.isArray(d.stars)) out.stars = [...new Set(d.stars.filter(m => typeof m === 'string' && ID.test(m)))].slice(0, 100);
  if (Array.isArray(d.programs)) {
    out.programs = d.programs.slice(0, 50).map(p => {
      if (!p || typeof p !== 'object' || !ID.test(String(p.id)) || !Array.isArray(p.days)) throw new Error('a program that does not fit');
      return clean({ id: p.id, name: text(p.name, 80) ?? p.id, note: text(p.note, 4000), days: Array.from({ length: 7 }, (_, i) => {
        const day = p.days[i];
        if (!day || typeof day !== 'object' || !Array.isArray(day.exercises)) return null;
        const exercises = day.exercises.slice(0, 60).map(exerciseIn).filter(Boolean);
        return exercises.length ? clean({ name: text(day.name, 60) ?? 'Session', note: text(day.note, 4000), exercises }) : null;
      }) });
    });
  }
  return out;
}

function writeFile(file, body, mode = 0o644) {   // whole or not at all: written beside the file, then put in its place
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, body, { mode });
  fs.renameSync(tmp, file);
}
// The person's log of done sets, when there is one and it is theirs. It is only read here.
function readLog(user) {
  try {
    const log = JSON.parse(fs.readFileSync(LOG, 'utf8'));
    return user && typeof user.id === 'string' && log && log.user === user.id && Array.isArray(log.names) && Array.isArray(log.sessions) ? log : null;
  } catch { return null; }
}
function readUser() { try { return JSON.parse(fs.readFileSync(USER, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } }
// Which state of the file a page has: a save is only taken from a page that has the newest one,
// so a change made somewhere else (another device, or the file edited by hand) is not written over.
const versionOf = () => { try { return crypto.createHash('sha1').update(fs.readFileSync(USER)).digest('hex').slice(0, 16); } catch { return ''; } };
// Before the first change of a day, the file as it was goes into backups/. The last 30 are kept.
function backup() {
  if (!fs.existsSync(USER)) return;
  const day = new Date().toISOString().slice(0, 10), to = path.join(BACKUPS, `user-${day}.json`);
  if (fs.existsSync(to)) return;
  fs.mkdirSync(BACKUPS, { recursive: true });
  fs.copyFileSync(USER, to);
  const old = fs.readdirSync(BACKUPS).filter(f => /^user-\d{4}-\d\d-\d\d\.json$/.test(f)).sort().slice(0, -30);
  for (const f of old) fs.unlinkSync(path.join(BACKUPS, f));
}

// ---- answering ----
function send(res, status, body, headers = {}) {
  const json = typeof body === 'object' && !Buffer.isBuffer(body);
  const data = json ? JSON.stringify(body) : body;
  res.writeHead(status, { ...HEADERS, 'Content-Type': json ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8', ...headers });
  res.end(data);
}
function bodyOf(req, max = 512 * 1024) {
  return new Promise((ok, no) => {
    let size = 0; const parts = [];
    req.on('data', c => { size += c.length; if (size > max) { parts.length = 0; no(Object.assign(new Error('too large'), { status: 413 })); } else if (size <= max) parts.push(c); });   // the rest is let through unread, so the answer can still be sent
    req.on('end', () => { try { ok(JSON.parse(Buffer.concat(parts).toString('utf8') || 'null')); } catch { no(Object.assign(new Error('not JSON'), { status: 400 })); } });
    req.on('error', no);
  });
}

async function api(req, res, url) {
  if (url === '/api/user' && req.method === 'GET') {
    let user = null, broken = false;
    try { user = readUser(); } catch { broken = true; }
    return send(res, 200, { app: 'workout-overview', user, log: readLog(user), broken, version: versionOf(), pin: !!auth.pin, signedIn: signedIn(req), local: isLocal(req) });
  }
  if (!fromPage(req)) return send(res, 403, { error: 'not from the page' });

  if (url === '/api/pin' && req.method === 'POST') {
    const who = side(req), wait = waitLeft(who);
    if (wait) return send(res, 429, { error: 'wait', wait }, { 'Retry-After': String(wait) });
    const body = await bodyOf(req, 4096) || {};
    if (!auth.pin) {   // the first PIN: only from this computer
      if (!isLocal(req)) return send(res, 403, { error: 'unset' });
      if (!okPin(body.set)) return send(res, 400, { error: 'short', min: PIN_MIN });
      const salt = crypto.randomBytes(16).toString('hex');
      auth.pin = { salt, hash: (await hashPin(body.set, salt)).toString('hex') };
      auth.sessions = [];
      signIn(res);
      return send(res, 200, { ok: true });
    }
    if (typeof body.pin !== 'string' || body.pin.length > PIN_MAX || !(await pinFits(body.pin))) {
      const { left, wait } = wrongTry(who);
      return send(res, wait ? 429 : 401, { error: wait ? 'wait' : 'wrong', left, wait }, wait ? { 'Retry-After': String(wait) } : {});
    }
    auth.fails[who] = { n: 0, until: 0 };
    signIn(res);
    return send(res, 200, { ok: true });
  }

  if (url === '/api/user' && req.method === 'PUT') {
    if (!signedIn(req)) return send(res, 401, { error: 'pin', pin: !!auth.pin, local: isLocal(req) });
    let user;
    try { user = userIn(await bodyOf(req)); } catch (e) { return send(res, e.status || 400, { error: 'does not fit', why: e.message }); }
    if (String(req.headers['x-version'] || '') !== versionOf()) return send(res, 409, { error: 'changed' });
    backup();
    writeFile(USER, JSON.stringify(user, null, 2) + '\n');
    return send(res, 200, { ok: true, version: versionOf() });
  }
  return send(res, 404, { error: 'no such thing' });
}

// The page is told that it is served from here by a mark in its head, so that it asks for the
// saved data only then (a plain web host would answer that question with "not found").
const MARK = '<meta name="workout-overview-server" content="1">';
function file(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Only reading here.');
  if (url === '/favicon.ico') { res.writeHead(204, HEADERS); return res.end(); }
  const name = url === '/' ? 'index.html' : url.slice(1);
  const img = /^img\/[A-Za-z0-9_.-]+$/.test(name) && !name.includes('..');
  if (!FILES.has(name) && !img) return send(res, 404, 'Not found.');
  const full = path.join(ROOT, name);
  fs.readFile(full, (err, data) => {
    if (err) return send(res, 404, 'Not found.');
    if (name === 'index.html') data = Buffer.from(data.toString('utf8').replace('<head>', `<head>\n${MARK}`));
    res.writeHead(200, { ...HEADERS, 'Content-Type': TYPES[path.extname(name).toLowerCase()] || 'application/octet-stream' });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

const server = http.createServer((req, res) => {
  let url;
  try { url = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return send(res, 400, 'Bad address.'); }
  if (!hostOk(req)) return send(res, 421, 'This server does not answer to that name.');
  if (url.startsWith('/api/')) return api(req, res, url).catch(e => { if (!res.headersSent) send(res, e.status || 500, { error: e.status ? e.message : 'server' }, { Connection: 'close' }); if (!e.status) console.error(e); });
  file(req, res, url);
});
server.requestTimeout = 15000; server.headersTimeout = 10000;

server.listen(PORT, HOST, () => {
  const lan = Object.values(os.networkInterfaces()).flat().filter(a => a && a.family === 'IPv4' && !a.internal).map(a => a.address);
  console.log(`Workout Overview is on  http://localhost:${PORT}`);
  if (HOST !== '127.0.0.1' && HOST !== 'localhost') for (const a of lan) console.log(`  on the home network:  http://${a}:${PORT}`);
  console.log(`Saves go to ${USER}`);
  console.log(auth.pin ? 'A PIN is set: changing anything asks for it.' : 'No PIN is set yet: the first change, made on this computer, asks you to choose one.');
});
