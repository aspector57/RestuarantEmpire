// Create your owner and create your restaurant, in a real browser: node tools/creators-test.js [folder for pictures]
// Needs playwright; build the game first.
const { chromium } = require('playwright'), path = require('path'), assert = require('assert');
const file = 'file://' + path.resolve(__dirname, '../web/Restaurant3D.html'), shots = process.argv[2];
const step = (ok, text) => { assert(ok, text); console.log('ok', text); };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: shots ? { width: 1280, height: 800 } : { width: 900, height: 420 } }), errors = [];
  await page.addInitScript(() => { const raf = requestAnimationFrame.bind(window); window.requestAnimationFrame = f => setTimeout(() => raf(f), 150); });
  page.on('pageerror', e => errors.push(e.stack.slice(0, 400))); page.on('console', m => { if (/Shader Error/.test(m.text())) errors.push(m.text().slice(0, 400)); });
  const ask = (f, a) => page.evaluate(f, a), look = async (name, ms = 3000) => { if (shots) { await page.waitForTimeout(ms); await page.screenshot({ path: path.join(shots, name + '.png'), timeout: 90000 }); } };
  const click = s => ask(s => { const b = document.querySelector(s); if (!b) throw Error('nothing at ' + s); b.click(); }, s);
  const named = t => ask(t => { const b = [...document.querySelectorAll('#title-screen button')].find(b => b.textContent.includes(t)); if (!b) throw Error('no button ' + t); b.click(); }, t);
  const type = t => ask(t => { const n = document.querySelector('#creatorName'); n.value = t; n.oninput(); }, t);
  const ready = async () => { await page.waitForFunction(() => typeof GAME !== 'undefined' && typeof linkedFrame === 'function' && document.readyState === 'complete', null, { timeout: 60000 }); await page.waitForSelector('#studio', { state: 'detached', timeout: 60000 }); };
  await page.goto(file); await ready();

  await named('New game'); await look('title-before', 800); await named('Create your owner'); step(await ask(() => CREATOR.opened()), 'the owner page opens from the title');
  step(await ask(() => !!document.querySelector('#creator [data-act=use]') && document.querySelectorAll('#creator .faces button').length === 4), 'four faces to begin with');
  await type('Sam <i>Reed'); await click('[data-page="1"]'); await click('.faces button:nth-child(4)'); await click('[data-set=skin][data-to="3"]'); await click('[data-step=build][data-by="1"]'); await click('[data-step=apron][data-by="1"]'); await look('owner', 5000);
  await click('[data-act=turn]'); await click('[data-act=use]');
  step(await ask(() => !CREATOR.opened() && titleUp && CREATOR.kept().owner.skin === 3 && CREATOR.kept().player === 'Sam iReed'), 'kept for the next game, without any markup');
  await named('Create your restaurant'); await click('[data-preset="Midnight Pie"]'); await type('Midnight Pie'); await look('storefront', 4000);
  step(await ask(() => FRONT.out && document.querySelector('.insets img').src.length > 2000), 'the street front, an apron and a menu');
  const logo = async (w, h, kind) => ask(async ([w, h, kind]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const d = x.createImageData(w, h); for (let i = 0; i < d.data.length; i++) d.data[i] = kind === 'noise' ? Math.random() * 256 : i % 4 === 3 ? 255 : 90; x.putImageData(d, 0, 0); const b = await new Promise(r => c.toBlob(r, 'image/png')); CREATOR.readLogo(new File([b], 'logo.png', { type: 'image/png' })); for (let i = 0; i < 60 && !document.querySelector('[data-mark=own]') && !document.querySelector('.problem'); i++) await new Promise(r => setTimeout(r, 200)); return [...document.querySelectorAll('[data-mark]')].map(b => b.dataset.mark).join() + '|' + (document.querySelector('.problem')?.textContent || ''); }, [w, h, kind]);
  step((await logo(900, 500, 'noise')).includes('own'), 'even a picture that cannot be squeezed well is made small enough');
  step(await ask(async () => { CREATOR.readLogo(new File(['<svg/>'], 'x.svg', { type: 'image/svg+xml' })); return /PNG or JPEG/.test(document.querySelector('.problem').textContent); }), 'and anything else is refused, and says why');
  await click('[data-mark=letter]'); await click('[data-tab=uniforms]'); await look('uniforms'); await click('[data-step="server.cut"][data-by="1"]');
  await click('[data-tab=interior]'); await click('[data-step="look.face"][data-by="1"]'); await look('interior'); await click('[data-act=use]');
  await look('title-after', 1200);
  step(await ask(() => titleUp && CREATOR.kept().brand.mark === 'letter' && CREATOR.kept().brand.server.cut === 'none' && CREATOR.kept().look.face === 1 && !FRONT.out), 'the design is kept too, and the title is back');

  await named('Sandbox'); await page.waitForFunction(() => engine.back.shown());
  step(await ask(() => { const r = document.getElementById('backroom').shadowRoot; return r.querySelector('#housename').value === 'Midnight Pie' && r.querySelector('#yourname').value === 'Sam iReed'; }), 'the names are filled in already');
  await ask(() => document.getElementById('backroom').shadowRoot.querySelector('#sites > *').click()); await page.waitForFunction(() => GAME.playing() && engine.company().owner);
  await page.waitForFunction(() => engine.restaurant().brand);
  step(await ask(() => { const r = engine.restaurant(), c = engine.company(); return r.name === 'Midnight Pie' && r.brand.colors[0] === '#1d2740' && r.cooks[0].name === 'Sam iReed' && c.owner.skin === 3 && r.floorPlan.look.face === 1 && MENU.cover !== null; }), 'the restaurant opens with its name, sign, menus, walls and owner');
  await ask(() => { GAME.tutorial.leave(); linkedOpen(); setRoomSpeed(3); });
  await page.waitForFunction(() => sim && sim.staff.some(a => a.avatar), null, { timeout: 30000 });
  step(await ask(() => { const you = sim.staff.find(a => a.you); return !!you.avatar.owner && you.avatar.aprons.length > 0; }), 'the owner cooks, in an apron');
  await look('dinner', 6000);
  step(await ask(() => !CREATOR.edit('owner')), 'nobody changes clothes in the middle of dinner');
  await ask(() => keepNow()); await page.reload(); await ready(); await ask(() => TITLE.hide(true)); await page.waitForFunction(() => GAME.playing());
  step(await ask(() => engine.restaurant().brand.mark === 'letter' && engine.company().owner.skin === 3 && MENU.cover !== null && !!sim), 'it is all there after closing the page in the middle of dinner');
  step(await ask(() => GAME.saves()[0].owner?.skin === 3), 'and the list of saves knows the face');
  await ask(() => TITLE.show()); await named('Load game'); await look('saves', 1500); await page.waitForFunction(() => document.querySelector('.saveFace')?.naturalWidth > 0, null, { timeout: 15000 }); step(true, 'and shows it');

  await page.close();
  const quick = await browser.newPage({ viewport: { width: 600, height: 340 } }); quick.on('pageerror', e => errors.push(e.message)); await quick.goto(file);
  await quick.waitForFunction(() => typeof GAME !== 'undefined' && typeof linkedFrame === 'function' && !document.getElementById('studio'), null, { timeout: 60000 });
  await quick.evaluate(() => localStorage.removeItem('one-street-look')); await quick.evaluate(() => GAME.startCareer({ background: 'chef', player: 'Robin' })); await quick.waitForTimeout(600);
  await quick.waitForFunction(() => typeof GAME !== 'undefined' && GAME.playing(), null, { timeout: 60000 });
  step(await quick.evaluate(() => engine.company().owner === null && engine.restaurant().brand === null && engine.restaurant().cooks[0].name === 'Robin'), 'a quick start makes neither, and is the same game as before');
  await quick.evaluate(() => { GAME.tutorial.leave(); window.done = CREATOR.edit('owner'); }); step(await quick.evaluate(() => window.done && CREATOR.opened()), 'and can make an owner later');
  await quick.evaluate(() => { document.querySelector('[data-act=use]').click(); }); await quick.waitForFunction(() => engine.company().owner); step(await quick.evaluate(() => engine.company().player === 'Robin' && !CREATOR.opened()), 'without losing their name');
  assert.deepStrictEqual(errors, []); await browser.close(); console.log('CREATORS PASS');
})().catch(e => { console.error(e); process.exit(1); });
