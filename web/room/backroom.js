// The rules and every management screen of the original game, private to this closure.
// The screens are web/pass.html itself, drawn in a panel of its own, so there is only one copy of them.
const engine=((outer,store)=>{
 const real=typeof outer.createElement==='function',SLOT_KEY='one-street-3d-slot';
 // Three restaurants can be kept, each in its own drawer. The first drawer has the name it always had.
 const drawer=n=>n===1?'one-street-3d:':'one-street-3d-'+n+':';
 const slot=(()=>{const n=+(store()?.getItem(SLOT_KEY)||1);return [1,2,3].includes(n)?n:1})(),shelf=drawer(slot);
 // Without a browser (tests) the screens talk to something that swallows everything.
 const hush=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>'':k===Symbol.iterator?function*(){}:k==='length'?0:hush,set:()=>true,apply:()=>hush,construct:()=>hush});
 let host=null,root=hush,entered=false;
 if(real){
  host=outer.createElement('div');host.id='backroom';host.hidden=true;outer.body.append(host);
  root=host.attachShadow({mode:'open'});
  root.innerHTML='<div class="desktop"><div class="deskbar"><b></b><button type="button" class="btn primary">Back to the restaurant</button></div><div class="pagebody">'+/* PAGE BODY */+'</div></div>';
 }
 const document=real?{querySelector:q=>root.querySelector(q),querySelectorAll:q=>root.querySelectorAll(q),getElementById:q=>root.getElementById(q),
  createElement:n=>outer.createElement(n),addEventListener:(n,f)=>root.addEventListener(n,f),documentElement:host,body:host}:hush;
 // Its own drawer, so a career in the 2D game in the same browser is never touched.
 const localStorage={getItem:k=>store()?.getItem(shelf+k)??null,setItem:(k,v)=>{if(entered)store()?.setItem(shelf+k,v)},removeItem:k=>store()?.removeItem(shelf+k)};
 // The room keeps the time. The page's own clock never runs here.
 const requestAnimationFrame=()=>0,cancelAnimationFrame=()=>{};
 const window={addEventListener(){}};

/* CORE */
/* PAGE */

 let wanted=null,left=()=>{},began=()=>{},unsaved=()=>{};
 const shown=()=>!!host&&!host.hidden;
 page.changed=()=>{if(shown())render()};
 page.goTo=tab=>{TAB=wanted=tab};
 page.entered=()=>{entered=true;unsaved(saveGame());try{localStorage.setItem('when',String(Date.now()))}catch{}hide();began()};
 function show(title){if(!host)return;host.hidden=false;root.querySelector('.deskbar b').textContent=title;root.querySelector('.desktop').scrollTop=0}
 function hide(){if(host)host.hidden=true}
 if(real)root.querySelector('.deskbar button').onclick=()=>{hide();left()};
 return Object.freeze({...SIM,
  back:Object.freeze({
   shown,
   listen(onLeave,onEntered){left=onLeave;began=onEntered},
   onSaved(f){unsaved=f},                                  // told after every save whether it worked
   tab:()=>shown()&&!$('#game').hidden?TAB:null,           // the page of the office on screen
   find:q=>shown()?root.querySelector(q):null,
   open(tab){if(LIVE)return false;TAB=tab||TAB;wanted=null;$('#setup').hidden=true;$('#game').hidden=false;if(real){const b=root.querySelector('.deskbar button');b.hidden=false;b.textContent='Back to the restaurant'}show(SIM.restaurant().name);render();return true},
   setup(){
    $('#setup').hidden=false;$('#game').hidden=true;
    if(real){$('#continuebox')?.remove();buildContinue($('#chefs'));buildSitePicker();const b=root.querySelector('.deskbar button');b.hidden=false;b.textContent=entered?'Back to the restaurant':'Back to the title'}
    show('Open a restaurant');
   },
   wanted(){const t=wanted;wanted=null;return t},
   lesson(){tutorialAdvanceIfDone();const t=G.tutorial,s=t&&t.active&&TUTORIAL_STEPS[t.step];return s?{at:t.step+1,of:TUTORIAL_STEPS.length,tab:s.tab,id:s.id,title:s.title,body:typeof s.body==='function'?s.body():s.body}:null},
   skipLesson:()=>tutorialSkip(),
   saved:()=>hasSave(),
   slot,
   entered:()=>entered,
   slots:()=>[1,2,3].map(n=>{
    const text=store()?.getItem(drawer(n)+SAVE_KEY);if(!text)return {n,saved:false};
    try{const s=JSON.parse(text),at=s.sites[s.active]||s.sites[0];return {n,saved:true,name:at.name,day:s.closed?s.closed.day:s.day,cash:s.cash,stars:s.goals?.stars||0,closed:!!s.closed,
      player:s.chefName||null,background:s.chapter?.id||null,mode:s.chapter?'career':'sandbox',difficulty:s.difficulty||'standard',street:at.site?.name||null,restaurants:s.sites.length,savedAt:+(store().getItem(drawer(n)+'when')||0)||null}}
    catch{return {n,saved:false,broken:true}}
   }),
   choose(n){store()?.setItem(SLOT_KEY,String(n))},
   forget(n){
    if(n===slot)entered=false;                           // or leaving the page would write it back
    store()?.removeItem(drawer(n)+SAVE_KEY);store()?.removeItem(drawer(n)+'evening');store()?.removeItem(drawer(n)+'when');
    if(n===1)store()?.removeItem('one-street-sim-v1');
   },
   copy:n=>JSON.stringify({game:'The Pass',save:JSON.parse(store().getItem(drawer(n)+SAVE_KEY)),evening:JSON.parse(store().getItem(drawer(n)+'evening')||'{}')}),
   bring(n,text){
    let f;try{f=JSON.parse(text)}catch{return {ok:false,why:'That file is not a saved restaurant.'}}
    if(!f||f.game!=='The Pass'||!f.save||!Array.isArray(f.save.sites)||!f.save.sites.length)return {ok:false,why:'That file is not a saved restaurant.'};
    if(f.save.v>SAVE_VERSION)return {ok:false,why:'That restaurant was saved by a newer version of the game.'};
    try{store().setItem(drawer(n)+SAVE_KEY,JSON.stringify(f.save));store().setItem(drawer(n)+'evening',JSON.stringify(f.evening||{}))}
    catch{store().removeItem(drawer(n)+SAVE_KEY);store().removeItem(drawer(n)+'evening');return {ok:false,why:'There is no room left in this browser for another restaurant. Delete one you no longer play, or use the desktop app.'}}
    return {ok:true};
   },
   keep(extra){
    if(!entered)return true;
    const had=localStorage.getItem(SAVE_KEY);let fine=saveGame();
    // A full drawer must not stop the game, and must not go unsaid.
    try{
     if(localStorage.getItem(SAVE_KEY)!==had||!localStorage.getItem('when'))localStorage.setItem('when',String(Date.now()));
     if(extra)localStorage.setItem('evening',JSON.stringify(extra));
    }catch{fine=false}
    unsaved(fine);return fine;
   },
   evening(){try{return JSON.parse(localStorage.getItem('evening'))||{}}catch{return {}}},
   /* A career starts without the setup screen: the restaurant is already there. */
   career(o){SIM.start({seed:(Date.now()^0x9e3779b9)>>>0,background:o.background,difficulty:o.difficulty,chefName:o.player,name:o.restaurant,guided:o.guided});page.entered()},
   resume(old){
    let save=old;try{save??=JSON.parse(localStorage.getItem(SAVE_KEY))}catch{return {ok:false,why:'That save could not be read. It has been left as it was.'}}
    const r=SIM.load(save);if(r.ok)entered=true;return r;
   }
  })
 });
// The desktop app keeps saves as files and hands the page a store of its own.
})(document,()=>{try{return globalThis.DESK?.store||localStorage}catch{return null}});
