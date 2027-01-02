// The real app, driven as a player would: node app/test.js ELECTRON (on Linux, under xvfb-run). Needs playwright.
const { _electron } = require('playwright'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const bin = process.argv[2], packaged = process.argv[3] === 'packaged', shots = process.env.SHOTS;
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'the-pass-')), saves = path.join(home, 'saves');
const here = packaged ? null : fs.mkdtempSync(path.join(os.tmpdir(), 'the-pass-app-'));
if (here) for (const [f, to] of [...['main.js', 'preload.js', 'saves.js', 'package.json'].map(f => [path.join(__dirname, f), f]), [path.join(__dirname, '../web/Restaurant3D.html'), 'Restaurant3D.html']]) fs.copyFileSync(f, path.join(here, to));
const errors = [];
let app, page, studio, n = 0;
async function launch() {
  app = await _electron.launch({ executablePath: bin, args: [...(here ? [here] : []), ...(process.platform === 'linux' ? ['--no-sandbox', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [])], env: { ...process.env, THE_PASS_HOME: home } });
  const calm = () => { const raf = requestAnimationFrame.bind(window); window.requestAnimationFrame = f => setTimeout(() => raf(f), 200); };
  if (!shots) await app.context().addInitScript(calm);      // nobody is looking: draw less, run faster
  page = await app.firstWindow(); page.on('pageerror', e => errors.push(e.message));
  studio = await page.waitForSelector('#studio', { state: 'attached', timeout: 15000 }).then(() => true, () => false); await ready();
}
const ready = () => page.waitForFunction(() => typeof TITLE !== 'undefined' && typeof linkedFrame === 'function' && document.readyState === 'complete', null, { timeout: 20000 });
const titled = async () => { await page.waitForSelector('#studio', { state: 'detached', timeout: 20000 }); await page.waitForSelector('#title-screen', { timeout: 20000 }); };
const game = f => page.evaluate(f);                        // never a button on the menu: how it looks may change
const look = async name => { if (shots) { await page.waitForTimeout(1200); await page.screenshot({ path: path.join(shots, `app-${++n}-${name}.png`) }); } };
const file = i => JSON.parse(fs.readFileSync(path.join(saves, `restaurant-${i}.json`)));
const openOne = async name => {                            // the real form, filled in by hand
  await page.waitForFunction(() => engine.back.shown());
  await page.evaluate(name => { const r = document.getElementById('backroom').shadowRoot, i = r.querySelectorAll('#setup input'); i[1].value = name; i[1].dispatchEvent(new Event('input')); i[1].dispatchEvent(new Event('change')); }, name);
  await page.evaluate(() => { const r = document.getElementById('backroom').shadowRoot; r.querySelector('#sites button, #sites .site, #sites > *').click(); });
  await page.waitForTimeout(300);
};
const step = (ok, text) => { assert(ok, text); console.log('ok', text); };

(async () => {
  await launch(); if (shots) await page.screenshot({ path: path.join(shots, 'app-0-studio.png') });
  step(studio, 'the studio card shows while the game loads');
  await page.waitForSelector('#studio', { state: 'detached', timeout: 20000 }); await titled(); await look('title-new');
  step(!await page.evaluate(() => engine.back.entered()), 'first start shows the title, nothing begun');
  step(await page.evaluate(() => typeof require === 'undefined' && typeof process === 'undefined'), 'the page cannot reach the computer');
  step(await page.evaluate(() => fetch('https://example.com').then(() => false, () => true)), 'and has no network');
  await game(() => { GAME.startSandbox(); }); await look('setup');
  await openOne('Blue Door'); 
  await page.waitForFunction(() => engine.back.entered(), null, { timeout: 15000 });
  step(file(1)['thepass.save.v1'].sites[0].name === 'Blue Door', 'a new restaurant is a file at once: ' + file(1)['thepass.save.v1'].sites[0].name);
  await page.evaluate(() => { linkedOpen(); setSpeed(6); }); await page.waitForTimeout(4000);
  const before = await page.evaluate(() => { setSpeed(0); return engine.room().minute; });
  await page.keyboard.press('Escape'); await titled(); await look('title-dinner');
  await page.evaluate(() => setSpeed(6)); await page.waitForTimeout(1200);
  step(await page.evaluate(() => engine.room().minute) === before, 'dinner waits behind the title');
  const cash = await page.evaluate(() => engine.company().cash);
  await app.evaluate(({ app }) => app.quit()).catch(() => {}); await app.waitForEvent('close').catch(() => {});

  await launch(); await titled();
  step(await page.evaluate(() => engine.room().minute) === before && await page.evaluate(() => engine.company().cash) === cash, 'quit in the middle of dinner, and it is all there');
  // The disk stops taking files: a folder stands where the next file has to be written.
  const block = path.join(saves, 'restaurant-1.json.new'); fs.mkdirSync(block); const safe = JSON.stringify(file(1));
  const change = price => page.evaluate(price => { engine.do('setPrice', { dish: engine.restaurant().menu[0].id, price }); keepLinked(); keepLinked(); return !!document.getElementById('unsaved'); }, price);
  step(await change(21) && JSON.stringify(file(1)) === safe, 'a save that cannot be written is said, not forgotten, and the last one is whole'); await look('unsaved');
  fs.rmdirSync(block); step(!await change(22) && JSON.stringify(file(1)).includes('22') && JSON.stringify(file(1)) !== safe, 'and it is written as soon as it can be');
  const first = JSON.stringify(file(1));
  await game(() => { GAME.startSandbox(); }); await page.waitForFunction(() => typeof engine !== 'undefined' && engine.back.slot === 2 && engine.back.shown(), null, { timeout: 20000 });
  await openOne('Second Place'); await page.waitForFunction(() => engine.back.entered() && engine.back.slot === 2, null, { timeout: 15000 });
  step(file(2)['thepass.save.v1'].sites[0].name === 'Second Place', 'a second restaurant in its own file');
  step(JSON.stringify(file(1)) === first, 'and the first is untouched');
  await page.click('#menuButton'); await titled(); await look('title-again');
  const copy = await page.evaluate(() => engine.back.copy(1));
  step(await page.evaluate(t => engine.back.bring(3, t).ok && !engine.back.bring(3, '{"a":1}').ok && !engine.back.bring(3, 'x').ok, copy), 'a copy can be brought back in, and other files are refused');
  step(file(3)['thepass.save.v1'].cash === file(1)['thepass.save.v1'].cash, 'as its own file');
  await page.evaluate(() => engine.back.forget(3)); step(!fs.existsSync(path.join(saves, 'restaurant-3.json')), 'deleting removes the file');
  step(await game(() => GAME.isApp() && GAME.canFullScreen()), 'the app knows it is the app');
  const gone = app.waitForEvent('close'); await game(() => { GAME.quit(); }).catch(() => {}); await gone; step(true, 'quit works');

  fs.writeFileSync(path.join(saves, 'restaurant-2.json'), '{"half a fi');
  await launch(); await titled();
  step(await page.evaluate(() => engine.back.slots()[1].saved), 'a damaged file falls back to the last good one');
  step(fs.readdirSync(saves).some(f => f.startsWith('restaurant-2 unreadable')), 'and the damaged one is kept');
  await app.close();
  step(!errors.length, 'no errors ' + errors.join('; '));
  fs.rmSync(home, { recursive: true }); if (here) fs.rmSync(here, { recursive: true });
  console.log('APP TEST PASS');
})().catch(async e => { console.error('FAIL', e.message, errors); await app?.close().catch(() => {}); process.exit(1); });
