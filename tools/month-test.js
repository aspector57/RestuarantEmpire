// Thirty evenings of a career on the real screen: node tools/month-test.js heir|chef|entrepreneur [folder for pictures]
// Every conversation is read with its own buttons, and has to fit, with somebody to look at. The rules side: tools/probe-month.js.
const { chromium } = require('playwright'), path = require('path'), [, , id, folder] = process.argv;
const step = (ok, what) => { if (!ok) throw Error(what); console.log('ok', what); };
(async () => {
  const browser = await chromium.launch({ args:['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport:folder ? { width:1280, height:760 } : { width:720, height:440 } }), errors = [], wrong = [], seen = [], heard = new Set();
  if (!folder) await page.addInitScript(() => { const raf = requestAnimationFrame.bind(window); window.requestAnimationFrame = f => setTimeout(() => raf(f), 500); });      // nobody is looking: draw less, run faster
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/WebGL|GPU|GL Driver/.test(m.text())) errors.push(m.text()); });
  const ask = (f, a) => page.evaluate(f, a);
  await page.goto('file://' + path.resolve(__dirname, '../web/Restaurant3D.html'));
  await page.waitForFunction(() => typeof GAME !== 'undefined' && titleUp && !document.getElementById('studio'), null, { timeout:120000 });
  step(await ask(b => GAME.startCareer({ background:b, player:'Sam Reed', difficulty:'standard' }).ok, id), id + ' starts');
  await page.exposeFunction('takePicture', async name => { await page.waitForTimeout(3200); await page.screenshot({ path:path.join(folder, `${id}-${name}.png`) }); });
  // A whole evening inside the page: asking it questions one at a time from here is most of the work.
  const evening = pictures => page.evaluate(async pictures => {
    const wrong = [], seen = [], day = engine.company().day, $$ = q => document.querySelector(q);
    const talk = async () => {                               // read whatever is being said, to the end
      for (let n = 0; n < 12; n++) {
        STORY.look(); if (!STORY.talking()) return;
        const b = engine.story().now, key = b.id; seen.push(key);
        if (b.shots.length && !CAMERA.playing()) wrong.push(key + ': the camera has nothing to look at');
        for (let i = 0; i < 30 && STORY.talking() && (engine.story().now?.id === key || $$('#talk [data-go=done]')); i++) {
          const t = $$('#talk'), r = t.querySelector('.box').getBoundingClientRect(), on = $$('#talk [data-go=done], #talk [data-go=next], #talk [data-pick]:not([disabled])');
          if (/undefined|null|NaN|[{}]/.test(t.textContent)) wrong.push(key + ' says: ' + t.textContent.slice(0, 90));
          if (r.top < -1 || r.bottom > innerHeight + 1 || r.left < -1 || r.right > innerWidth + 1) wrong.push(key + ' does not fit: ' + [r.top, r.bottom, innerHeight].map(Math.round));
          if (!on) { wrong.push(key + ' has no way on'); return; }
          if (pictures && ($$('#talk [data-pick]') || /^month|[wW]eek$/.test(key) && i === 0)) await takePicture(String(day + 1).padStart(2, '0') + '-' + key);
          on.click();
        }
      }
      wrong.push(`day ${day}: it never stops talking`);
    };
    await talk();
    const heard = engine.story().overheard.map(o => o.id);
    if (heard.length) { for (let n = 0; n < 40 && !$$('#overheard'); n++) { STORY.frame(); await new Promise(r => setTimeout(r, 50)); } const o = $$('#overheard'), r = o?.getBoundingClientRect(); if (!o || !r.width || r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) wrong.push(heard[0] + ' was not seen in the room'); }
    for (let n = 0, b; n < 6 && (b = $$('#panel .word')); n++) { b.click(); await talk(); }
    linkedOpen();
    for (let n = 0; n < 80 && engine.company().live; n++) { skipLinked(); if (pending) { engine.answer(pending.uid, pending.safe); pending = null; } const w = engine.story().waiting.find(w => w.at === 'service'); if (w) STORY.open(w.id); await talk(); }
    if (day === 29 && !/Rent.*Running costs.*Cash change/.test($$('.receipt').textContent)) wrong.push('the report does not say where the rent went');
    if (pictures && day === 29) await takePicture('30-report');
    if (engine.company().day !== day + 1) wrong.push(`day ${day + 1} did not end`);
    await talk(); for (const o of engine.story().overheard) heard.push(o.id); return { wrong, seen, heard, closed:engine.company().closed };
  }, pictures);
  for (let day = 0; day < 30; day++) { const r = await evening(!!folder); seen.push(...r.seen); r.heard.forEach(x => heard.add(x)); wrong.push(...r.wrong); if (r.closed || wrong.length) { console.log('   stopped on day', day + 1); break; } }
  const end = seen.filter(x => /^month-/.test(x)); console.log('   heard:', seen.join(' ')); console.log('   in passing:', [...heard].join(' '));
  step(new Set(seen).size === seen.length && seen.length >= 14 && heard.size >= 7, `${seen.length} conversations, none of them twice, and ${heard.size} remarks in passing`);
  step(end.length === 1, 'the month ends once: ' + end); step(!wrong.length, 'every one fits and reads ' + wrong.slice(0, 6).join('; '));
  step(await ask(() => GAME.saves()[0].day === 30 && !document.getElementById('unsaved')), 'and day 30 is saved'); step(!errors.length, 'no errors ' + errors.slice(0, 4).join('; '));
  await browser.close(); console.log('MONTH TEST PASS');
})().catch(e => { console.error('FAIL', id, e.message); process.exit(1); });
