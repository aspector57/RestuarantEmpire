/* THE TOUR ON THE SCREEN -- one card and one ring. Which step, its words and whether it has been done come from the rules
   (core/tutorial.js); where the thing is comes from noticing.js. Nothing is locked: the card never covers what it points at,
   and it steps aside while somebody is talking, while a question is waiting and on the title screen. */
const GUIDE=(()=>{
 let card=null,ring=null,drawn='',step=null,looked=0,brought='';
 const real=typeof document.createElement==='function'&&typeof document.body?.append==='function';
 const dining=()=>!!(sim&&!sim.done);
 const act=name=>{SOUND.play('pickup');const r=engine.do(name);keepNow();drawn='';looked=0;frame();return r};
 function make(){
  card=document.createElement('div');card.id='guide';card.setAttribute('role','region');card.setAttribute('aria-label','Tour');
  ring=document.createElement('div');ring.id='guideRing';ring.setAttribute('aria-hidden','true');
  card.onclick=e=>{
   const b=e.target.closest?.('button');if(!b)return;
   if(b.dataset.go==='show')return show();
   if(b.dataset.go==='leave'){act('tutorialLeave');if(!engine.back.shown()&&!dining()&&!building)showDesk();return}
   act(b.dataset.go==='back'?'tutorialBack':'tutorialNext');
   if(!engine.tutorial()&&!engine.back.shown()&&!dining()&&!building)showDesk();
   else card.querySelector('.main')?.focus({preventScroll:true});
  };
  document.body.append(ring,card);
 }
 /* A step without a page of its own is about the room. */
 const elsewhere=s=>s.where?engine.back.tab()!==s.where:engine.back.shown();
 function show(){
  const s=engine.tutorial();if(!s)return;
  if(!s.where&&engine.back.shown())engine.back.find('.deskbar button')?.click();
  NOTICE.show();drawn='';looked=0;frame();
 }
 function paint(s){
  const away=elsewhere(s)&&!dining();
  const key=[s.id,s.did,s.body,away,dining()].join('|');if(key===drawn)return;drawn=key;
  card.className=dining()?'small':'';
  card.innerHTML='<div class="top"><small>'+esc(s.part||'Tour')+' · '+s.at+' of '+s.of+'</small><button data-go="leave" aria-label="Leave the tour" title="Leave. You can pick it up again at your desk.">×</button></div>'+
   '<h3>'+esc(s.title)+'</h3><div aria-live="polite"><p>'+(s.did?'<span class="tick" aria-label="Done">✓</span> ':'')+esc(dining()&&s.during||s.body)+'</p>'+(s.ask?'<p class="ask">'+esc(s.ask)+'</p>':'')+'</div>'+
   '<div class="acts">'+(s.first?'':'<button data-go="back">Back</button>')+(away?'<button data-go="show">Show me</button>':'')+'<button class="main" data-go="next">'+(s.last?'Finish':'Next')+'</button></div>';
 }
 const meets=(a,b)=>b&&a.x<b.x+b.width+10&&a.x+a.width+10>b.x&&a.y<b.y+b.height+10&&a.y+a.height+10>b.y;
 /* The first corner that leaves the ring, the room's own panel and the office's tabs alone. */
 function place(at){
  const w=card.offsetWidth,h=card.offsetHeight,W=innerWidth,H=innerHeight,m=14,office=engine.back.shown();
  const r=office?{left:0,right:W,top:120,bottom:H}:canvas.getBoundingClientRect();
  const right=Math.min(W,r.right)-w-m,left=Math.max(0,r.left)+m,top=Math.max(r.top,office?120:70)+m,low=Math.min(H,r.bottom)-h-m;
  const spots=(office?[[right,low],[left,low],[right,top],[left,top]]:[[left,low],[left,top],[right,low],[right,top]]).map(([x,y])=>({x:Math.max(m,x),y:Math.max(m,y),width:w,height:h}));
  const p=spots.find(p=>!meets(p,at))||spots[0];
  card.style.left=p.x+'px';card.style.top=p.y+'px';
 }
 function frame(){
  if(!real)return;
  const t=Date.now();if(t-looked>250){looked=t;step=engine.back.entered()?engine.tutorial():null}
  const s=step,hide=!s||s.left||titleUp||STORY.talking()||!!pending||document.querySelector('dialog[open]');
  if(hide){if(card)card.hidden=ring.hidden=true;return}
  if(!card)make();
  card.hidden=false;paint(s);
  // A step about the page that is open already: bring its subject into view, once.
  if(brought!==s.id&&!dining()&&!elsewhere(s)){brought=s.id;if(s.where)NOTICE.show()}
  const at=dining()||elsewhere(s)?null:NOTICE.spot(s.point);
  ring.hidden=!at||at.y+at.height<0||at.y>innerHeight;
  if(!ring.hidden)Object.assign(ring.style,{left:at.x-6+'px',top:at.y-6+'px',width:at.width+12+'px',height:at.height+12+'px'});
  place(ring.hidden?null:at);
 }
 return Object.freeze({
  frame,show,
  running:()=>{const s=engine.tutorial();return !!s&&!s.left},
  /* A game that has just begun. In a career it is the player's choice on the way in. */
  begin(){const s=engine.story();if(!s||s.guided)engine.do('tutorialStart')},
  start(){act('tutorialStart');showDesk()},
  resume(){act('tutorialResume');showDesk()},
  /* for the desk: the way back in */
  desk(){const s=engine.tutorial();return s?.left?'<div class="lesson"><small>Tour · '+s.at+' of '+s.of+'</small><h3>'+esc(s.title)+'</h3><button onclick="GUIDE.resume()">Pick up the tour →</button></div>':''},
  again(){return engine.tutorial()?'':'<button class="link" onclick="GUIDE.start()">Take the tour</button>'}
 });
})();
