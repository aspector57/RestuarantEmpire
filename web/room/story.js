/* In-room dialogue. The engine owns the script, decisions, and saved position. */
const STORY=(()=>{
 let box=null,beat=null,line=0,after=null,staged=false,report='',closing=false,looked=0,note=null,aside=null,asked=0;
 const heard=new Set();
 const now=()=>engine.story()?.now||null,talking=()=>!!(beat||after);
 const send=(name,args)=>engine.do(name,args||{});
 function make(){if(box)return;box=document.createElement('div');box.id='talk';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-live','polite');box.setAttribute('aria-label','Conversation');box.tabIndex=-1;canvas.parentElement.append(box)}
 /* Before the doors open the room is empty: put the staff in it while they talk. During dinner they are there already. */
 function stage(on){
  if(on&&!staged&&!(sim&&!sim.done)){standIns(0);sceneAlive=true;staged=true}
  else if(!on&&staged){clearStandIns();sceneAlive=false;staged=false}
 }
 function look(){
  if(beat||after||titleUp||engine.back.shown())return;
  const b=now();if(!b)return;
  beat=b;line=b.line;stage(true);paintBox();
  if(b.shots.length)CAMERA.play(b.shots,{stay:true});
 }
 const jobs={sal:'Head cook',nico:'Cook',dolores:'Floor lead',pete:'Server',bea:'Bookkeeper',
  ilse:'Your mentor',tomas:'Cook',wren:'Cook',celeste:'Floor and cellar',hugo:'Server',dana:'Bookkeeper',
  priya:'Head cook',sol:'Cook',kit:'Cook',lena:'Runs the floor',omar:'Server',bridget:'Server',vince:'Sold you the restaurant',nadia:'Your friend at the bank',you:'Owner'};
 function answer(c){
  const price=c.cost?' <span class="price">'+esc(cash(c.cost))+'</span>':'';
  return '<button data-pick="'+c.index+'"'+(c.can?'':' disabled')+'>'+price+
   '<b>'+esc(c.label)+'</b><em>'+esc(c.hint)+'</em>'+(!c.can?'<strong>Not enough cash</strong>':'')+'</button>';
 }
 function paintBox(){
  make();box.hidden=false;
  const l=beat.lines[line],who=after?null:l.who,last=line===beat.lines.length-1,asks=beat.choices.length>0;
  const job=who&&(jobs[who.key]||(who.role==='guest'?'Regular':''));
  const heading=who?'<div class="speaker">'+esc(who.name)+(job?'<span>'+esc(job)+'</span>':'')+'</div>':'';
  const next=after?'done':'next',label=after||last?'Continue':'Next';
  const skip=!after&&!last?'<button data-go="skip">'+(asks?'Skip to decision':'Skip conversation')+'</button>':'';
  const actions=!after&&last&&asks?'<div class="answers">'+beat.choices.map(answer).join('')+'</div>':
   '<div class="acts">'+skip+'<button class="main" data-go="'+next+'">'+label+' <span aria-hidden="true">→</span></button></div>';
  box.innerHTML='<div class="box">'+heading+'<p class="'+(who?'spoken':'told')+'">'+esc(after||l.say)+'</p>'+actions+'</div>';
  box.onclick=pressed;
  // Let the player read the choices before pressing Enter can spend anything.
  (box.querySelector('button.main')||box).focus({preventScroll:true});
 }
 function pressed(e){
  const b=e.target.closest?.('button');if(!b||b.disabled)return;
  SOUND.play('pickup');
  if(b.dataset.pick!=null){const r=send('storyChoose',{index:+b.dataset.pick});if(!r.ok){
    beat=now();if(!beat)return finish();
    paintBox();const error=document.createElement('p');error.textContent=r.why;box.querySelector('.box').prepend(error);return;
   }const said=engine.story()?.said;after=said?.id===beat.id?said.text:null;return after?paintBox():finish()}
  if(b.dataset.go==='done'){after=null;return finish()}
  if(b.dataset.go==='next'&&line<beat.lines.length-1){line++;send('storyRead',{line});return paintBox()}
  if(b.dataset.go==='skip'&&beat.choices.length){line=beat.lines.length-1;send('storyRead',{line});return paintBox()}
  send('storyNext');finish();
 }
 /* Something overheard: one line over the room, no button, and gone by itself. The whole of it is in the scrapbook. */
 function passing(t){
  if(aside){if(t<aside.until&&!titleUp&&!talking())return;aside.box.remove();aside=null}
  if(talking()||titleUp||engine.back.shown())return;
  const s=engine.story();let next=s?.overheard.find(o=>!heard.has(engine.back.slot+s.chapter+o.id)),key=next&&engine.back.slot+s.chapter+next.id;
  if(!next&&sim&&!sim.done&&t-asked>700){                        // or something small that has just happened at a table
   asked=t;const q=engine.quiet();if(q&&!heard.has(engine.back.slot+q.uid)){next=q;key=engine.back.slot+q.uid;glow(q.table)}
  }
  if(!next)return;
  heard.add(key);
  const p=document.createElement('div');p.id='overheard';p.setAttribute('role','status');
  p.innerHTML=(next.who?'<b>'+esc(next.who.name)+'</b> ':'')+esc(next.say);canvas.parentElement.append(p);
  aside={box:p,until:t+4000+next.say.length*55};
 }
 /* A little light on the table it happened at. Nothing to press, and the camera stays where it was. */
 function glow(table){
  const t=tableTiles.get(table);if(t==null)return;
  const [x,z]=point(t),l=new T.PointLight(0xffc978,1.6,1.7,1.6);l.position.set(x,1.05,z);l.name='quiet';scene.add(l);setTimeout(()=>l.removeFromParent(),7000);
 }
 function finish(){
  beat=null;after=null;CAMERA.stop();
  if(now()){look();return}
  box.hidden=true;stage(false);keepLinked();
  if(!(sim&&!sim.done)){layoutFromRestaurant();showDesk(report,closing)}
 }
 return Object.freeze({
  talking,look,
  open(id){if(send('storyOpen',{id}).ok)look()},
  /* who wants a word, and the one thing worth trying */
  card(){
   const s=engine.story();if(!s)return '';
   const a=GUIDE.running()?null:s.aim,department=a&&ROOMS.find(r=>r[0]===a.where);
   const next=a?'<section class="lesson walk"><small>Worth trying'+(s.done.length?' · '+s.done.length+' complete':'')+'</small><h3>'+esc(a.title)+'</h3><p>'+esc(a.body)+'</p>'+
    '<div class="walkActs">'+(department?'<button class="route" onclick="STORY.route()">Open '+esc(department[1])+' →</button>':'')+
    '<button onclick="STORY.pass(&quot;'+esc(a.id)+'&quot;)">Skip tip</button></div></section>':'';
   const chats=s.waiting.slice(0,3).map(w=>'<button class="check word" onclick="STORY.open(&quot;'+esc(w.id)+'&quot;)"><span>'+(w.who?esc(w.who.name)+' wants a word<em>'+esc(w.title)+'</em>':esc(w.title))+'</span><b>→</b></button>').join('');
   return next+chats;
  },
  options(){
   const s=engine.story();if(!s)return '';
   return '<details><summary>Things worth trying <span>'+(s.guided?'On':'Off')+'</span></summary><p>One suggestion at a time, here at your desk. Story conversations continue either way.</p><button onclick="STORY.guide('+!s.guided+')">'+(s.guided?'Turn off suggestions':'Turn on suggestions')+'</button></details>';
  },
  route(){const a=engine.story()?.aim;if(a?.where)toOffice(a.where,a)},
  pass(id){send('aimSkip',{id});keepLinked();showDesk(report,closing)},
  guide(on){send('storyGuided',{on});keepLinked();showDesk(report,closing)},
  quiet(){STORY.guide(false)},
  keepReport(html,after){report=html;closing=after},
  /* A game that was left or swapped while somebody was talking. */
  reset(){beat=null;after=null;report='';closing=false;if(box)box.hidden=true;if(aside){aside.box.remove();aside=null}heard.clear();CAMERA.stop();if(staged){clearStandIns();sceneAlive=false;staged=false}},
  frame(){
   const t=Date.now();if(t-looked<400)return;looked=t;
   if(staged&&!stand&&!titleUp){standIns(0);sceneAlive=true;if(beat?.shots.length)CAMERA.play(beat.shots.slice(-1),{stay:true})}          // a menu has been up in between
   look();passing(t);
   // Something worth noticing during dinner: a line over the room, to be looked at or not.
   const w=!talking()&&sim&&!sim.done&&engine.story()?.waiting.find(w=>w.at==='service');
   if(!w){if(note){note.remove();note=null}}
   else if(note?.dataset.id!==w.id){note?.remove();note=document.createElement('button');note.id='talknote';note.dataset.id=w.id;note.textContent=w.title;note.onclick=()=>STORY.open(w.id);canvas.parentElement.append(note)}
  }
 });
})();
