// The first evening of a career in a real browser: node tools/career-test.js [folder for pictures]
// It presses nothing that belongs to the look of a conversation: answers go through engine.do, as any screen's would.
const { chromium } = require('playwright'), path = require('path'), folder = process.argv[2];
const step = (ok, what) => { if (!ok) throw Error(what); console.log('ok', what); };
(async () => {
  const browser = await chromium.launch({ args:['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport:folder ? { width:1280, height:760 } : { width:560, height:340 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/WebGL|GPU|GL Driver/.test(m.text())) errors.push(m.text()); });
  const ask = (f, a) => page.evaluate(f, a), shot = async n => { if (folder) await page.screenshot({ path:path.join(folder, n + '.png') }); };
  await page.goto('file://' + path.resolve(__dirname, '../web/Restaurant3D.html'));
  await page.waitForFunction(() => typeof GAME !== 'undefined' && titleUp && !document.getElementById('studio'), null, { timeout:90000 });
  const r = await ask(() => { const now = Date.now; Date.now = () => 20270102; try { return GAME.startCareer({ background:'heir', player:'Sam Reed', difficulty:'standard' }); } finally { Date.now = now; } });      // the same first night every time: in one of nine she finds no table and comes the next day (probe-firstguest.js)
  step(r.ok && await ask(() => GAME.playing() && !titleUp), 'The Heir starts');
  await page.waitForFunction(() => STORY.talking()); await page.waitForTimeout(2500); await shot('heir-1');
  step(await ask(() => engine.story().now.lines.length && sceneAlive && CAMERA.playing()), 'somebody is talking, the staff are in the room and the camera moves');
  step(await ask(() => { const s = GAME.saves()[0]; return s.mode === 'career' && s.background === 'heir' && s.player === 'Sam Reed' && s.name === engine.restaurant().name; }), 'the save says who it is');
  await ask(() => { for (let i = 0; i < 9; i++) document.querySelector('#talk:not([hidden]) [data-go=next]')?.click(); });
  await page.waitForTimeout(600); await shot('heir-2');
  await ask(() => { document.querySelector('#talk [data-pick="0"]').click(); document.querySelector('#talk [data-go=done]').click(); });
  step(await ask(() => !STORY.talking() && !sceneAlive && !CAMERA.playing() && !engine.company().live), 'answered, and the room is yours'); await shot('heir-3');
  await page.reload(); await page.waitForFunction(() => typeof GAME !== 'undefined' && titleUp && !document.getElementById('studio'), null, { timeout:90000 });
  step(await ask(() => GAME.latest().mode === 'career' && GAME.continueLatest().ok && !titleUp && !engine.story().now && engine.story().aim.id === 'open'), 'it goes on where it was left');
  await ask(() => { linkedOpen(); setSpeed(12); });
  const met = await ask(async () => { for (let i = 0; i < 900 && sim && !sim.done; i++) { for(let j = 0; j < 20 && !STORY.talking(); j++) linkedTick(); STORY.look(); if (pending) { const p = pending; engine.answer(p.uid, p.safe); pending = null; } if (STORY.talking()) return engine.story().now?.id; } return null; });
  step(met === 'first-okafor', 'somebody is pointed out during dinner: ' + met); await page.waitForTimeout(1500); await shot('heir-4');
  const minute = await ask(() => engine.room().minute); await page.waitForTimeout(700);
  step(await ask(() => engine.room().minute) === minute, 'and dinner waits while they talk');
  await ask(() => { for (let i = 0; i < 9; i++) document.querySelector('#talk:not([hidden]) [data-go=next]')?.click(); });
  await ask(() => { for (let i = 0; i < 40 && sim && !sim.done; i++) { skipLinked(); if (pending) { const p = pending; console.log('asked: ' + p.uid); engine.answer(p.uid, p.safe); pending = null; } } }); await page.waitForFunction(() => !engine.company().live);   // a skip stops for anything that needs an answer await page.waitForTimeout(800); await shot('heir-5');
  step(await ask(() => /Sales.*Guests served.*Closing balance/.test(document.querySelector('.receipt')?.textContent) && document.getElementById('title').textContent === 'Service report'), 'then the report');
  await ask(() => { for (let i = 0; i < 9; i++) document.querySelector('#talk:not([hidden]) [data-go=next]')?.click(); });
  await ask(() => { document.querySelector('#guide [data-go=leave]')?.click(); showDesk(); });
  await page.waitForTimeout(500); await shot('heir-6');
  step(await ask(() => /wants a word/.test(document.getElementById('panel').textContent) && /Worth trying/.test(document.getElementById('panel').textContent)), 'somebody wants a word, and one thing is worth trying');
  await ask(() => toOffice('books')); step(await ask(() => engine.story().done.some(a => a.id === 'takings')), 'looking at the books is noticed');

  await ask(() => { TITLE.show(); GAME.startCareer({ background:'chef', player:'Sam Reed', difficulty:'standard' }); });
  await page.waitForTimeout(500); await page.waitForFunction(() => typeof GAME !== 'undefined' && typeof engine !== 'undefined' && engine.story()?.chapter === 'chef' && STORY.talking(), null, { timeout:90000 });
  await page.waitForTimeout(2500); await shot('chef-1'); await page.waitForTimeout(folder ? 4500 : 0); await shot('chef-2');
  step(await ask(() => GAME.latest().background === 'chef' && GAME.saves().filter(s => s.saved).length === 2), 'The Chef starts beside it, in its own place');
  await ask(() => { for (let i = 0; i < 12; i++) document.querySelector('#talk:not([hidden]) [data-go=next]')?.click(); document.querySelector('#talk [data-pick="0"]').click(); document.querySelector('#talk [data-go=done]').click(); });
  step(await ask(() => !STORY.talking() && engine.company().cash === 9000), 'answered, with $9,000 and the keys'); await page.waitForTimeout(600); await shot('chef-3');
  await ask(() => { TITLE.show(); GAME.startCareer({ background:'entrepreneur', player:'Sam Reed', difficulty:'standard' }); });
  await page.waitForTimeout(500); await page.waitForFunction(() => typeof GAME !== 'undefined' && typeof engine !== 'undefined' && engine.story()?.chapter === 'entrepreneur' && STORY.talking(), null, { timeout:90000 });
  await page.waitForTimeout(folder ? 7000 : 500); await shot('owner-1');
  step(await ask(() => GAME.latest().background === 'entrepreneur' && GAME.saves().filter(s => s.saved).length === 3 && GAME.backgrounds().every(b => b.ready)), 'The Entrepreneur in the third place, and nobody is left to come');
  await ask(() => { for (let i = 0; i < 12; i++) document.querySelector('#talk:not([hidden]) [data-go=next]')?.click(); document.querySelector('#talk [data-pick="1"]').click(); document.querySelector('#talk [data-go=done]').click(); });
  step(await ask(() => !STORY.talking() && engine.company().cash === 38000), 'answered, with $38,000 and six people waiting'); await page.waitForTimeout(600); await shot('owner-2');
  step(!errors.length, 'no errors ' + errors.join('; '));
  await browser.close(); console.log('CAREER TEST PASS');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
