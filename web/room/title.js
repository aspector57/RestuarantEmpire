/* The title screen: carry on, start, load, credits. It lies over the room, which waits behind it.
   Three restaurants can be kept. The one being played is fixed when the page loads, so changing it loads the page again. */
const APP=globalThis.DESK||null;                        // the desktop app's own door (app/preload.js); null in a browser
const PLAY_KEY='one-street-go';
let titleUp=false;
const TITLE=(()=>{
 const real=typeof document.createElement==='function'&&typeof location!=='undefined'&&typeof sessionStorage!=='undefined';
 const credits=/* CREDITS */'';
 let node=null,page='home',sure=null,note='';
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
 const button=(text,small,act,cls)=>{const b=el('button',text,cls);b.type='button';if(small)b.append(el('em',small));b.onclick=()=>{SOUND.play('pickup');act()};return b};
 const slots=()=>engine.back.slots();
 const line=s=>s.broken?'This save could not be read':!s.saved?'Empty':(s.closed?'Closed on day '+s.day:'Day '+(s.day+1)+' · '+cash(Math.round(s.cash)).replace(/\.00$/,'')+' in the bank')+(s.stars?' · '+'★'.repeat(s.stars):'');
 function go(n){                                         // play another restaurant
  keepNow();engine.back.choose(n);sessionStorage.setItem(PLAY_KEY,'1');location.reload();
 }
 function fresh(n){
  if(n!==engine.back.slot)return go(n);
  hide();newGame();
 }
 function start(){
  const empty=slots().find(s=>!s.saved&&!s.broken);
  if(empty)fresh(empty.n);else{show();page='slots';note='All three places are taken. Delete one to make room.';draw()}
 }
 function copyOut(n){
  const a=el('a');a.href=URL.createObjectURL(new Blob([engine.back.copy(n)],{type:'application/json'}));
  a.download='The Pass - '+slots()[n-1].name.replace(/[^\w &'-]/g,'')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
 }
 function bringIn(){
  const pick=el('input');pick.type='file';pick.accept='.json';
  pick.onchange=async()=>{
   const empty=slots().find(s=>!s.saved&&!s.broken);
   if(!empty)note='All three places are taken. Delete one to make room.';
   else{const r=engine.back.bring(empty.n,await pick.files[0].text());note=r.ok?'Your restaurant is in place '+empty.n+'.':r.why;if(r.ok&&empty.n===engine.back.slot)return go(empty.n)}
   draw();
  };pick.click();
 }
 function home(box){
  const all=slots(),now=all[engine.back.slot-1],inGame=engine.back.entered();
  if(now.saved||inGame)box.append(button(sim&&!sim.done?'Back to dinner':now.closed?'Look at how it ended':'Continue',now.name+' · '+line(now),()=>hide(),'main'));
  box.append(button('New restaurant',null,start,now.saved||inGame?'':'main'));
  if(all.some(s=>s.saved||s.broken))box.append(button('Your restaurants',null,()=>{page='slots';draw()}));
  else box.append(button('Bring in a saved restaurant',null,bringIn));
  box.append(button('Sound',null,()=>SOUND.settings()));
  if(APP)box.append(button('Full screen',null,()=>APP.fullScreen()));
  else if(document.documentElement.requestFullscreen)box.append(button('Full screen',null,()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()));
  box.append(button('Credits',null,()=>{page='credits';draw()}));
  if(APP)box.append(button('Quit',null,()=>{keepNow();APP.quit()}));
 }
 function shelf(box){
  box.append(el('h2','Your restaurants'));
  for(const s of slots()){
   const card=el('div',null,'slot');
   card.append(el('b',s.saved?s.name:'Place '+s.n),el('em',line(s)+(s.n===engine.back.slot&&s.saved?' · playing now':'')));
   const row=el('div',null,'acts');
   if(s.saved)row.append(button('Play',null,()=>s.n===engine.back.slot?hide():go(s.n)),button('Save a copy',null,()=>copyOut(s.n)));
   else if(!s.broken)row.append(button('Start here',null,()=>fresh(s.n)));
   if(s.saved||s.broken)row.append(button(sure===s.n?'Delete for good?':'Delete',null,()=>{
    if(sure!==s.n){sure=s.n;return draw()}
    sure=null;engine.back.forget(s.n);if(s.n===engine.back.slot)return location.reload();draw();
   },sure===s.n?'hot':''));
   card.append(row);box.append(card);
  }
  box.append(button('Bring in a saved restaurant',null,bringIn));
  if(APP)box.append(button('Show the save files',null,()=>APP.showSaves()));
  back(box);
 }
 const back=box=>box.append(button('← Back',null,()=>{page='home';sure=null;note='';draw()}));
 function draw(){
  if(!node)return;
  node.replaceChildren();const box=el('div',null,'titlebox '+page);
  const top=el('div');top.append(el('small','A restaurant of your own'),el('h1','The Pass'));box.append(top);
  if(note)box.append(el('p',note,'titlenote'));
  if(page==='slots')shelf(box);
  else if(page==='credits'){box.append(el('h2','Who made what'),el('pre',credits));back(box)}
  else home(box);
  node.append(box);box.querySelector('button.main')?.focus({preventScroll:true});
 }
 function show(){
  if(!real||titleUp)return;
  keepNow();titleUp=true;document.body.classList.add('titled');page='home';sure=null;note='';
  node=el('div');node.id='title-screen';document.body.append(node);draw();
  if(APP)SOUND.start();                                   // only a browser makes music wait for a click
 }
 function hide(){
  if(!titleUp)return;
  titleUp=false;document.body.classList.remove('titled');node.remove();node=null;
  if(!engine.back.entered())newGame();
 }
 // The title comes first, unless somebody has just chosen what to play on it. Tests go straight in with #play.
 function wanted(){
  if(!real||/play|software/.test(location.hash))return false;
  try{if(sessionStorage.getItem(PLAY_KEY)){sessionStorage.removeItem(PLAY_KEY);return false}}catch(_){return false}
  return true;
 }
 if(real)window.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||document.querySelector('dialog[open]'))return;
  if(titleUp){if(page!=='home'){page='home';note='';draw()}else if(engine.back.entered())hide()}
  else if(!building&&!engine.back.shown())show();
 });
 return Object.freeze({show,hide,wanted,start});
})();
