// Phone and tablet screenshots of the parent app (public/index.html) with the same made-up channels as tv-screenshots.cjs.
// usage: node phone-screenshots.cjs <publicDir> <outDir> <browserExe> [ios]      (ios = App Store sizes, iPhone / iPad wording)
const fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const [PUB, OUT, EXE, MODE] = process.argv.slice(2), IOS = MODE === 'ios';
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
const videos = titles.map(([t, c, secs], i) => ({ id: 'v' + i, title: t, channel: channels[c].title, src: [channels[c].id], channelId: channels[c].id,
  thumb: thumb(t, i), secs, published: new Date(Date.now() - (i + 1) * DAY + 3600000).toISOString() }));

const usage = { seconds: 21 * 60, bonus: 0, limit: 3600, remaining: 39 * 60 };
const me = { parent: { name: 'Parent', email: 'parent@example.com' }, hasPin: true, channels, playlists: [], picks: [], usage,
  settings: { blockWords: ['horror', 'prank'], hideShorts: true, dailyLimit: 60, perChannel: 25 } };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml' };
// width, height, scale, and on iOS the status bar and home bar heights that the app leaves free
const SIZES = IOS ? { iphone69: [440, 956, 3, 62, 34], iphone63: [402, 874, 3, 62, 34], ipad13: [1032, 1376, 2, 32, 20] }      // 1320×2868, 1206×2622, 2064×2752
  : { phone: [360, 640, 3], tablet7: [600, 960, 2], tablet10: [800, 1280, 2] };     // 1080×1920, 1200×1920, 1600×2560

(async () => {
  const browser = await puppeteer.launch({ executablePath: EXE, headless: true, args: ['--hide-scrollbars'] });
  for (const [size, [width, fullHeight, deviceScaleFactor, top0 = 0, bottom0 = 0]] of Object.entries(SIZES)) {
    const page = await browser.newPage(), height = fullHeight - top0 - bottom0;
    await page.setViewport({ width, height, deviceScaleFactor, isMobile: true, hasTouch: true });
    await page.evaluateOnNewDocument(ios => { window.HassleFreeTV = { isPhone: () => true, keepAwake() {}, setFullscreen() {}, pinApp() {}, googleSignIn() {} };
      if (ios) Object.assign(window.HassleFreeTV, { ios: true, faceIdState: async () => ({ available: true, enabled: true, name: 'Face ID' }), faceIdClear: async () => true, shared: async () => [] }); }, IOS);
    await page.setRequestInterception(true);
    page.on('request', req => {
      const u = new URL(req.url());
      if (u.protocol === 'data:') return req.continue();
      if (u.hostname !== 'tv.ehfservices.com') return req.respond({ status: 200, contentType: 'text/javascript', body: '' });
      const json = o => req.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
      if (u.pathname === '/api/me') return json(me);
      if (u.pathname === '/api/videos') return json({ videos, usage });
      if (u.pathname.startsWith('/api/')) return json({ days: [] });
      const f = path.join(PUB, u.pathname === '/' ? 'index.html' : u.pathname);
      if (!fs.existsSync(f)) return req.respond({ status: 404, body: '' });
      req.respond({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    });
    const shot = async name => { await new Promise(r => setTimeout(r, 500)); 
      const file = path.join(OUT, size + '-' + name), png = await page.screenshot({ path: file });
      if (IOS) {                       // put it on the app's background, where the status bar and home bar go
        const p = await browser.newPage(); await p.setViewport({ width, height: fullHeight, deviceScaleFactor });
        await p.setContent(`<body style="margin:0;background:#1b1446"><img style="display:block;margin-top:${top0}px;width:${width}px;height:${height}px" src="data:image/png;base64,${Buffer.from(png).toString('base64')}">`);
        await p.screenshot({ path: file }); await p.close();
      }
      console.log('wrote', size + '-' + name); };
    const top = sel => page.evaluate(s => { const e = [...document.querySelectorAll('.sec h3')].find(h => h.textContent.startsWith(s)); window.scrollTo(0, e.parentElement.offsetTop - 80); }, sel);
    await page.goto('https://tv.ehfservices.com/', { waitUntil: 'networkidle0' }); await shot('01-home.png');
    await page.evaluate(() => { setUnlock('demo'); renderParent(); }); await shot('02-channels.png');
    await top('Filters'); await shot('03-filters-and-time.png');
    await top(IOS ? 'Face ID' : 'Account'); await shot(IOS ? '04-face-id.png' : '04-kid-lock.png');
    await page.evaluate(() => { renderLinkTv(); window.scrollTo(0, 0); document.querySelector('#code').value = 'K7P-4QX'; }); await shot('05-link-tv.png');
    await page.evaluate(() => renderTimesUp()); await shot('06-times-up.png');
    await page.close();
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
