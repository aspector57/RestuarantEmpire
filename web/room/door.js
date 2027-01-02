/* THE DOOR -- everything a menu may ask of the game. A menu needs nothing but GAME. Agreed in docs/menu-handoff.md:
   adding is free; changing or removing anything here has to be agreed there first.
   Everything that acts returns { ok, why }. `why` is a sentence for the player. Nothing here draws a menu. */
const GAME=(()=>{
 let looks=null;                                            // what the player made on the title, for the game about to begin
 const ok=(more)=>({ok:true,why:null,...more}),no=why=>({ok:false,why}),PENDING='one-street-start';
 const box=()=>{try{return typeof sessionStorage!=='undefined'?sessionStorage:null}catch{return null}};
 const clean=(s,n)=>String(s??'').replace(/[<>\u0000-\u001f]/g,'').trim().slice(0,n);
 const FULL='All three places are taken. Delete a restaurant to make room.';
 const saves=()=>engine.back.slots().map(s=>({...s,latest:s.saved&&s.n===latest()?.n}));
 /* The one last played. The game keeps that place open, so it is the newest whatever the clock says. */
 function latest(){
  const all=engine.back.slots(),here=all[engine.back.slot-1];
  return here.saved?here:all.filter(s=>s.saved).sort((a,b)=>(b.savedAt||0)-(a.savedAt||0))[0]||null;
 }
 const emptyPlace=()=>engine.back.slots().find(s=>!s.saved&&!s.broken)?.n||null;
 function begin(job){
  looks=CREATOR.kept();
  if(job.kind==='sandbox'){
   TITLE.hide(true);engine.back.setup();
   for(const [id,v] of [['#yourname',looks.player],['#housename',looks.name]]){const i=v&&engine.back.find(id);if(i){i.value=v;i.oninput?.()}}
   return;
  }
  // An inherited restaurant keeps its own name and its own room until the player changes them.
  looks={...looks,name:'',player:'',look:null,brand:null,logo:null};
  engine.back.career(job);TITLE.hide(true);
 }
 /* A game belongs to one of three places, fixed when the page loads. Another place loads the page again and goes on there. */
 function inPlace(slot,replace,job){
  const n=slot??emptyPlace();
  if(!n)return no(FULL);
  if(![1,2,3].includes(n))return no('There are three places: 1, 2 and 3.');
  const s=engine.back.slots()[n-1];
  if((s.saved||s.broken)&&!replace)return no('There is a restaurant in that place already.');
  if(n===engine.back.slot){begin(job);return ok({slot:n})}
  keepNow();box()?.setItem(PENDING,JSON.stringify(job));engine.back.choose(n);location.reload();return ok({slot:n,reloading:true});
 }
 function startCareer(o={}){
  const b=engine.backgrounds().find(b=>b.id===o.background);
  if(!b)return no('Choose where you come from.');
  if(o.difficulty!=null&&!engine.difficulties().some(d=>d.id===o.difficulty))return no('There is no such difficulty.');
  if(!b.ready)return no('This beginning is not written yet.');
  return inPlace(o.slot,o.replace,{kind:'career',background:b.id,difficulty:o.difficulty||'standard',player:clean(o.player,30),restaurant:clean(o.restaurant,40),guided:o.guided!==false});
 }
 /* After the page has loaded again for another place. Called once, by boot(). */
 function pending(){
  const text=box()?.getItem(PENDING);if(!text)return false;
  box().removeItem(PENDING);
  try{const job=JSON.parse(text);engine.back.forget(engine.back.slot);begin(job);return true}catch(e){console.error(e);return false}
 }
 function load(n){
  const s=engine.back.slots()[n-1];
  if(!s?.saved)return no(s?.broken?'This save could not be read.':'There is nothing saved there.');
  if(n===engine.back.slot){
   if(!engine.back.entered())return no('This save could not be read.');
   TITLE.hide(true);return ok({slot:n});
  }
  keepNow();engine.back.choose(n);box()?.setItem('one-street-go','1');location.reload();return ok({slot:n,reloading:true});
 }
 const full=()=>typeof document.exitFullscreen==='function'&&!!document.fullscreenElement;
 return Object.freeze({
  version:'1.0.0',
  /* beginning */
  backgrounds:()=>engine.backgrounds(),difficulties:()=>engine.difficulties(),
  startCareer,
  startSandbox:(o={})=>inPlace(o.slot,o.replace,{kind:'sandbox'}),
  /* carrying on */
  saves,latest,load,
  continueLatest(){const s=latest();return s?load(s.n):no('There is nothing to carry on with yet.')},
  remove(n){
   if(![1,2,3].includes(n))return no('There are three places: 1, 2 and 3.');
   engine.back.forget(n);if(n===engine.back.slot){location.reload();return ok({reloading:true})}return ok();
  },
  copyOut:n=>engine.back.slots()[n-1]?.saved?engine.back.copy(n):null,
  bringIn(text,slot){const n=slot??emptyPlace();if(!n)return no(FULL);if(engine.back.slots()[n-1].saved)return no('There is a restaurant in that place already.');const r=engine.back.bring(n,text);return r.ok?ok({slot:n,reloading:n===engine.back.slot&&(location.reload(),true)}):no(r.why)},
  /* the restaurant waiting behind the menu */
  playing:()=>engine.back.entered(),
  takeLooks(){const l=looks;looks=null;return l},
  inService:()=>!!(sim&&!sim.done),
  keep(){keepNow();return ok()},
  /* the tutorial: how to use it is in docs/tutorial-handoff.md */
  tutorial:Object.freeze({
   now:()=>engine.tutorial(),start:from=>engine.do('tutorialStart',{from}),next:()=>engine.do('tutorialNext'),back:()=>engine.do('tutorialBack'),
   leave:()=>engine.do('tutorialLeave'),resume:()=>engine.do('tutorialResume'),
   show:()=>{NOTICE.show();return ok()},spot:()=>NOTICE.spot(engine.tutorial()?.point),where:p=>NOTICE.spot(p)
  }),
  /* settings */
  settings:()=>{SOUND.settings();return ok()},
  sound:changes=>changes?SOUND.settings(changes):{...SOUND.stats().settings},
  startSound:()=>{SOUND.start();return ok()},
  sample:name=>{SOUND.play(name);return ok()},
  canFullScreen:()=>!!APP||typeof document.documentElement?.requestFullscreen==='function',
  fullScreen(){if(APP)APP.fullScreen();else if(full())document.exitFullscreen();else document.documentElement.requestFullscreen?.();return ok()},
  /* the app */
  isApp:()=>!!APP,
  quit(){if(!APP)return no('Close the tab to leave.');keepNow();APP.quit();return ok()},
  showSaves(){if(!APP)return no('Saves are kept in this browser.');APP.showSaves();return ok()},
  /* the scene behind the menu */
  scene:Object.freeze({
   alive(on=true,o={}){sceneAlive=!!on;if(on)standIns(o.tables??6);else clearStandIns();return ok()},
   play:(shots,o)=>CAMERA.play(shots,o),stop:()=>{CAMERA.stop();return ok()},playing:()=>CAMERA.playing(),
   depth:()=>roomDepth,place:p=>CAMERA.place(p)
  }),
  pending
 });
})();
