import express from 'express';
import cookieParser from 'cookie-parser';
import crypto from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { db, HISTORY_DAYS } from './db.js';
import { sendMail } from './mail.js';
import {
  resolveChannel, channelWithThumb, channelVideos, getChannel,
  resolvePlaylist, playlistVideos, getPlaylist,
  resolveVideo, pickVideos, getPick
} from './youtube.js';

const {
  GOOGLE_CLIENT_ID, YT_API_KEY,
  PORT = 3100, HOST = '127.0.0.1',
  COOKIE_SECURE = 'true'
} = process.env;
if (!GOOGLE_CLIENT_ID || !YT_API_KEY) {
  console.error('Missing GOOGLE_CLIENT_ID or YT_API_KEY in .env');
  process.exit(1);
}

const SESSION_DAYS = 180;
const UNLOCK_MS = 15 * 60 * 1000;          // parent settings stay unlocked for 15 min after PIN
const FRESH_LOGIN_MS = 10 * 60 * 1000;     // a fresh Google sign-in may reset a forgotten PIN
const SESSION_COOKIE = 'kyt_sess';
const secureCookie = COOKIE_SECURE !== 'false';

const oauth = new OAuth2Client(GOOGLE_CLIENT_ID);
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
// Old addresses (e.g. kidsyt.ehfservices.com) forward to the main one, keeping the path.
const CANONICAL_HOST = process.env.CANONICAL_HOST;
app.use((req, res, next) => {
  const h = req.hostname || '';
  if (!CANONICAL_HOST || !h || h === CANONICAL_HOST || /^(localhost|127\.|\[?::1)/.test(h)) return next();
  res.redirect(req.method === 'GET' || req.method === 'HEAD' ? 301 : 308, `https://${CANONICAL_HOST}${req.originalUrl}`);
});
app.use(express.json({ limit: '32kb' }));
app.use(express.urlencoded({ extended: false, limit: '32kb' }));
app.use(cookieParser());
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
// Digital Asset Links for the Android (Play Store) app, so it opens full-screen without a browser bar.
// .env: TWA_PACKAGE=com.ehfservices.hasslefreetv  TWA_SHA256=AA:BB:...,CC:DD:...  (upload key + Play app-signing key)
app.get('/.well-known/assetlinks.json', (req, res) => {
  const pkg = process.env.TWA_PACKAGE, fps = (process.env.TWA_SHA256 || '').split(',').map(s => s.trim()).filter(Boolean);
  res.json(pkg && fps.length ? [{
    relation: ['delegate_permission/common.handle_all_urls'],
    target: { namespace: 'android_app', package_name: pkg, sha256_cert_fingerprints: fps }
  }] : []);
});
// The same for iPhone / iPad: lets email sign-in links open in the app (Team ID + bundle ID, both public).
app.get('/.well-known/apple-app-site-association', (req, res) => res.json({
  applinks: { details: [{ appIDs: ['RH59G8LPU3.com.ehfservices.hasslefreetv'], components: [{ '/': '/app-signin' }] }] }
}));
app.use(express.static('public', { extensions: ['html'] }));
// tv.ehfservices.com/tv on a phone → the "Link a TV" screen (handled by index.html)
app.get('/tv', (req, res) => res.sendFile('index.html', { root: 'public' }));
// Email sign-in links requested from the Android phone app: Android opens this path in the app; a browser shows the normal page.
app.get('/app-signin', (req, res) => res.sendFile('index.html', { root: 'public' }));
// Short link to type into the Fire TV "Downloader" app
app.get('/apk', (req, res) => res.redirect('/downloads/hasslefree-tv.apk'));

// Link at the bottom of our tips and setup emails. GET shows public/unsubscribe.html with a button, because mail scanners open links;
// the button, and the one-click unsubscribe in Gmail and others, POST to the same address.
app.post('/unsubscribe', (req, res) => {
  if (!rateLimit('unsub:' + req.ip, 60, 10 * 60000)) return res.status(429).send('Please try again in a few minutes.');
  const t = String(req.query.t || '');
  const ok = t && db.prepare('UPDATE parents SET news_at = NULL, mail_off_at = ? WHERE mail_token = ?').run(now(), t).changes;
  res.status(ok ? 200 : 404).send(`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Hassle Free TV</title>
<body style="max-width:560px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;line-height:1.6;color:#222">${ok
    ? "<h1>You're unsubscribed</h1><p>We won't send you tips, news or setup emails. Sign-in emails you ask for still work.</p>"
    : '<h1>This link didn\'t work</h1><p>Write to <a href="mailto:ehfservices@gmail.com">ehfservices@gmail.com</a> and we\'ll take you off the list.</p>'}
<p><a href="/">Hassle Free TV</a></p></body></html>`);
});

/* ---------------- helpers ---------------- */
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const now = () => Date.now();

function hashPin(pin) {
  const salt = crypto.randomBytes(16).toString('hex');
  return 'scrypt:' + salt + ':' + crypto.scryptSync(pin, salt, 32).toString('hex');
}
function checkPin(pin, stored) {
  if (!stored) return false;
  const [, salt, hash] = stored.split(':');
  const got = crypto.scryptSync(String(pin), salt, 32);
  return crypto.timingSafeEqual(got, Buffer.from(hash, 'hex'));
}
const validPin = p => /^\d{4}$/.test(String(p || ''));

const DEFAULT_SETTINGS = {
  channels: [], playlists: [], videos: [], blockWords: [], hideShorts: true, dailyLimit: 60, perChannel: 25
};
function readSettings(parent) {
  let s = {};
  try { s = JSON.parse(parent.settings || '{}'); } catch {}
  return { ...DEFAULT_SETTINGS, ...s };
}

function dayOf(req) {
  const d = req.get('x-local-day');
  return /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? d : new Date().toISOString().slice(0, 10);
}
function usageFor(parent, day) {
  const s = readSettings(parent);
  const u = db.prepare('SELECT seconds, bonus FROM usage WHERE parent_id = ? AND day = ?').get(parent.id, day) || { seconds: 0, bonus: 0 };
  const limit = s.dailyLimit > 0 ? s.dailyLimit * 60 + u.bonus : 0;
  return { seconds: u.seconds, bonus: u.bonus, limit, remaining: limit ? Math.max(0, limit - u.seconds) : null };
}

// Small fixed-window rate limiter (per key, in memory).
const buckets = new Map();
function rateLimit(key, max, windowMs) {
  const t = now();
  const b = buckets.get(key);
  if (!b || t > b.reset) { buckets.set(key, { n: 1, reset: t + windowMs }); return true; }
  return ++b.n <= max;
}
setInterval(() => { const t = now(); for (const [k, b] of buckets) if (t > b.reset) buckets.delete(k); }, 60000).unref();

const fail = (res, status, error) => res.status(status).json({ error });
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/* ---------------- auth ---------------- */
function auth(req, res, next) {
  const tok = req.cookies[SESSION_COOKIE];
  if (!tok) return fail(res, 401, 'Not signed in');
  const row = db.prepare(`SELECT s.token_hash, s.created_at AS session_created, p.*
    FROM sessions s JOIN parents p ON p.id = s.parent_id WHERE s.token_hash = ? AND s.expires_at > ?`).get(sha256(tok), now());
  if (!row) return fail(res, 401, 'Session expired');
  req.parent = row;
  next();
}

// Parent unlock tokens (after PIN) — kept in memory, short-lived.
const unlocks = new Map();
function requireUnlock(req, res, next) {
  const t = req.get('x-parent-token');
  const u = t && unlocks.get(t);
  if (!u || u.exp < now() || u.parentId !== req.parent.id) return fail(res, 403, 'Parent PIN required');
  next();
}
setInterval(() => { const t = now(); for (const [k, u] of unlocks) if (u.exp < t) unlocks.delete(k); }, 60000).unref();

app.get('/api/config', (req, res) => res.json({ googleClientId: GOOGLE_CLIENT_ID }));

// Creates or updates the parent behind a verified Google ID token and returns their id.
function googleParentId(payload) {
  // A parent who first signed up by email link becomes the same account when they later use Google with that email.
  if (payload.email && !db.prepare('SELECT 1 FROM parents WHERE google_sub = ?').get(payload.sub)) {
    db.prepare('UPDATE parents SET google_sub = ? WHERE google_sub = ?').run(payload.sub, 'email:' + payload.email.toLowerCase());
  }
  db.prepare(`INSERT INTO parents (google_sub, email, name, picture, created_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(google_sub) DO UPDATE SET email = excluded.email, name = excluded.name, picture = excluded.picture`)
    .run(payload.sub, payload.email || '', payload.name || '', payload.picture || '', now());
  return db.prepare('SELECT id FROM parents WHERE google_sub = ?').get(payload.sub).id;
}

// Google sign-in from the Android app: Android's own account picker returns an ID token (Google's web page is blocked in apps).
// The nonce ties that token to this device, so a token from elsewhere can't be replayed here.
const NONCE_COOKIE = 'kyt_nonce';
app.post('/api/auth/google/nonce', (req, res) => {
  const nonce = crypto.randomBytes(24).toString('base64url');
  res.cookie(NONCE_COOKIE, nonce, { httpOnly: true, secure: secureCookie, sameSite: 'strict', maxAge: 10 * 60000, path: '/api/auth/google' });
  res.json({ nonce, clientId: GOOGLE_CLIENT_ID });
});
app.post('/api/auth/google/app', wrap(async (req, res) => {
  if (!rateLimit('login:' + req.ip, 20, 10 * 60000)) return fail(res, 429, 'Too many sign-in attempts — wait a few minutes.');
  const nonce = req.cookies[NONCE_COOKIE];
  res.clearCookie(NONCE_COOKIE, { path: '/api/auth/google' });
  let payload;
  try {
    const ticket = await oauth.verifyIdToken({ idToken: String(req.body?.credential || ''), audience: GOOGLE_CLIENT_ID });
    payload = ticket.getPayload();
  } catch { return fail(res, 400, 'Google sign-in could not be verified — please try again.'); }
  if (!nonce || payload.nonce !== nonce) return fail(res, 400, 'Sign-in was interrupted — please try again.');
  if (!payload.sub || payload.email_verified === false) return fail(res, 400, 'Please use a Google account with a verified email.');
  startSession(res, googleParentId(payload));
  res.json({ ok: true });
}));

// Google Identity Services redirect mode posts here (works inside home-screen apps where popups fail).
app.post('/api/auth/google', wrap(async (req, res) => {
  if (!rateLimit('login:' + req.ip, 20, 10 * 60000)) return res.redirect('/?e=rate');
  const { credential, g_csrf_token } = req.body || {};
  if (!credential || !g_csrf_token || g_csrf_token !== req.cookies.g_csrf_token) return res.redirect('/?e=csrf');
  let payload;
  try {
    const ticket = await oauth.verifyIdToken({ idToken: credential, audience: GOOGLE_CLIENT_ID });
    payload = ticket.getPayload();
  } catch {
    return res.redirect('/?e=token');
  }
  if (!payload?.sub || payload.email_verified === false) return res.redirect('/?e=email');

  startSession(res, googleParentId(payload));
  res.redirect('/');
}));

/* ---------------- Email sign-in link ("magic link") ----------------
 * Google blocks its sign-in inside Instagram / Facebook / TikTok browsers, where ad visitors land.
 *   POST /api/auth/email          { email, next }  → emails a one-time link (valid 20 min)
 *   POST /api/auth/email/verify   { t }            → signs in (the page posts this when opened with /?signin=…)
 * The link opens a page that posts the token, so mail scanners that only fetch the link don't use it up.
 * An email that already belongs to a Google account signs into that same account.
 */
const LINK_MINUTES = 20;
const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i;
// Store reviewers can't open our emails, so one demo account (REVIEW_EMAIL) signs in with a fixed code instead. Off unless both are set.
const REVIEW_EMAIL = (process.env.REVIEW_EMAIL || '').trim().toLowerCase(), REVIEW_CODE = (process.env.REVIEW_CODE || '').trim();
const reviewOn = !!REVIEW_EMAIL && REVIEW_CODE.length >= 8;
app.post('/api/auth/review', (req, res) => {
  if (!rateLimit('review', 20, 10 * 60000)) return fail(res, 429, 'Too many tries — wait a few minutes');
  const ok = reviewOn && crypto.timingSafeEqual(Buffer.from(sha256(String(req.body?.code || '').trim())), Buffer.from(sha256(REVIEW_CODE)));
  if (!ok) return fail(res, 400, 'Wrong code');
  startSession(res, emailParentId(REVIEW_EMAIL));
  res.json({ ok: true });
});

app.post('/api/auth/email', wrap(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (reviewOn && email === REVIEW_EMAIL) return res.json({ ok: true, code: true });
  if (email.length > 200 || !EMAIL_RE.test(email)) return fail(res, 400, 'Please enter a valid email address');
  if (!rateLimit('maillink-ip:' + req.ip, 8, 15 * 60000) || !rateLimit('maillink:' + email, 3, 15 * 60000)) {
    return fail(res, 429, 'Too many links sent. Check your inbox (and spam), or wait 15 minutes.');
  }
  const next = req.body?.next === 'tv' ? 'tv' : null;
  const token = crypto.randomBytes(32).toString('base64url');
  // Phone apps also get a code to type in, because many mail apps open links in a browser instead of in our app.
  const code = req.body?.app === true ? String(crypto.randomInt(1000000)).padStart(6, '0') : null;
  db.prepare('INSERT INTO login_links (token_hash, email, next, created_at, expires_at, code_hash) VALUES (?, ?, ?, ?, ?, ?)')
    .run(sha256(token), email, next, now(), now() + LINK_MINUTES * 60000, code && sha256(code + ':' + email));
  const origin = CANONICAL_HOST ? `https://${CANONICAL_HOST}` : `${req.protocol}://${req.get('host')}`;
  const link = `${origin}/${req.body?.app === true ? 'app-signin' : ''}?signin=${token}`;
  // Kept deliberately plain (no logo, no banner, no colours): Gmail files designed emails under "Promotions",
  // and a sign-in link has to land in the main inbox.
  const site = origin.replace(/^https?:\/\//, '');
  const html = `<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#222">
<p>Hi,</p>
<p>Here is your link to sign in to Hassle Free TV:</p>
<p><a href="${link}" style="font-weight:bold">Sign in to Hassle Free TV</a></p>
${code ? `<p>Or type this code in the app: <b style="font-size:20px;letter-spacing:2px">${code}</b></p>` : ''}
<p>It works once and expires in ${LINK_MINUTES} minutes. If the link doesn't open, copy this into your browser:<br>
<span style="word-break:break-all">${link}</span></p>
<p>If you didn't ask to sign in at ${site}, you can ignore this email.</p>
<p>Hassle Free TV</p>
</body></html>`;
  const text = `Hi,\n\nHere is your link to sign in to Hassle Free TV:\n${link}\n\n${code ? `Or type this code in the app: ${code}\n\n` : ''}It works once and expires in ${LINK_MINUTES} minutes.\n\nIf you didn't ask to sign in at ${site}, you can ignore this email.\n\nHassle Free TV`;
  try { await sendMail(email, 'Sign in to Hassle Free TV', html, text); }
  catch (e) { console.error('sendMail failed:', e.message); return fail(res, 502, "We couldn't send the email right now. Please try again in a minute."); }
  res.json({ ok: true });
}));

// Sign in with the 6-digit code. Few guesses are allowed: 5 per email sent, 20 per address per day.
app.post('/api/auth/email/code', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase(), code = String(req.body?.code || '').replace(/\D/g, '');
  if (!rateLimit('mailcode-ip:' + req.ip, 30, 10 * 60000) || !rateLimit('mailcode:' + email, 20, 24 * 3600000)) {
    return fail(res, 429, 'Too many tries. Please use the link in the email instead.');
  }
  const row = db.prepare('SELECT * FROM login_links WHERE email = ? AND code_hash IS NOT NULL ORDER BY created_at DESC LIMIT 1').get(email);
  if (!row || row.used_at || row.expires_at < now() || row.code_tries >= 5) return fail(res, 400, 'This code has expired. Ask for a new email.');
  if (sha256(code + ':' + email) !== row.code_hash) {
    db.prepare('UPDATE login_links SET code_tries = code_tries + 1 WHERE token_hash = ?').run(row.token_hash);
    return fail(res, 400, 'Wrong code. Please check the newest email from us.');
  }
  db.prepare('UPDATE login_links SET used_at = ? WHERE token_hash = ?').run(now(), row.token_hash);
  startSession(res, emailParentId(row.email));
  res.json({ ok: true, next: row.next });
});

app.post('/api/auth/email/verify', (req, res) => {
  if (!rateLimit('mailverify:' + req.ip, 30, 10 * 60000)) return fail(res, 429, 'Too many tries — wait a few minutes');
  const t = String(req.body?.t || '');
  const row = t && db.prepare('SELECT * FROM login_links WHERE token_hash = ?').get(sha256(t));
  if (!row || row.used_at) return fail(res, 400, 'This sign-in link was already used. Send yourself a new one below.');
  if (row.expires_at < now()) return fail(res, 400, 'This sign-in link has expired. Send yourself a new one below.');
  db.prepare('UPDATE login_links SET used_at = ? WHERE token_hash = ?').run(now(), row.token_hash);
  startSession(res, emailParentId(row.email));
  res.json({ ok: true, next: row.next });
});

function emailParentId(email) {
  const found = db.prepare('SELECT id FROM parents WHERE lower(email) = ? ORDER BY id LIMIT 1').get(email);
  if (found) return found.id;
  return Number(db.prepare('INSERT INTO parents (google_sub, email, name, picture, created_at) VALUES (?, ?, ?, ?, ?)')
    .run('email:' + email, email, '', '', now()).lastInsertRowid);
}
function startSession(res, parentId) {
  const token = crypto.randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sessions (token_hash, parent_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .run(sha256(token), parentId, now(), now() + SESSION_DAYS * 86400000);
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true, secure: secureCookie, sameSite: 'lax', maxAge: SESSION_DAYS * 86400000, path: '/'
  });
}

/* ---------------- TV sign-in with a code ----------------
 * TV:    POST /api/tv/start  → { code: "K7P-4QX", device }      (shows the code)
 *        GET  /api/tv/poll?device=…  every few seconds           (gets the session cookie once approved)
 * Phone: POST /api/tv/approve { code }  — signed-in parent, PIN-unlocked
 */
const TV_CODE_MS = 10 * 60 * 1000;
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';          // no 0/O, 1/I/L
const pairings = new Map();                                     // device → { code, exp, parentId }
const pairingByCode = new Map();                                // code → device
setInterval(() => {
  const t = now();
  for (const [d, p] of pairings) if (p.exp < t) { pairings.delete(d); pairingByCode.delete(p.code); }
}, 60000).unref();
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

app.post('/api/tv/start', (req, res) => {
  if (!rateLimit('tvstart:' + req.ip, 30, 10 * 60000)) return fail(res, 429, 'Too many codes — wait a few minutes');
  let code;
  do code = Array.from(crypto.randomBytes(6), b => CODE_CHARS[b % CODE_CHARS.length]).join('');
  while (pairingByCode.has(code));
  const device = crypto.randomBytes(24).toString('base64url');
  pairings.set(device, { code, exp: now() + TV_CODE_MS, parentId: null });
  pairingByCode.set(code, device);
  res.json({ code: code.slice(0, 3) + '-' + code.slice(3), device, expiresIn: TV_CODE_MS / 1000 });
});

app.get('/api/tv/poll', (req, res) => {
  const device = String(req.query.device || '');
  if (!rateLimit('tvpoll:' + device, 400, 10 * 60000)) return fail(res, 429, 'Slow down');
  const p = pairings.get(device);
  if (!p || p.exp < now()) return res.status(410).json({ status: 'expired' });
  if (!p.parentId) return res.json({ status: 'pending' });
  pairings.delete(device); pairingByCode.delete(p.code);
  startSession(res, p.parentId);
  res.json({ status: 'ok' });
});

app.post('/api/tv/approve', auth, requireUnlock, (req, res) => {
  if (!rateLimit('tvapprove:' + req.parent.id, 10, 10 * 60000)) return fail(res, 429, 'Too many tries — wait a few minutes');
  const device = pairingByCode.get(normCode(req.body?.code));
  const p = device && pairings.get(device);
  if (!p || p.exp < now()) return fail(res, 404, 'Code not found or expired — check the TV for a new code');
  p.parentId = req.parent.id;
  res.json({ ok: true });
});

// Sign out every other device (TVs, tablets) — keeps this one signed in.
app.post('/api/auth/logout-others', auth, requireUnlock, (req, res) => {
  const r = db.prepare('DELETE FROM sessions WHERE parent_id = ? AND token_hash != ?').run(req.parent.id, req.parent.token_hash);
  res.json({ ok: true, removed: r.changes });
});

app.post('/api/auth/logout', auth, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.parent.token_hash);
  res.clearCookie(SESSION_COOKIE, { path: '/' });
  res.json({ ok: true });
});

/* ---------------- profile & settings ---------------- */
function channelInfo(ids) {
  return ids.map(getChannel).filter(Boolean).map(c => ({ id: c.id, title: c.title, thumb: c.thumb }));
}
function playlistInfo(ids) {
  return ids.map(getPlaylist).filter(Boolean).map(p => ({ id: p.id, title: p.title, thumb: p.thumb, channel: p.channel }));
}
const pickInfo = v => ({ id: v.id, title: v.title, thumb: v.thumb, channel: v.channel });
function picksInfo(ids) {
  return ids.map(getPick).filter(Boolean).map(pickInfo);
}
const sourcesOf = s => ({ channels: channelInfo(s.channels), playlists: playlistInfo(s.playlists), picks: picksInfo(s.videos) });

app.get('/api/me', auth, (req, res) => {
  const p = req.parent;
  const settings = readSettings(p);
  res.json({
    parent: { email: p.email, name: p.name, picture: p.picture },
    hasPin: !!p.pin_hash,
    canResetPin: now() - p.session_created < FRESH_LOGIN_MS,
    settings,
    news: !!p.news_at,
    ...sourcesOf(settings),
    usage: usageFor(p, dayOf(req))
  });
});

app.post('/api/pin', auth, (req, res) => {
  const { pin, currentPin } = req.body || {};
  if (!validPin(pin)) return fail(res, 400, 'PIN must be 4 digits');
  const p = req.parent;
  const ut = req.get('x-parent-token');
  const unlocked = ut && unlocks.get(ut)?.parentId === p.id && unlocks.get(ut).exp > now();
  const allowed = !p.pin_hash || unlocked || (currentPin && checkPin(currentPin, p.pin_hash))
    || now() - p.session_created < FRESH_LOGIN_MS;
  if (!allowed) return fail(res, 403, 'Enter your current PIN — or sign out and sign in again to reset it');
  db.prepare('UPDATE parents SET pin_hash = ? WHERE id = ?').run(hashPin(pin), p.id);
  const t = crypto.randomBytes(24).toString('base64url');
  unlocks.set(t, { parentId: p.id, exp: now() + UNLOCK_MS });
  res.json({ ok: true, parentToken: t });
});

app.post('/api/pin/verify', auth, (req, res) => {
  const p = req.parent;
  if (!rateLimit('pin:' + p.id, 6, 5 * 60000)) return fail(res, 429, 'Too many tries — wait 5 minutes');
  if (!checkPin(req.body?.pin, p.pin_hash)) return fail(res, 403, 'Wrong PIN');
  const t = crypto.randomBytes(24).toString('base64url');
  unlocks.set(t, { parentId: p.id, exp: now() + UNLOCK_MS });
  res.json({ ok: true, parentToken: t });
});

app.put('/api/settings', auth, requireUnlock, (req, res) => {
  const b = req.body || {};
  const cur = readSettings(req.parent);
  const next = { ...cur };
  if (Array.isArray(b.channels)) {
    const ids = [...new Set(b.channels.filter(id => /^UC[\w-]{22}$/.test(id)))].slice(0, 50);
    next.channels = ids.filter(id => getChannel(id));          // only channels resolved through /api/channels
  }
  if (Array.isArray(b.playlists)) {
    const ids = [...new Set(b.playlists.filter(id => /^[\w-]{10,64}$/.test(id)))].slice(0, 20);
    next.playlists = ids.filter(id => getPlaylist(id));        // only playlists resolved through /api/picks/playlist
  }
  if (Array.isArray(b.videos)) {
    const ids = [...new Set(b.videos.filter(id => /^[\w-]{11}$/.test(id)))].slice(0, 200);
    next.videos = ids.filter(id => getPick(id));               // only videos resolved through /api/picks/video
  }
  if (Array.isArray(b.blockWords)) {
    next.blockWords = b.blockWords.map(w => String(w).trim().slice(0, 40)).filter(Boolean).slice(0, 50);
  }
  if (typeof b.hideShorts === 'boolean') next.hideShorts = b.hideShorts;
  if (b.dailyLimit !== undefined) next.dailyLimit = Math.min(600, Math.max(0, parseInt(b.dailyLimit) || 0));
  if (b.perChannel !== undefined) next.perChannel = Math.min(50, Math.max(5, parseInt(b.perChannel) || 25));
  db.prepare('UPDATE parents SET settings = ? WHERE id = ?').run(JSON.stringify(next), req.parent.id);
  res.json({ ok: true, settings: next, ...sourcesOf(next) });
});

// "Email me tips and news": off unless a parent ticks it. news_at records when they agreed.
app.post('/api/news', auth, requireUnlock, (req, res) => {
  const on = req.body?.on === true;
  db.prepare(on ? 'UPDATE parents SET news_at = ?, mail_off_at = NULL WHERE id = ?' : 'UPDATE parents SET news_at = NULL, mail_off_at = ? WHERE id = ?')
    .run(now(), req.parent.id);
  res.json({ news: on });
});

// Look-ups used by Parent settings → "Add". Each costs at most 1 YouTube quota unit.
const lookup = (resolve, shape) => wrap(async (req, res) => {
  if (!rateLimit('resolve:' + req.parent.id, 30, 10 * 60000)) return fail(res, 429, 'Too many lookups — try again later');
  try {
    res.json(shape(await resolve(req.body?.input)));
  } catch (e) {
    fail(res, e.status && e.status < 500 ? e.status : 502, e.message);
  }
});
app.post('/api/channels', auth, requireUnlock, lookup(resolveChannel, c => ({ id: c.id, title: c.title, thumb: c.thumb })));
app.post('/api/picks/playlist', auth, requireUnlock,
  lookup(resolvePlaylist, p => ({ id: p.id, title: p.title, thumb: p.thumb, channel: p.channel })));
app.post('/api/picks/video', auth, requireUnlock, lookup(resolveVideo, pickInfo));

// "Pick a few to start": shown to parents with nothing added yet. Official channels, by id, because many handles belong to lookalikes.
// Before adding one: check it is the official channel, its videos may play on other sites, and most are over 3 minutes (shorter ones are hidden by default).
const STARTERS = [
  ['Cartoons', ['UCVzLLZkDuFGAE2BGdBuBNBg',      // Bluey
    'UCAOtE1V7Ots4DjM8JLlrYgg',                  // Peppa Pig
    'UCS7H8U-n5mINVJjJsaRtGHg']],                // Shaun the Sheep
  ['Learning and making', ['UCRFIPG2u1DxKLNuE3y2SjHA',   // SciShow Kids
    'UCPlwvN0w4qFSP1FllALB92w',                  // Numberblocks
    'UC5XMF3Inoi8R9nSI8ChOsdQ']],                // Art for Kids Hub
  ['Songs for little ones', ['UCLsooMJoIpl_7ux2jvdPB-Q', // Super Simple Songs
    'UCG2CL6EUjG8TVT1Tpl9nJdg',                  // Ms Rachel
    'UCbCmjCuTUZos6Inko4u57UQ']],                // Cocomelon
  ['Hindi', ['UC9TgvYNUsMBPl6J2xbL-4qg',         // Oggy Hindi
    'UCbH4Ii9Htdqc-QgxoV3M0Qw',                  // ChuChuTV Hindi
    'UC1ciY6kR3yj3kaKZ6R7ewAg']]                 // Infobells Hindi
];
app.get('/api/starters', auth, wrap(async (req, res) => {
  const groups = await Promise.all(STARTERS.map(async ([title, ids]) => {
    const found = await Promise.allSettled(ids.map(async id => channelWithThumb(await resolveChannel(id))));  // YouTube is asked once per channel, then it's in our database
    return { title, channels: found.filter(r => r.status === 'fulfilled').map(r => ({ id: r.value.id, title: r.value.title, thumb: r.value.thumb })) };
  }));
  res.json({ groups: groups.filter(g => g.channels.length) });
}));

app.delete('/api/account', auth, requireUnlock, (req, res) => {
  db.prepare('DELETE FROM parents WHERE id = ?').run(req.parent.id);   // cascades sessions + usage
  res.clearCookie(SESSION_COOKIE, { path: '/' });
  res.json({ ok: true });
});

/* ---------------- videos ---------------- */
// Every video carries `src`: the chips it belongs to ('picks', a playlist id, and/or a channel id).
app.get('/api/videos', auth, wrap(async (req, res) => {
  const s = readSettings(req.parent);
  const sources = [
    ...s.playlists.map(id => ({ id, load: playlistVideos(id), limit: Infinity })),
    ...s.channels.map(id => ({ id, load: channelVideos(id), limit: s.perChannel }))
  ];
  const [picksR, ...results] = await Promise.allSettled([pickVideos(s.videos), ...sources.map(x => x.load)]);
  const words = s.blockWords.map(w => w.toLowerCase());
  const allowed = v => {
    if (s.hideShorts && v.secs <= 180) return false;
    if (!words.length) return true;
    const text = [v.title, v.desc || '', ...(v.tags || [])].join(' \n ').toLowerCase();
    return !words.some(w => text.includes(w));
  };

  const byId = new Map();
  const add = (v, src) => {
    const have = byId.get(v.id);
    if (have) { if (!have.src.includes(src)) have.src.push(src); return; }
    const { desc, tags, ...pub } = v;     // keep description/tags on the server
    byId.set(v.id, { ...pub, src: [src] });
  };

  // 1. Single videos the parent added: newest first, never filtered (the parent chose each one).
  const picks = picksR.status === 'fulfilled' ? picksR.value.slice().reverse() : [];
  for (const v of picks) add(v, 'picks');

  // 2. Playlists (up to 100 each) and channels (latest perChannel): filters first, then the limit.
  let failed = picksR.status === 'fulfilled' ? 0 : 1;
  results.forEach((r, i) => {
    if (r.status !== 'fulfilled') { failed++; return; }
    let kept = 0;
    for (const v of r.value) {
      if (kept >= sources[i].limit) break;
      if (!allowed(v)) continue;
      add(v, sources[i].id);
      kept++;
    }
  });

  const pickIds = new Set(picks.map(v => v.id));
  const rest = [...byId.values()].filter(v => !pickIds.has(v.id))
    .sort((a, b) => b.published.localeCompare(a.published));
  const videos = [...picks.map(v => byId.get(v.id)), ...rest];
  res.json({ videos, failedChannels: failed, usage: usageFor(req.parent, dayOf(req)) });
}));

/* ---------------- screen time ---------------- */
app.post('/api/usage/tick', auth, (req, res) => {
  const secs = Math.min(120, Math.max(0, parseInt(req.body?.seconds) || 0));
  const day = dayOf(req);
  db.prepare(`INSERT INTO usage (parent_id, day, seconds) VALUES (?, ?, ?)
    ON CONFLICT(parent_id, day) DO UPDATE SET seconds = seconds + excluded.seconds`).run(req.parent.id, day, secs);
  const v = req.body?.video;
  if (secs && v && /^[\w-]{11}$/.test(v.id)) {
    const str = (x, n) => String(x ?? '').slice(0, n);
    const thumb = /^https:\/\/i\d?\.ytimg\.com\//.test(v.thumb || '') ? str(v.thumb, 300) : '';
    db.prepare(`INSERT INTO history (parent_id, day, video_id, title, channel, thumb, seconds, last_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(parent_id, day, video_id) DO UPDATE SET seconds = seconds + excluded.seconds, last_at = excluded.last_at,
        title = excluded.title, channel = excluded.channel, thumb = excluded.thumb`)
      .run(req.parent.id, day, v.id, str(v.title, 200), str(v.channel, 100), thumb, secs, now());
  }
  res.json({ usage: usageFor(req.parent, day) });
});

/* ---------------- watch history (last 7 days) ---------------- */
app.get('/api/history', auth, requireUnlock, (req, res) => {
  const from = new Date(Date.parse(dayOf(req) + 'T00:00:00Z') - (HISTORY_DAYS - 1) * 86400000).toISOString().slice(0, 10);
  const rows = db.prepare(`SELECT day, video_id AS id, title, channel, thumb, seconds FROM history
    WHERE parent_id = ? AND day >= ? ORDER BY day DESC, last_at DESC`).all(req.parent.id, from);
  const days = [];
  for (const r of rows) {
    let d = days[days.length - 1];
    if (!d || d.day !== r.day) days.push(d = { day: r.day, seconds: 0, videos: [] });
    d.seconds += r.seconds;
    const { day, ...video } = r;
    d.videos.push(video);
  }
  res.json({ days });
});

app.delete('/api/history', auth, requireUnlock, (req, res) => {
  db.prepare('DELETE FROM history WHERE parent_id = ?').run(req.parent.id);
  res.json({ ok: true });
});

app.post('/api/usage/bonus', auth, requireUnlock, (req, res) => {
  const mins = Math.min(240, Math.max(0, parseInt(req.body?.minutes) || 0));
  const day = dayOf(req);
  db.prepare(`INSERT INTO usage (parent_id, day, bonus) VALUES (?, ?, ?)
    ON CONFLICT(parent_id, day) DO UPDATE SET bonus = bonus + excluded.bonus`).run(req.parent.id, day, mins * 60);
  res.json({ usage: usageFor(req.parent, day) });
});

app.post('/api/usage/reset', auth, requireUnlock, (req, res) => {
  const day = dayOf(req);
  db.prepare('DELETE FROM usage WHERE parent_id = ? AND day = ?').run(req.parent.id, day);
  res.json({ usage: usageFor(req.parent, day) });
});

/* ---------------- errors ---------------- */
app.use('/api', (req, res) => fail(res, 404, 'Not found'));
app.use((err, req, res, next) => {
  console.error(err);
  fail(res, 500, 'Server error');
});

app.listen(PORT, HOST, () => console.log(`Hassle Free TV listening on http://${HOST}:${PORT}`));
