/* The guided start when things do not go in order: leaving, reloading, skipping, replaying, a blocked
 * browser store, an interrupt halfway, and every opening restaurant's words.  node tools/tour-edges.cjs */
const {chromium}=require('playwright');const U='file://'+require('path').resolve(__dirname,'../web')+'/';
(async()=>{const b=await chromium.launch();const out=[];let errs=[];const ok=(n,v)=>out.push((v?'ok   ':'FAIL ')+n);
const fresh=async(o={},init)=>{const c=await b.newContext({viewport:{width:1280,height:860},...o});const p=await c.newPage();if(init)await p.addInitScript(init);p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto(U+'pass.html');return p};
const id=p=>p.evaluate(()=>TOUR&&TOUR.step?TOUR.step.id:null);const nx=p=>p.click('#tour [data-do=next]');
const skipTo=async(p,w)=>{for(let i=0;i<40&&await id(p)!=w;i++){const s=await p.$('#tour [data-do=skip]');await(s||await p.$('#tour [data-do=next]')).click();await p.waitForTimeout(120)}return await id(p)==w};
await Promise.all([
(async()=>{const p=await fresh();const r=await p.evaluate(()=>{const o=[];for(const c of CONCEPTS)for(const s of SITES){chosenChef='cook';start(s,c.id);
  const before=forecastDay().covers;
  for(const k of TOUR_STEPS){if(k.when&&!k.when())continue;const t={};try{if(k.enter)k.enter(t);for(const v of[k.title,k.body,k.turn]){const q=typeof v=='function'?v(t):v;if(/undefined|NaN|Infinity|null|nothing here that can cook/.test(q||''))o.push(c.id+'/'+s.id+' '+k.id+': '+q.slice(0,80))}
   if(k.id=='hours'&&t.better){const w=G.windows;G.windows=t.better.w;if(forecastDay().covers<=before||advise().some(a=>a.id=='menu'))o.push(c.id+'/'+s.id+' sent to worse hours');G.windows=w}}catch(x){o.push(k.id+' threw '+x.message)}}}return o});
 ok('every opening restaurant reads properly '+r.join('; '),!r.length)})(),
(async()=>{let p=await fresh();await p.click('#firsttime button');await p.click('[data-do=begin]');ok('skipping tab steps still opens the tab',await skipTo(p,'staff')&&await p.$('#teamcard'));
 await p.keyboard.press('Escape');await p.waitForTimeout(200);ok('Esc leaves',!await p.$('#tour'));ok('button says carry on',/Carry on/.test(await p.textContent('#tourbtn')));
 await p.click('#tourbtn');await p.waitForTimeout(200);ok('carries on at same step',await id(p)=='staff');
 await p.keyboard.press('ArrowRight');await p.waitForTimeout(150);ok('arrow next',await id(p)=='hire');await p.keyboard.press('ArrowLeft');await p.waitForTimeout(150);ok('arrow back',await id(p)=='staff');
 await p.evaluate(()=>{if(typeof saveGame=='function')saveGame()});await p.reload();const cont=await p.$('button:has-text("Carry on —")');ok('Continue offered after reload',!!cont);ok('no first-time box beside a save',!await p.$('#firsttime button'));
 if(cont){await cont.click();await p.waitForTimeout(300);ok('tour not forced on continue',!await p.$('#tour'));await p.click('#tourbtn');await p.waitForTimeout(200);ok('resumes after reload',await id(p)=='staff')}
 ok('skip doors lands on advisor',await skipTo(p,'doors')&&(await p.click('#tour [data-do=skip]'),await p.waitForTimeout(200),await id(p)=='advisor'));
 ok('finishes',await (async()=>{for(let i=0;i<5&&await p.$('#tour [data-do=next]');i++){await nx(p);await p.waitForTimeout(150)}const f=await p.$('[data-do=end]');if(f)await f.click();await p.waitForTimeout(200);return f&&!await p.$('#tour')})());
 const n=await p.evaluate(()=>{for(let i=0;i<12;i++)advance(1,true);G.interrupt=null;render();return G.day});await p.click('#tourbtn');await p.waitForTimeout(200);const beg=await p.$('[data-do=begin]');if(beg)await beg.click();
 ok('replay on day '+n+' reaches doors',await skipTo(p,'doors'));await p.click('#doorsBtn');await p.waitForTimeout(300);ok('replay watches',await id(p)=='watch'||!!await p.evaluate(()=>G.interrupt));
 await p.click('#tour [data-do=skip]');await p.waitForTimeout(400);ok('skip watch closes the night -> receipt',await id(p)=='receipt'&&!await p.evaluate(()=>!!LIVE));out.push('     '+(await p.innerText('#tour .docket')).replace(/\s+/g,' ').slice(0,120))})(),
(async()=>{let p=await fresh();await p.click('#firsttime button');await p.click('[data-do=begin]');await skipTo(p,'doors');await p.click('#doorsBtn');await p.waitForTimeout(300);await p.keyboard.press('Escape');await p.waitForTimeout(150);ok('leaving mid-night keeps night',await p.evaluate(()=>!!LIVE));await p.click('#closeBtn');await p.waitForTimeout(200);await p.click('#tourbtn');await p.waitForTimeout(300);ok('resume after closing: '+await id(p),['receipt','after','doors'].includes(await id(p)))
 // interrupt
 await p.evaluate(()=>{if(!TOUR)tourOpen();tourGo(TOUR_STEPS[0]);G.interrupt={title:'Test',body:'x',acts:[{label:'OK',fn:()=>{}}]};render()}).catch(e=>out.push('     int '+e.message.slice(0,90)));await p.waitForTimeout(600);ok('interrupt closes back to the step',await (async()=>{await p.click('#interruptSlot .acts button');await p.waitForTimeout(300);return await id(p)=='cash'&&/money you have/.test(await p.innerText('#tour .docket'))})());out.push('     interrupt: '+(await p.innerText('#tour .docket')).replace(/\s+/g,' ').slice(0,90))})(),
(async()=>{let p=await fresh();await p.click('#firsttime button');await p.click('[data-do=decline]').catch(async()=>{await p.click('#tour button:has-text("work it out")')});await p.waitForTimeout(200);ok('decline closes',!await p.$('#tour'));ok('decline leaves button',/Show me around/.test(await p.textContent('#tourbtn')))})(),
(async()=>{let p=await fresh({},()=>{Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}})});await p.click('#firsttime button');await p.click('[data-do=begin]');ok('works with storage blocked',await skipTo(p,'forecast'))})(),
(async()=>{let p=await fresh({reducedMotion:'reduce'});await p.click('#firsttime button');await p.click('[data-do=begin]');ok('reduced motion',await skipTo(p,'forecast'));const r=await p.evaluate(()=>{const s=tourTarget();return s.top>=0&&s.top+s.height<=innerHeight});ok('target in view',r)
  // blocked clicks outside
 const d0=await p.evaluate(()=>G.day);await p.mouse.click(120,300);ok('dimmed page does not take clicks',await p.evaluate(d=>G.day==d&&!LIVE,d0))})(),
(async()=>{const c=await b.newContext({viewport:{width:1280,height:860}});const p=await c.newPage();p.on('pageerror',e=>errs.push('onestreet '+e.message));await p.goto(U+'onestreet.html');await p.click('#begin');await p.waitForTimeout(300);ok('onestreet offers tour',!!await p.$('[data-do=begin]'));await p.click('[data-do=begin]');ok('onestreet reaches doors',await skipTo(p,'doors'))})()
].map(x=>x.catch(e=>out.push('FAIL CRASH '+e.message.slice(0,200)))));
console.log(out.join('\n'),'\nerrors',errs);await b.close();process.exit(errs.length||out.some(x=>x.startsWith('FAIL'))?1:0)})()
