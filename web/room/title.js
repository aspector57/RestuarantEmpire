// APP is the existing binding used by door.js. Only GAME handles desktop actions.
const APP=globalThis.DESK||null;
const PLAY_KEY='one-street-go';
let titleUp=false;
const TITLE=(()=>{
 const real=typeof document.createElement==='function'&&typeof location!=='undefined'&&typeof sessionStorage!=='undefined';
 const credits=/* CREDITS */'';
 let root,box,page,previous,notice='',draft,removing,waiting=false;
 const el=(tag,text,cls)=>{
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  if(cls)n.className=cls;
  return n;
 };
 function button(label,act,cls='',detail=''){
  const b=el('button',label,cls);
  b.type='button';
  if(detail)b.append(el('span',detail,'detail'));
  b.onclick=()=>{if(!waiting){GAME.sample('pickup');act()}};
  return b;
 }
 const go=(to,message='')=>{page=to;notice=message;draw()};
 const back=()=>go(({career:'new',setup:'career',confirm:'saves',saves:previous})[page]||'home');
 const heading=(label,title)=>box.append(el('div',label,'overline'),el('h2',title));
 const line=s=>(s.closed?'Closed · ':'')+'Day '+(s.day+1)+'  ·  '+Number(s.cash).toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
 function result(r){
  if(r.reloading){waiting=true;return}
  if(!r.ok)go(page,r.why);
 }
 function shelf(from='home',msg=''){previous=from;go('saves',msg)}
 function launch(career){
  if(waiting)return;
  const open=GAME.saves().filter(s=>!s.saved&&!s.broken);
  if(!open.some(s=>s.n===draft.slot))delete draft.slot;
  if(!open.length){
   shelf(page,'All three slots are in use. Save a copy before deleting a restaurant.');return;
  }
  waiting=true;
  const r=career?GAME.startCareer({...draft,player:draft.player.trim()}):GAME.startSandbox({slot:draft.slot});
  waiting=!!r.reloading;
  if(!r.ok)go(page,r.why);
 }
 function home(){
  const s=GAME.latest();
  const logo=el('h1');
  logo.append(el('span','The'),document.createTextNode('Pass'));
  box.append(logo);
  if(s)box.append(button(GAME.inService()?'Back to dinner':'Continue',()=>result(GAME.continueLatest()),'lead',s.name+'  ·  '+line(s)));
  else if(GAME.playing())box.append(button('Resume',()=>hide(true),'lead'));
  box.append(button('New game',start,s||GAME.playing()?'nav':'lead'),
   button('Load game',()=>shelf(),'nav'),button('Settings',()=>go('settings'),'nav'),
   button('Credits',()=>go('credits'),'nav'));
  if(GAME.isApp())box.append(button('Quit',()=>result(GAME.quit()),'nav'));
 }
 function newGamePage(){
  heading('New game','Choose a mode');
  box.append(button('Career',()=>go('career'),'choice','Take over a struggling restaurant and give it a future.'),
   button('Sandbox',()=>launch(false),'choice','Choose your location, menu, and opening budget.'));
  /* Optional, and kept for next time. */
  const d=CREATOR.kept(),mine=el('div',null,'mine');
  const you=button(d.owner?d.player||'Your owner':'Create your owner',()=>CREATOR.open('owner',{draft:d,back:()=>{},done(x){CREATOR.keep({...CREATOR.kept(),owner:x.owner,player:x.player});go('new')}}),'',d.owner?'Change your owner':'Optional');
  const place=button(d.brand?d.name||'Your restaurant':'Create your restaurant',()=>CREATOR.open('restaurant',{draft:d,name:'',back:()=>{},done(x){CREATOR.keep({...CREATOR.kept(),brand:x.brand,name:x.name,logo:x.logo||null,look:x.look});go('new')}}),'',d.brand?'For a Sandbox game':'Optional, for Sandbox');
  if(d.owner)you.prepend(faceOf(d.owner))
  if(d.brand){const i=el('img');i.alt='';i.src=SIGN.picture(d.brand,d.name||'P',108);i.style.background=d.brand.colors[0];place.prepend(i)}
  mine.append(you,place);box.append(mine);
 }
 function career(){
  heading('Career','Your beginning');
  for(const b of GAME.backgrounds()){
   const pick=button(b.name,()=>{if(b.ready){draft.background=b.id;go('setup')}},'choice',b.line);
   if(b.edge)pick.append(el('span',b.edge.name+': '+b.edge.does[0][0].toLowerCase()+b.edge.does[0].slice(1)+'.','perk'));
   if(!b.ready){pick.disabled=true;pick.prepend(el('span','Coming later','later'))}
   box.append(pick);
  }
 }
 function setup(){
  const b=GAME.backgrounds().find(x=>x.id===draft.background);
  if(!b?.ready)return go('career');
  heading('Career',b.name);
  const start=el('dl',null,'starts');
  for(const [k,v] of [['In the bank','$'+b.cash.toLocaleString('en-US')],['Your cooking',b.cooking.toFixed(1)+' / 5']]){
   const pair=el('div');pair.append(el('dt',k),el('dd',v));start.append(pair);
  }
  const edge=el('div',null,'edge'),gains=el('ul');
  edge.append(el('div','Your advantage','overline'),el('h3',b.edge.name),gains);
  for(const x of b.edge.does)gains.append(el('li',x));
  box.append(start,edge,el('p','Against you: '+b.limits.map(x=>x[0].toLowerCase()+x.slice(1)).join('; ')+'.','trade'));
  const f=el('form'),name=el('input'),label=el('label','Your name'),levels=el('fieldset'),meaning=el('p'),guided=el('input'),guide=el('label');
  name.id='menu-player';name.maxLength=30;name.required=true;name.value=draft.player;name.autocomplete='off';
  name.oninput=()=>{draft.player=name.value;name.setCustomValidity('')};
  label.htmlFor=name.id;
  levels.append(el('legend','Difficulty'));
  meaning.setAttribute('aria-live','polite');
  const choices=el('div',null,'levels');
  for(const d of GAME.difficulties()){
   const radio=el('input'),option=el('label');
   radio.type='radio';radio.name='difficulty';radio.value=d.id;radio.checked=d.id===draft.difficulty;
   radio.onchange=()=>{draft.difficulty=d.id;meaning.textContent=d.means[0]};
   if(radio.checked)meaning.textContent=d.means[0];
   option.append(radio,el('span',d.name));choices.append(option);
  }
  levels.append(choices,meaning);
  guided.type='checkbox';guided.checked=draft.guided;guided.onchange=()=>draft.guided=guided.checked;
  guide.append(guided,' Walk me through my first shifts');
  guide.append(el('span','A short tour with your own numbers. Leave it whenever you like.','detail'));
  const submit=el('button','Start career','lead');submit.type='submit';
  f.onsubmit=e=>{
   e.preventDefault();
   draft.player=name.value.trim();
   if(!draft.player.replace(/[<>]/g,'').trim()){name.setCustomValidity('Enter your name.');name.reportValidity();return}
   launch(true);
  };
  f.append(label,name,levels,guide,submit);box.append(f);
 }
 function copy(s){
  const data=GAME.copyOut(s.n);
  if(!data)return go('saves','Could not read this save.');
  const a=el('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));
  a.download='The Pass - '+s.name.replace(/[^\w &'-]/g,'')+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
 }
 function bring(){
  const input=el('input');input.type='file';input.accept='.json';
  input.onchange=async()=>{
   const file=input.files[0];if(!file)return;
   try{
    const text=await file.text();
    if(!titleUp||page!=='saves')return;
    const r=GAME.bringIn(text);
    if(r.ok&&draft.slot===r.slot)draft.slot=undefined;
    if(r.reloading)return result(r);
    go('saves',r.ok?'Imported into slot '+r.slot+'.':r.why);
   }catch{go('saves','Could not read that file. Choose a saved copy of a restaurant.')}
  };input.click();
 }
 function saves(){
  heading('Load game','Your restaurants');
  for(const s of GAME.saves()){
   const row=el('div',null,'save');
   row.append(el('div','Slot '+s.n+(s.saved?'  ·  '+line(s):''),'overline'),
    el('div',s.saved?s.name:s.broken?'Unreadable save':'Empty','saveName'));
   if(s.owner)row.prepend(faceOf(s.owner,'saveFace'))
   if(s.saved)row.append(button('Play',()=>result(GAME.load(s.n))),button('Save a copy',()=>copy(s)));
   if(s.saved||s.broken)row.append(button('Delete',()=>{removing=s;go('confirm')},'danger'));
   else row.append(button('New game',()=>{draft.slot=s.n;go('new')}));
   box.append(row);
  }
  box.append(button('Bring in a saved restaurant',bring,'link'));
  if(GAME.isApp())box.append(button('Show the save files',()=>result(GAME.showSaves()),'link'));
 }
 function confirmRemoval(){
  heading('Slot '+removing.n,'Delete for good?');
  box.append(el('p',(removing.name||'This damaged save')+' will be permanently deleted.'),
   button('Keep restaurant',back,'lead'),button('Delete permanently',()=>{
    const r=GAME.remove(removing.n);
    if(r.ok&&!r.reloading)go('saves','Restaurant deleted.');else result(r);
   },'danger link'));
 }
 // Preserve keyboard navigation without moving focus to a new button after a pointer click.
 let keyboard=false;
 if(real){
  window.addEventListener('pointerdown',()=>{keyboard=false},true);
  window.addEventListener('keydown',()=>{keyboard=true},true);
 }
 function draw(){
  box=el('div',null,'folio '+page);root.replaceChildren(box);
  if(notice){const n=el('p',notice,'message');n.role='status';box.append(n)}
  switch(page){
   case 'home':home();break;
   case 'new':newGamePage();break;
   case 'career':career();break;
   case 'setup':setup();break;
   case 'saves':saves();break;
   case 'confirm':confirmRemoval();break;
   case 'credits':heading('The Pass','Credits');box.append(el('pre',credits));break;
   case 'settings':
    heading('The Pass','Settings');
    box.append(button('Sound',()=>result(GAME.settings()),'choice','Music, room, effects, and mute'));
    if(GAME.canFullScreen())box.append(button('Toggle full screen',()=>result(GAME.fullScreen()),'choice'));
  }
  if(page!=='home')box.append(button('← Back',back,'back'));
  root.scrollTop=0;
  if(keyboard)box.querySelector('input,button:not(:disabled)')?.focus({preventScroll:true});
 }
 function show(why){
  if(!real||titleUp)return;
  GAME.keep();titleUp=true;waiting=false;
  draft={player:CREATOR.kept().player||'',difficulty:'standard',guided:true};
  document.body.classList.add('titled');
  root=el('div');root.id='title-screen';root.setAttribute('role','navigation');root.setAttribute('aria-label','The Pass');
  document.body.append(root);go(why?'saves':'home',why);
  scene();
  if(GAME.isApp())GAME.startSound();
 }
 function scene(){
  GAME.scene.alive(true,{tables:6});
  const z=GAME.scene.depth()-4.2;
  const a=[3.35,1.32,z],b=[2.3,1.22,z-.35];
  GAME.scene.play([{from:a,to:b,look:'room',seconds:28,fov:48},{from:b,to:a,look:'room',seconds:28,fov:48}],{loop:true});
 }
 /* A face, as soon as its picture has been unpacked and taken. */
 function faceOf(owner,cls){
  const i=el('img',null,cls);i.alt='';let tries=0;
  const take=()=>{const src=portrait({owner});if(src)i.src=src;else if(titleUp&&++tries<100)setTimeout(take,250)};setTimeout(take,0);return i;
 }
 function hide(started=false){
  if(!titleUp)return;
  if(!started&&!GAME.playing())return launch(false);
  titleUp=false;GAME.scene.stop();GAME.scene.alive(false);
  document.body.classList.remove('titled');root.remove();root=null;CREATOR.redress();
 }
 function start(){show();draft.slot=undefined;go('new')}
 function wanted(){
  if(!real||/play|software/.test(location.hash))return false;
  try{if(sessionStorage.getItem(PLAY_KEY)){sessionStorage.removeItem(PLAY_KEY);return false}}catch(_){return false}
  return true;
 }
 if(real)window.addEventListener('keydown',e=>{
  if(waiting||CREATOR.opened()||e.defaultPrevented||document.querySelector('dialog[open]'))return;
  if(!titleUp){
   if(e.key==='Escape'&&GAME.playing()&&!document.querySelector('#backroom:not([hidden])'))show();
   return;
  }
  if(e.key==='Escape'){
   if(page!=='home')back();else if(GAME.playing())hide(true);
  }else if(['ArrowUp','ArrowDown'].includes(e.key)&&e.target.tagName!=='INPUT'){
   const items=[...box.querySelectorAll('button:not(:disabled)')];
   e.preventDefault();
   const at=items.indexOf(document.activeElement),down=e.key==='ArrowDown';
   items[at<0?(down?0:items.length-1):(at+(down?1:-1)+items.length)%items.length]?.focus();
  }
 });
 return Object.freeze({show,hide,wanted,start,scene});
})();
