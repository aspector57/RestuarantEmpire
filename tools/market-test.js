// Expansion inside the real game, with no network: node tools/market-test.js [folder for pictures]
// Brings in docs/playtest/5-expansion.json, looks at every city, signs a lease and buys a business with the buttons a player has,
// walks into each new room, serves a night there, and finds it all again after the game is closed. Build the game first.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), assert = require('assert');
const file = 'file://' + path.resolve(__dirname, '../web/Restaurant3D.html'), shots = process.argv[2];
const step = (ok, text) => { assert(ok, text); console.log('ok', text); };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const context = await browser.newContext({ viewport: shots ? { width: 1280, height: 800 } : { width: 720, height: 460 } }), page = await context.newPage(), errors = [], outside = [];
  await context.setOffline(true);
  page.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) outside.push(r.url()); });
  page.on('pageerror', e => errors.push(e.message));
  if (!shots) await page.addInitScript(() => { const raf = requestAnimationFrame.bind(window); window.requestAnimationFrame = f => setTimeout(() => raf(f), 200); });
  const ask = (f, a) => page.evaluate(f, a), look = async name => { if (shots) { await page.waitForTimeout(1200); await page.screenshot({ path: path.join(shots, name + '.png') }); } };
  const ready = async () => { await page.waitForFunction(() => typeof GAME !== 'undefined' && typeof linkedFrame === 'function' && document.readyState === 'complete', null, { timeout: 60000 }); await page.waitForSelector('#studio', { state: 'detached', timeout: 60000 }); };
  await page.goto(file); await ready();
  const save = fs.readFileSync(path.resolve(__dirname, '../docs/playtest/5-expansion.json'), 'utf8');
  const slot = await ask(t => GAME.bringIn(t).slot, save); step(slot > 0, 'the expansion save comes in'); await page.waitForTimeout(1500); await ready();      // it starts again with the save in its place
  const open = async () => { await ask(s => { setTimeout(() => GAME.load(s), 50); }, slot); await page.waitForTimeout(1500); await ready(); await page.waitForFunction(() => GAME.playing(), null, { timeout: 60000 }); };
  await open();
  const sites = () => ask(() => engine.company().restaurants.length), before = await sites(), cash = () => ask(() => engine.company().cash);

  // The panel, the way a player reaches it.
  const desk = f => ask(f), root = () => page.locator('#backroom');
  const press = async name => { const b = root().locator(`.mk [data-market="${name}"]`).first(); assert(await b.count(), 'no button ' + name); assert(!await b.isDisabled(), name + ' cannot be pressed'); await b.click(); };
  const says = () => root().locator('.mk').innerText();
  const openDesk = async () => { await ask(() => toOffice('build')); await root().locator('.mk').waitFor({ timeout: 20000 }); };
  await openDesk(); step(/Cities/.test(await says()), 'Properties opens on the expansion desk');
  const art = await ask(async () => { const el = document.getElementById('backroom').shadowRoot.querySelector('.mk .mk-scene'), url = getComputedStyle(el).backgroundImage, src = url.slice(5, -2), i = new Image(); i.src = src; await i.decode();
    const c = document.createElement('canvas'); c.width = 4; c.height = 4; const x = c.getContext('2d'), tones = []; for (let k = 0; k < 4; k++) { x.drawImage(i, 0, i.naturalHeight * k / 4, i.naturalWidth, i.naturalHeight / 4, 0, 0, 4, 4); tones.push([...x.getImageData(1, 1, 1, 1).data].join()); }
    return { inside: src.startsWith('data:image/jpeg;base64,'), w: i.naturalWidth, h: i.naturalHeight, tones: new Set(tones).size }; });
  step(art.inside && art.w > 400 && art.tones === 4, `the four skylines are inside the file (${art.w} x ${art.h})`);
  for (const [i, city] of ['Jersey City', 'New York', 'Chicago', 'Miami'].entries()) { await press('focus-' + i); step((await root().locator('.mk .mk-head strong').innerText()).includes(city), city); await look('city-' + i); }

  // A lease in Chicago: compared, bargained, signed.
  await press('focus-2'); await press('city-2'); await look('list');
  await press('pin-2-2-0'); await press('pin-2-2-1'); await press('compare'); await look('compare');
  await press('jump-1'); await look('report'); await press('terms'); await press('offer-defer'); await press('review'); await look('deal');
  let had = await cash(); await press('sign'); await page.waitForTimeout(600);
  step(await sites() === before + 1 && await cash() < had, `a lease signed in Chicago: ${had - await cash()} dollars`);
  step(await ask(() => engine.restaurant().streetName.startsWith('Chicago')), 'and it is the restaurant being looked at');
  const room = async name => { await ask(() => document.getElementById('backroom').shadowRoot.querySelector('.deskbar button').click()); await page.waitForTimeout(2500);
    const seen = await ask(() => ({ name: engine.restaurant().name, seats: engine.restaurant().seats, scene: scene.children.length })); step(seen.seats > 0 && seen.scene > 3, `standing in ${seen.name}: ${seen.seats} seats`); await look(name); };
  await room('room-lease');
  await openDesk(); step(/Off the market/i.test((await press('list'), await says())), 'the address is off the market');

  // A business in New York, looked over first.
  await press('cities'); await press('city-1'); await press('open-3'); await press('inspect'); await page.waitForTimeout(300); step(/Inspection ·/.test(await says()), 'the inspection is paid for once and read');
  await press('terms'); await press('offer-credit'); await press('review'); had = await cash(); await press('sign'); await page.waitForTimeout(600);
  step(await sites() === before + 2 && await cash() < had, `a business bought in New York: ${had - await cash()} dollars`);
  await room('room-bought');

  // Both trade, in the room's own service.
  const day = await ask(() => engine.company().day);
  const ran = await ask(() => { const r = engine.skip(3); return r && r.why || engine.company().day; }); step(await ask(d => engine.company().day > d, day), 'the group trades on to day ' + ran);
  const row = await ask(() => engine.company().restaurants.slice(-2).map(r => [r.name, r.street]));
  await ask(() => { if (GAME.saveNow) GAME.saveNow(); else engine.back.save && engine.back.save(); });
  const was = await ask(() => JSON.stringify([engine.company().restaurants.length, engine.company().cash, engine.company().day]));
  await page.goto(file); await ready(); await open();
  step(await ask(() => JSON.stringify([engine.company().restaurants.length, engine.company().cash, engine.company().day])) === was, 'closed, opened, and all still there: ' + JSON.stringify(row));

  // A phone held upright: nothing runs off the side.
  await page.setViewportSize({ width: 390, height: 780 }); await openDesk();
  const wide = await ask(() => { const m = document.getElementById('backroom').shadowRoot.querySelector('.mk'); return [m.scrollWidth, m.clientWidth, m.getBoundingClientRect().right]; });
  step(wide[0] <= wide[1] + 1 && wide[2] <= 391, 'the desk fits a narrow screen ' + wide); await look('narrow');
  step(!outside.length, 'nothing was asked of the network'); step(!errors.length, 'no errors ' + errors.slice(0, 3).join(' | '));
  await browser.close(); console.log('expansion holds in the built game');
})().catch(e => { console.error(e); process.exit(1); });
