/* Emails to registered parents. Run on the server; it only counts people unless you add --test or --send.
 *   node campaign.js stats                      how far parents got with setup
 *   node campaign.js setup                      who would get the "did you get stuck?" email (count only)
 *   node campaign.js setup --test you@mail.com  one copy to you
 *   node campaign.js setup --send --limit 50    sends to the next 50 parents
 * "holiday" works the same way, but only reaches parents who ticked "Email me tips and news".
 * Each parent gets each email at most once (table mail_log), so it is safe to run again.
 */
import fs from 'node:fs';
import crypto from 'node:crypto';
import { db } from './db.js';
import { sendMail, mailOn } from './mail.js';

const ORIGIN = `https://${process.env.CANONICAL_HOST || 'tv.ehfservices.com'}`;
const POSTAL = (process.env.MAIL_POSTAL_ADDRESS || '').trim();
const REVIEW_EMAIL = (process.env.REVIEW_EMAIL || '').trim().toLowerCase();
const DAY = 86400000;

const isEmpty = p => {
  let s = {}; try { s = JSON.parse(p.settings || '{}'); } catch {}
  return !s.channels?.length && !s.playlists?.length && !s.videos?.length;
};
const CAMPAIGNS = {
  // About finishing the setup they started: no promotion in it, sent once, at least a day after signing up.
  setup: { subject: 'Did you get stuck setting up Hassle Free TV?', who: p => isEmpty(p) && p.created_at < Date.now() - DAY },
  holiday: { subject: 'Unwrap a calmer screen-time season 🎁', who: p => !!p.news_at, needsPostal: true }
};

const [name, ...args] = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i < 0 ? null : args[i + 1] || ''; };
const stop = msg => { console.error(msg); process.exit(1); };
const parents = db.prepare("SELECT * FROM parents WHERE email <> ''").all().filter(p => p.email.toLowerCase() !== REVIEW_EMAIL);

if (name === 'stats') {
  const n = f => parents.filter(f).length;
  console.log(`Registered parents:              ${parents.length}
  stopped before making a PIN:   ${n(p => !p.pin_hash && isEmpty(p))}
  made a PIN, added no videos:   ${n(p => p.pin_hash && isEmpty(p))}
  added channels or videos:      ${n(p => !isEmpty(p))}
Ticked "Email me tips and news": ${n(p => p.news_at)}
Opted out of emails:             ${n(p => p.mail_off_at)}`);
  process.exit(0);
}

const c = Object.hasOwn(CAMPAIGNS, name || '') ? CAMPAIGNS[name] : stop('Usage: node campaign.js stats | setup | holiday  [--test EMAIL | --send --limit N]');
const read = ext => fs.readFileSync(new URL(`./emails/${name}.${ext}`, import.meta.url), 'utf8');
const html = read('html'), text = read('txt');
const escHtml = s => s.replace(/[&<>"]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]));

function build(p, token) {
  const first = (p.name || '').trim().split(/\s+/)[0];
  const url = `${ORIGIN}/unsubscribe?t=${token}`;
  const vars = { GREETING: first ? `Hi ${first},` : 'Hi there,', UNSUBSCRIBE_URL: url, POSTAL_ADDRESS: POSTAL, POSTAL_SUFFIX: POSTAL ? ` · ${POSTAL}` : '' };
  const fill = (s, f) => s.replace(/\{\{(\w+)\}\}/g, (_, k) => f(vars[k] ?? stop(`Unknown placeholder ${k}`)));
  return [c.subject, fill(html, escHtml), fill(text, x => x),
    { 'List-Unsubscribe': `<${url}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }];
}
function tokenOf(p) {
  if (p.mail_token) return p.mail_token;
  const t = crypto.randomBytes(24).toString('base64url');
  db.prepare('UPDATE parents SET mail_token = ? WHERE id = ?').run(t, p.id);
  return t;
}

if (args.includes('--test')) {
  const to = opt('--test');
  if (!to?.includes('@')) stop('Add your own address: --test you@mail.com');
  const me = parents.find(p => p.email.toLowerCase() === to.toLowerCase());
  await sendMail(to, ...build(me || { name: '' }, me ? tokenOf(me) : 'test'));
  console.log(`Test ${mailOn ? 'sent' : 'printed (no BREVO_API_KEY)'}: ${to}${me ? '' : ' (not a registered parent, so its unsubscribe link is only an example)'}`);
  if (c.needsPostal && !POSTAL) console.log('Note: MAIL_POSTAL_ADDRESS is empty in .env. --send will refuse until it is set.');
  process.exit(0);
}

// One copy per address, even if two accounts share it; an opt-out on either account counts for both.
const key = p => p.email.toLowerCase();
const off = new Set(parents.filter(p => p.mail_off_at).map(key));
const done = new Set(db.prepare('SELECT p.email FROM mail_log m JOIN parents p ON p.id = m.parent_id WHERE m.campaign = ?').all(name).map(r => key(r)));
const todo = [...new Map(parents.filter(p => c.who(p) && !off.has(key(p)) && !done.has(key(p))).map(p => [key(p), p])).values()];
console.log(`${name}: ${todo.length} parent(s) to email, ${done.size} already sent.`);
if (!args.includes('--send')) { console.log('Nothing sent. Use --test EMAIL first, then --send --limit N.'); process.exit(0); }

const limit = parseInt(opt('--limit'));
if (!(limit > 0)) stop('Add --limit N. Sign-in emails share the same Brevo daily allowance, so leave room for them.');
if (!mailOn) stop('BREVO_API_KEY is empty: nothing sent.');
if (c.needsPostal && !POSTAL) stop('Set MAIL_POSTAL_ADDRESS in .env first: a news email must show a postal address.');
const log = db.prepare('INSERT OR IGNORE INTO mail_log (parent_id, campaign, sent_at) VALUES (?, ?, ?)');
const unlog = db.prepare('DELETE FROM mail_log WHERE parent_id = ? AND campaign = ?');
let sent = 0;
for (const p of todo.slice(0, limit)) {
  if (!log.run(p.id, name, Date.now()).changes) continue;      // logged first: a crash can skip one parent, never email them twice
  try { await sendMail(p.email, ...build(p, tokenOf(p))); sent++; }
  catch (e) {
    if (/^Brevo \d/.test(e.message)) unlog.run(p.id, name);    // Brevo refused it, so it can be tried again later
    stop(`Stopped after ${sent} sent. ${e.message}`);
  }
  await new Promise(r => setTimeout(r, 500));
}
console.log(`Sent ${sent}. ${todo.length - sent} left.`);
process.exit(0);
