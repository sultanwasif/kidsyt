// Screenshots of the TV page (public/tv-app.html) with made-up channels and drawn thumbnails.
// usage: node shoot.cjs <publicDir> <outDir> <browserExe>
const fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const [PUB, OUT, EXE] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });

const svg = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
const GR = [['#ffb36b', '#ff7e5f'], ['#f6d365', '#9bc25b'], ['#ff9a5a', '#ffc36b'], ['#c9d65f', '#f2b45a'],
  ['#2ec4b6', '#1aa39a'], ['#e8308c', '#9b26b6'], ['#14c9a8', '#1593b8'], ['#e2369a', '#8e2bc2']];
function thumb(title, i) {
  const [a, b] = GR[i % GR.length], words = title.toUpperCase().split(' '), lines = [];
  for (const w of words) { const l = lines[lines.length - 1]; if (l && (l + ' ' + w).length <= 14) lines[lines.length - 1] += ' ' + w; else lines.push(w); }
  const deco = i % 8 < 4 ? `<circle cx="250" cy="60" r="38" fill="#fff" opacity=".28"/><circle cx="290" cy="170" r="55" fill="#fff" opacity=".15"/>`
    : `<polygon points="270,30 284,72 328,72 292,98 306,140 270,114 234,140 248,98 212,72 256,72" fill="#fff" opacity=".3"/><circle cx="290" cy="170" r="55" fill="#fff" opacity=".12"/>`;
  return svg(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="320" height="180" fill="url(#g)"/>${deco}
    ${lines.map((l, k) => `<text x="18" y="${38 + k * 30}" font-family="Arial Black,Arial" font-weight="900" font-size="25" fill="#fff" opacity=".92">${l}</text>`).join('')}</svg>`);
}
const chThumb = (letter, color) => svg(`<svg xmlns="http://www.w3.org/2000/svg" width="88" height="88"><circle cx="44" cy="44" r="44" fill="${color}"/>
  <text x="44" y="58" text-anchor="middle" font-family="Arial" font-weight="700" font-size="40" fill="#fff">${letter}</text></svg>`);
const channels = [
  { id: 'c1', title: 'Little Builders', thumb: chThumb('L', '#ff7e5f') },
  { id: 'c2', title: 'Sing Along Club', thumb: chThumb('S', '#8f7cff') },
  { id: 'c3', title: 'Science Sparks', thumb: chThumb('S', '#f6c33b') },
  { id: 'c4', title: 'Gaming with Dad', thumb: chThumb('G', '#ff9a2e') }];
const titles = [['Build a rainbow bridge', 0, 300], ['Counting song 1 to 20', 1, 720], ['Ocean animals for kids', 2, 1140], ['Farm world episode 3', 3, 360],
  ['Tiny treehouse build', 0, 1080], ['The colours song', 1, 300], ['Why is the sky blue', 2, 720], ['Racing cup final', 3, 1140],
  ['Marble run challenge', 0, 600], ['Animal sounds song', 1, 240], ['Volcano in a jar', 2, 480], ['Puzzle island part 2', 3, 720],
  ['Build a dream city', 3, 300]];
const DAY = 86400000;
const videos = titles.map(([t, c, secs], i) => ({ id: 'v' + i, title: t, channel: channels[c].title, src: [channels[c].id],
  thumb: thumb(t, i), secs, published: new Date(Date.now() - (i + 1) * DAY + 3600000).toISOString() }));

let state = { remaining: 39 * 60, signedIn: true };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.css': 'text/css', '.json': 'application/json' };

(async () => {
  const browser = await puppeteer.launch({ executablePath: EXE, headless: true, args: ['--hide-scrollbars'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  await page.setRequestInterception(true);
  page.on('request', req => {
    const u = new URL(req.url());
    if (u.hostname !== 'tv.ehfservices.com') return req.respond({ status: 200, contentType: 'text/javascript', body: '' });   // block YouTube etc.
    const json = (o, status = 200) => req.respond({ status, contentType: 'application/json', body: JSON.stringify(o) });
    const usage = { remaining: state.remaining, used: 0, limit: 60 * 60 };
    if (u.pathname === '/api/me') return state.signedIn ? json({ channels, playlists: [], picks: [], usage }) : json({ error: 'Sign in' }, 401);
    if (u.pathname === '/api/videos') return json({ videos, usage });
    if (u.pathname === '/api/tv/start') return json({ code: 'FNH-88M', device: 'd1', expiresIn: 600 });
    if (u.pathname === '/api/tv/poll') return json({ status: 'pending' });
    if (u.pathname.startsWith('/api/')) return json({});
    let f = path.join(PUB, u.pathname === '/tv-app' ? 'tv-app.html' : u.pathname);
    if (!fs.existsSync(f)) return req.respond({ status: 404, body: '' });
    req.respond({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const load = async () => { await page.goto('https://tv.ehfservices.com/tv-app', { waitUntil: 'networkidle0' }); await wait(500); };
  const shot = async name => { await wait(400); await page.screenshot({ path: path.join(OUT, name) }); console.log('wrote', name); };

  await load();
  await page.evaluate(() => focusEl(document.querySelectorAll('.card')[1])); await shot('01-home.png');
  await page.evaluate(() => { document.querySelector('[data-ch="c4"]').click(); focusEl(document.querySelectorAll('.card')[3]); }); await shot('02-channel.png');
  await page.evaluate(() => { filterCh = 'all'; drawHome(false); const q = document.querySelector('#q'); q.value = 'song'; q.dispatchEvent(new Event('input')); q.focus(); });
  await shot('06-search.png');
  await page.evaluate(() => { query = ''; renderMenu(); }); await shot('05-parent-menu.png');
  await page.evaluate(() => { askPin('Parent PIN'); }); await shot('07-pin.png');
  await page.evaluate(() => { pinCancel && pinCancel(); renderHome(); });
  await wait(300);
  await page.evaluate(() => { const pw = document.querySelector('#pw'); pw.classList.remove('hidden'); document.querySelector('#ptitle').textContent = 'Counting song 1 to 20';
    document.querySelector('#pbar').style.opacity = 1; document.querySelector('#player').style.background = 'linear-gradient(135deg,#f6d365,#9bc25b)'; });
  await shot('08-player.png');
  state.remaining = 0; await load(); await shot('04-times-up.png');
  state.signedIn = false; await load(); await wait(500); await shot('03-link-tv.png');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
