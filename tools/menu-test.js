// The door (web/room/door.js) in a real browser: node tools/menu-test.js [folder for pictures]
// Presses nothing on the title screen, so it holds whatever the menu looks like. Needs playwright; build the game first.
const { chromium } = require('playwright'), path = require('path'), assert = require('assert');
const file = 'file://' + path.resolve(__dirname, '../web/Restaurant3D.html'), shots = process.argv[2];
const step = (ok, text) => { assert(ok, text); console.log('ok', text); };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: shots ? { width: 1280, height: 760 } : { width: 560, height: 340 } }), errors = [];
  if (!shots) await page.addInitScript(() => { const raf = requestAnimationFrame.bind(window); window.requestAnimationFrame = f => setTimeout(() => raf(f), 200); });      // nobody is looking: draw less, run faster
  page.on('pageerror', e => errors.push(e.message));
  const ready = () => page.waitForFunction(() => typeof GAME !== 'undefined' && typeof linkedFrame === 'function' && document.readyState === 'complete', null, { timeout: 60000 });
  const look = async name => { if (shots) { await page.waitForTimeout(2500); await page.screenshot({ path: path.join(shots, name + '.png') }); } };
  const ask = (f, a) => page.evaluate(f, a);
  await page.goto(file); await ready(); await page.waitForSelector('#studio', { state: 'detached', timeout: 60000 });

  step(await ask(() => titleUp && !GAME.playing() && GAME.latest() === null && !GAME.continueLatest().ok), 'a first start shows the menu and has nothing to continue');
  step(await ask(() => GAME.saves().length === 3 && GAME.saves().every(s => !s.saved)), 'three empty places');
  step(await ask(() => GAME.backgrounds().map(b => b.id).join() === 'heir,chef,entrepreneur' && GAME.difficulties().length === 3), 'three backgrounds and three difficulties');
  step(await ask(() => !GAME.startCareer({}).ok && !GAME.startCareer({ background: 'heir', difficulty: 'x' }).ok && !GAME.load(2).ok && !GAME.load(9).ok && !GAME.remove(9).ok && !GAME.quit().ok), 'wrong questions get a sentence, not a crash');

  await ask(() => { GAME.scene.alive(true, { tables: 6 }); window.ended = null; GAME.scene.play([{ from: [3, 1.1, 2.6], to: [1, 1.1, 2], look: 'room', seconds: 60 }]).then(r => window.ended = r); });
  await page.waitForTimeout(700); await look('scene');
  step(await ask(() => GAME.scene.playing() && inside && people.children.length > 0 && !sim), 'guests eat behind the menu, and no service is running');
  const a = await ask(() => eye.position.x); await page.waitForTimeout(1500);
  step(await ask(a => eye.position.x < a, a), 'the camera moves');
  await ask(() => GAME.scene.stop()); await ask(() => GAME.scene.alive(false));
  step(await ask(() => window.ended === 'stopped' && !inside && !people.children.length && !engine.company().live && engine.company().day === 0), 'and it all goes away without touching the restaurant');
  step(await ask(() => { GAME.sound({ music: .4 }); return GAME.sound().music === .4; }), 'sound settings');
  await ask(() => GAME.settings()); step(await ask(() => !!document.querySelector('dialog[open]')), 'the sound window opens'); await ask(() => document.querySelector('dialog[open]').close());

  const sandbox = async name => {
    await page.waitForFunction(() => engine.back.shown());
    await ask(name => { const r = document.getElementById('backroom').shadowRoot, i = r.querySelectorAll('#setup input'); i[1].value = name; i[1].dispatchEvent(new Event('input')); r.querySelector('#sites > *').click(); }, name);
    await page.waitForFunction(() => GAME.playing());
  };
  step(await ask(() => GAME.startSandbox().ok), 'the sandbox opens'); await sandbox('Blue Door');
  const s = await ask(() => GAME.saves()[0]);
  step(s.name === 'Blue Door' && s.mode === 'sandbox' && s.latest && s.savedAt > 0 && s.day === 0, 'and is described: ' + JSON.stringify(s));
  step(await ask(() => !GAME.startSandbox({ slot: 1 }).ok), 'a taken place is not written over unless asked');
  await ask(() => TITLE.show()); step(await ask(() => titleUp && GAME.continueLatest().ok && !titleUp), 'continue');
  await ask(() => { TITLE.show(); GAME.startSandbox(); }); await page.waitForTimeout(500); await ready();
  await page.waitForFunction(() => engine.back.slot === 2); await sandbox('Second Place');
  step(await ask(() => GAME.latest().name === 'Second Place' && GAME.saves()[0].name === 'Blue Door'), 'a second restaurant goes in the next place');
  const copy = await ask(() => GAME.copyOut(1));
  step(await ask(t => GAME.bringIn(t).slot === 3 && GAME.saves()[2].name === 'Blue Door' && !GAME.bringIn(t).ok && !GAME.startSandbox().ok, copy), 'a copy comes back in, and a full shelf says so');
  step(await ask(() => GAME.remove(3).ok && !GAME.saves()[2].saved), 'removed');
  await ask(() => GAME.load(1)); await page.waitForTimeout(500); await ready(); await page.waitForFunction(() => engine.back.slot === 1);
  step(await ask(() => GAME.playing() && !titleUp && engine.restaurant().name === 'Blue Door'), 'another save loads straight into the room');

  await ask(() => { engine.tutorialSteps.splice(0, 99, { id:'menu', title:'T', body:'{dish} costs {plate}.', where:'menu', point:'.tab[data-tab=menu]', done:{ on:'menu' } }, { id:'cook', title:'T', body:'B', point:{ person:'cook' }, ask:'Ask the Advisor.', done:{ noticed:'advisor' } }, { id:'end', title:'T', body:'B', point:'#nothing' }); });
  step(await ask(() => GAME.tutorial.now() === null && GAME.tutorial.start().ok && GAME.tutorial.now().id === 'menu' && !/[{}]/.test(GAME.tutorial.now().body)), 'a tutorial starts');
  await ask(() => { toOffice('books'); }); await page.waitForTimeout(500); step(await ask(() => !GAME.tutorial.now().did && GAME.tutorial.spot().width > 0 && GAME.tutorial.where('[data-card=the-books]').width > 0), 'it can point at a page of the office');
  await ask(() => { document.getElementById('backroom').shadowRoot.querySelector('.tab[data-tab=menu]').click(); });
  await page.waitForFunction(() => GAME.tutorial.now().did, null, { timeout: 5000 }); step(true, 'and notices when the page is opened by its own tab');
  await ask(() => { document.getElementById('backroom').shadowRoot.querySelector('.deskbar button').click(); GAME.tutorial.next(); }); await page.waitForTimeout(500);
  step(await ask(() => GAME.tutorial.now().id === 'cook' && !GAME.tutorial.now().did && GAME.tutorial.now().point.person), 'then somebody in the room');
  await ask(() => NOTICE.what('advisor')); step(await ask(() => GAME.tutorial.now().did && GAME.tutorial.next().ok && GAME.tutorial.spot() === null && GAME.tutorial.now().last), 'what is not there is nowhere, not a crash');
  await ask(() => GAME.tutorial.next()); step(await ask(() => GAME.tutorial.now() === null), 'and it ends');

  await ask(() => { window.wasSet = Storage.prototype.setItem; window.kept = localStorage.length + JSON.stringify(localStorage).length; Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; engine.do('setPrice', { dish: engine.restaurant().menu[0].id, price: 21 }); keepLinked(); });
  step(await ask(() => /not being saved/.test(document.getElementById('unsaved')?.textContent) && localStorage.length + JSON.stringify(localStorage).length === window.kept), 'when the browser is full it says so, and the last save is still there'); await look('unsaved');
  await ask(() => { Storage.prototype.setItem = window.wasSet; keepLinked(); }); step(await ask(() => !document.getElementById('unsaved') && GAME.playing()), 'and stops saying so when there is room');
  const old = await ask(() => GAME.copyOut(1)); await ask(() => { newGame(); }); await page.waitForTimeout(700); await ready(); await page.waitForFunction(() => engine.back.slot === 3);
  step(await ask(t => GAME.copyOut(1) === t && GAME.saves()[1].name === 'Second Place', old), 'opening a new restaurant never writes over the one it follows');
  step(!errors.length, 'no errors ' + errors.join('; '));
  await browser.close(); console.log('MENU TEST PASS');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
