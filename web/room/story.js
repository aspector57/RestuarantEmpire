/* HOW A CONVERSATION LOOKS -- a plain box for now; ChatGPT's to redraw. The rules decide what is said and when
   (web/core/story.js); this only shows engine.story() and sends back the answer with engine.do(...).
   The rest of the game uses five things: STORY.talking() is the clock to wait · .look() something may have changed ·
   .card() for the desk · .open(id) hear somebody · .frame() every picture. */
const STORY=(()=>{
 let box=null,beat=null,line=0,after=null,staged=false,report='',closing=false,looked=0,note=null;
 const now=()=>engine.story()?.now||null,talking=()=>!!(beat||after);
 const send=(name,args)=>engine.do(name,args||{});
 function make(){if(box)return;box=document.createElement('div');box.id='talk';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-live','polite');canvas.parentElement.append(box)}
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
 function paintBox(){
  make();box.hidden=false;
  if(after){box.innerHTML='<div class="box"><p class="told">'+esc(after)+'</p><div class="acts"><button class="main" data-go="done">Go on</button></div></div>';focus();return}
  const l=beat.lines[line],last=line===beat.lines.length-1,asks=beat.choices.length>0;
  box.innerHTML='<div class="box">'+(l.who?'<small>'+esc(l.who.name)+'</small>':'')+'<p'+(l.who?'':' class="told"')+'>'+esc(l.say)+'</p>'+
   (last&&asks?'<div class="answers">'+beat.choices.map(c=>'<button data-pick="'+c.index+'"'+(c.can?'':' disabled')+'>'+esc(c.label)+(c.cost?' · '+cash(c.cost):'')+'<em>'+esc(c.hint)+'</em></button>').join('')+'</div>'
   :'<div class="acts"><button data-go="skip">Skip</button><button class="main" data-go="next">'+(last?'Go on':'Next')+'</button></div>')+'</div>';
  focus();
 }
 function focus(){box.onclick=pressed;box.querySelector('button.main')?.focus({preventScroll:true})}
 function pressed(e){
  const b=e.target.closest?.('button');if(!b||b.disabled)return;
  SOUND.play('pickup');
  if(b.dataset.pick!=null){const r=send('storyChoose',{index:+b.dataset.pick});if(!r.ok)return;const said=engine.story()?.said;after=said?.id===beat.id?said.text:null;return after?paintBox():finish()}
  if(b.dataset.go==='done'){after=null;return finish()}
  if(b.dataset.go==='next'&&line<beat.lines.length-1){line++;send('storyRead',{line});return paintBox()}
  if(b.dataset.go==='skip'&&beat.choices.length){line=beat.lines.length-1;send('storyRead',{line});return paintBox()}
  send('storyNext');finish();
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
   return s.waiting.slice(0,3).map(w=>'<button class="check" onclick="STORY.open(&quot;'+esc(w.id)+'&quot;)"><span>'+(w.who?esc(w.who.name)+' wants a word<em>'+esc(w.title)+'</em>':esc(w.title))+'</span><b>→</b></button>').join('')+
    (s.aim?'<div class="lesson"><small>Worth trying</small><h3>'+esc(s.aim.title)+'</h3><p>'+esc(s.aim.body)+'</p>'+(s.aim.where?'<button onclick="toOffice(&quot;'+s.aim.where+'&quot;)">Show me</button> ':'')+'<button onclick="STORY.pass(&quot;'+esc(s.aim.id)+'&quot;)">Not this one</button> <button onclick="STORY.quiet()">No more of these</button></div>':'');
  },
  pass(id){send('aimSkip',{id});keepLinked();showDesk()},quiet(){send('storyGuided',{on:false});keepLinked();showDesk()},
  keepReport(html,after){report=html;closing=after},
  /* A game that was left or swapped while somebody was talking. */
  reset(){beat=null;after=null;report='';closing=false;if(box)box.hidden=true;CAMERA.stop();if(staged){clearStandIns();sceneAlive=false;staged=false}},
  frame(){
   const t=Date.now();if(t-looked<400)return;looked=t;
   if(staged&&!stand&&!titleUp){standIns(0);sceneAlive=true;if(beat?.shots.length)CAMERA.play(beat.shots.slice(-1),{stay:true})}          // a menu has been up in between
   look();
   // Something worth noticing during dinner: a line over the room, to be looked at or not.
   const w=!talking()&&sim&&!sim.done&&engine.story()?.waiting.find(w=>w.at==='service');
   if(!w){if(note){note.remove();note=null}}
   else if(note?.dataset.id!==w.id){note?.remove();note=document.createElement('button');note.id='talknote';note.dataset.id=w.id;note.textContent=w.title;note.onclick=()=>STORY.open(w.id);canvas.parentElement.append(note)}
  }
 });
})();
