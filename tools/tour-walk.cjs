/* Plays the guided start the way a person would, pressing the real buttons, and reports anything
 * off screen, covered, missing or stuck. A screenshot of every step goes to $SHOTS.
 *   node tools/tour-walk.cjs d 1280 860
 *   node tools/tour-walk.cjs m 390 844 business-district fine-dining cook dark
 * Arguments: picture prefix, width, height, then optionally street, concept, chef, light|dark, and 0
 * for no pictures. With no street it presses "Start here". */
const {chromium}=require('playwright');const S=(process.env.SHOTS||require('os').tmpdir())+'/';
const [,,pre,w,h,site,concept,chef,scheme,shots]=process.argv;
(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:+w,height:+h},colorScheme:scheme||'light',hasTouch:+w<500});const p=await c.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()=='error'&&errs.push(m.text()));
await p.goto('file://'+require('path').resolve(__dirname,'../web/pass.html'));
if(shots!=='0')await p.screenshot({path:S+pre+'_00setup.png'});
if(site){await p.evaluate(([s,c,k])=>{chosenChef=k||'cook';start(SITES.find(x=>x.id==s),c)},[site,concept,chef])}else await p.click('#firsttime button');
let n=1;const log=[];
const snap=async id=>{await p.waitForTimeout(shots==='0'?520:1100);if(shots!=='0')await p.screenshot({path:S+pre+'_'+String(n).padStart(2,'0')+id+'.png'});n++;
 const g=await p.evaluate(()=>{const d=TOUR&&TOUR.docket.getBoundingClientRect(),r=TOUR&&TOUR.step&&!TOUR.step.kind?tourTarget():null;
  const o=r&&Math.max(0,Math.min(d.right,r.left+r.width)-Math.max(d.left,r.left))*Math.max(0,Math.min(d.bottom,r.top+r.height)-Math.max(d.top,r.top));
  const vis=r?Math.max(0,Math.min(innerHeight,r.top+r.height)-Math.max(0,r.top)):null;
  return {d:d&&[d.left,d.top,d.right,d.bottom].map(Math.round),off:d&&(d.top<0||d.bottom>innerHeight||d.left<0||d.right>innerWidth),scrolls:TOUR.docket.scrollHeight>TOUR.docket.clientHeight+2,cover:r?Math.round(o/(r.width*Math.min(r.height,innerHeight))*100):null,vis:r&&Math.round(vis/Math.min(r.height,innerHeight)*100),missing:!!(TOUR.step&&!TOUR.step.kind&&!r),t:TOUR.docket.innerText.replace(/\s+/g,' ')}});
 log.push(id+' '+(g.off?'OFFSCREEN ':'')+(g.missing?'MISSING ':'')+(g.scrolls?'scrolls ':'')+'cover'+g.cover+'% vis'+g.vis+'% | '+g.t)};
await snap('card');await p.click('[data-do=begin]');
for(let i=0;i<60;i++){const st=await p.evaluate(()=>TOUR&&TOUR.step?{id:TOUR.step.id,stop:!!G.interrupt,wait:!!TOUR.docket.querySelector('[data-do=skip]')}:null);
 if(!st)break;await snap(st.stop?'INTERRUPT':st.id);
 if(st.stop){await p.click('#interruptSlot .acts button:last-child');continue}
 if(!st.wait){await p.click('#tour [data-do=next]');continue}
 if(st.id=='tabs')await p.click('.tab[data-tab=menu]');else if(st.id=='teamtab')await p.click('.tab[data-tab=team]');else if(st.id=='buildtab')await p.click('.tab[data-tab=build]');
 else if(st.id=='price'){const r=await p.$eval('.dish[data-dish="'+await p.evaluate(()=>TOUR.t.dish)+'"] input[type=range]',e=>{const r=e.getBoundingClientRect();return[r.left,r.top+r.height/2,r.width,(e.value-e.min)/(e.max-e.min)]});await p.mouse.move(r[0]+r[2]*r[3],r[1]);await p.mouse.down();await p.mouse.move(r[0]+r[2]*(r[3]+.03),r[1],{steps:4});await p.mouse.up();await snap('price-done');await p.click('#tour [data-do=next]')}
 else if(st.id=='hours'){const nm=await p.evaluate(()=>TOUR.t.better.name);await p.click('#hourscard .seg >> text="'+nm+'"');await snap('hours-done');await p.click('#tour [data-do=next]')}
 else if(st.id=='doors')await p.click('#doorsBtn');
 else if(st.id=='watch'){await p.click('[data-speed="12"]');await snap('watch-live');if(await p.evaluate(()=>!!LIVE&&!G.interrupt))await p.click('#closeBtn')}
 else {log.push('STUCK '+st.id);break}
 await p.waitForTimeout(200)}
await snap('finish');await p.click('[data-do=end]');await p.waitForTimeout(300);if(shots!=='0')await p.screenshot({path:S+pre+'_99after.png'});
console.log([pre,site,concept,chef].join(' '));if(shots!=='0'||1)console.log(log.join('\n'));console.log('errors',errs,'left',await p.$('#tour')?'YES':'no',await p.textContent('#tourbtn'),await p.evaluate(()=>localStorage['thepass.tour.v1']));await b.close()})().catch(e=>{console.log('CRASH',pre,e.message.slice(0,400));process.exit(1)})
