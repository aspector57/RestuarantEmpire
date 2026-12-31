// All management globals stay private. No autosave or access to a player's career.
const engine=(()=>{
/* CORE */
 return {
  start(plan,seed){
   chosenChef='cook';LAUNCH_SPEND=0;
   G=newGame(SITES.find(s=>s.id==='suburban-high-street'),seed);
   G.concept='neighborhood-standard';fitOutOpening(conceptById(G.concept));
   const check=setFloorPlan(plan);
   if(!check.ok)throw Error(check.problems.join(' '));
  },
  open:()=>openNight(), step:()=>stepNight(LIVE.S.m+1), close:()=>closeNight(),
  dish:id=>RECIPES.find(r=>r.id===id),cash:()=>G.cash, day:()=>G.day+1,
  crew:()=>[...G.cooks.map(()=> 'Chef'),...G.servers.map(()=> 'Server')]
 };
})();
const linkedTiles=[20,29,38,47,24,33,42,51];
map={0:'Wine',2:'Cold',3:'Prep',4:'Pass',5:'Range',6:'Range',8:'Plant',18:'Flowers',44:'Plant',36:'Lamp',53:'Jukebox'};
for(const t of linkedTiles)map[t]='Table';
const coords=t=>[t%9,Math.floor(t/9)];
const plan={version:1,width:9,depth:7,entrance:coords(entrance),pass:coords(4),
 tables:linkedTiles.map(t=>({id:'t'+t,at:coords(t),seats:2})),
 stations:['cold-storage','garde-manger',null,'oven','grill'].flatMap((station,i)=>station?[{station,id:'u'+i,at:coords(i+2)}]:[]),
 blocked:[0,8,18,44,36,53].map(coords)};
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
let pending=null,night,openingCash,subtick=0;
const actor=pos=>({pos,xy:point(pos),path:[]});
function linkedOpen(){
 people.clear();inspected=null;elapsed=subtick=0;pending=null;
 openingCash=engine.cash();night=engine.open();
 if(!night){$('hint').textContent='Restaurant closed. Reload to restart.';return}
 sim={inspectPanel:linkedPanel,minute:night.startM-1020,staff:engine.crew().map((role,i)=>({...actor(role==='Chef'?12:22),role})),
  parties:[],groups:new Map(),lost:0,served:0,sales:0,log:'Doors open · Select a table to see its order'};
 $('phase').textContent='Dinner '+engine.day()+' · 16 seats';$('title').textContent='On the floor';
 $('panel').innerHTML='<div id="tools">'+[0,1,3,8].map(n=>'<button value="'+n+'" onclick="setSpeed('+n+')">'+(n?n+'×':'Pause')+'</button>').join('')+'</div><div id="story"></div><div id="checks"></div>';
 $('start').hidden=true;setSpeed(1);linkedPanel();stats();
}
function dispatch(a,t){
 if(!a)return;
 const path=route(map,a.pos,t);
 if(path){if(path[0]!==a.path[0])a.fraction=0;a.path=path.slice(0,-1);a.target=t}
}
// Only a served plate authorizes a delivery. Keep the model clock independent
// of animation speed, and discard visual jobs whose guests have already left.
function serveNext(a){
 if(a.job?.state==='ready'){
   const p=a.job.guest;
   if(!['exit','gone'].includes(p.state)){
     if(p.food){people.remove(p.food);p.food=null}
     (p.portions??=[]).push(...a.job.plates);
     p.dish=a.job.dish;p.next='eat';if(p.state!=='walk')p.state='eat';
     sim.log='Served · '+a.job.plates.map(d=>d.name).join(' & ');
     $('hint').textContent=sim.log;
   }
   a.job=null;a.task=null;
 }
 const queue=a.deliveries;
 while(queue?.length&&['exit','gone'].includes(queue[0].guest.state))queue.shift();
 if(!queue?.length)return;
 if(a.target!==4){dispatch(a,4);return}
 const job=a.job=queue.shift();
 job.state='ready';job.dish=job.plates[0];job.sideDish=job.plates[1]||null;
 a.task=map[job.guest.table];dispatch(a,job.guest.table);
}
function acceptEvent(e){
 if(e.type==='arrived')sim.groups.set(e.party,{size:e.size,name:e.known||e.guest,rows:[],orders:[]});
 const group=sim.groups.get(e.party);
 if(!group)return;
 const rows=group.rows;
 const waiter=sim.staff.filter(a=>a.role==='Server')[e.server||0],cook=sim.staff.find(a=>a.role==='Chef');
 switch(e.type){
 case 'turned_away':sim.lost+=group.size;sim.log=group.size+' left · '+e.reason.replaceAll('_',' ');break;
 case 'seated':
  for(const id of e.tables||[]){
   const table=Number(id.slice(1)),count=Math.min(2,e.size-rows.length*2);
   if(count<1)break;
   const p={...actor(entrance),table,count,name:group.name,arrival:sim.minute,since:sim.minute,state:'walk',next:'read',path:route(map,entrance,table)||[],dishes:[]};
   rows.push(p);sim.parties.push(p);
  }
  sim.log='Party of '+e.size+' seated';break;
 case 'ordered':
  group.orders=e.dishes.map(engine.dish).filter(Boolean);
  rows.forEach((p,i)=>{p.dishes=group.orders.slice(i*2,i*2+p.count);p.dish=p.dishes[0];p.next='cook';if(p.state==='read')p.state='cook';if(e.regular)p.name=e.regular});
  if(rows.length&&waiter&&!waiter.job&&!waiter.deliveries?.length)dispatch(waiter,rows[0].table);break;
 case 'cook_started':
  if(cook){cook.cooking=1;dispatch(cook,e.station==='grill'?6:e.station==='oven'?5:3)}break;
 case 'plate_ready':
  if(cook){cook.cooking=0;dispatch(cook,4)}
  if(waiter&&!waiter.job&&!waiter.deliveries?.length)dispatch(waiter,4);break;
 case 'plate_served':{
  const available=r=>(r.assigned||0)<r.count;
  const p=rows.find(r=>available(r)&&r.dishes.some(d=>d.id===e.dish))||rows.find(available);
  if(!p)break;
  p.assigned=(p.assigned||0)+1;
  const dish=engine.dish(e.dish);
  if(!waiter){
   (p.portions??=[]).push(dish);p.dish=dish;p.state=p.next='eat';
   if(p.food){people.remove(p.food);p.food=null}
   break;
  }
  const queue=waiter.deliveries??=[];
  const trip=queue.find(t=>t.guest===p&&t.plates.length<2);
  if(trip)trip.plates.push(dish);
  else queue.push({guest:p,plates:[dish]});
  if(!waiter.job&&waiter.target!==4)dispatch(waiter,4);
  break}
 case 'action':
  for(const p of rows){p.reaction=e.action;p.reactUntil=sim.minute+4}
  break;
 case 'mood':for(const p of rows)p.mood=e.mood;break;
 case 'paid':sim.sales=Math.round((sim.sales+e.amount)*100)/100;sim.served+=group.size-(group.walked||0);sim.log='Paid · '+cash(e.amount);break;
 case 'guest_walked_out':group.walked=(group.walked||0)+1;sim.lost++;break;
 case 'party_left':for(const p of rows){
   if(p.food)people.remove(p.food);
   p.state='exit';p.fraction=0;p.since=sim.minute;p.path=route(map,p.pos,entrance)||[];
 }break;
 }
}
function visitLinked(){
 if(!inspected||['exit','gone'].includes(inspected.state))return;
 const [x,z]=point(inspected.table);
 setInside(true);
 const direction=z>=1?-1:1;
 eye.position.set(x+.08,1.015,z+direction*.89);
 eye.lookAt(x,.73,z);eye.updateMatrixWorld();
}
function linkedPanel(){
 const p=inspected;
 $('hint').textContent=sim.log;
 $('checks').innerHTML=(p?'<hr><small>Table '+(linkedTiles.indexOf(p.table)+1)+'</small><p>'+esc(p.name)+' · '+esc(p.mood||stages[p.state])+'</p><p>'+esc(p.dishes.map(d=>d.name).join(', '))+'</p>'+(!['gone','exit'].includes(p.state)?'<button onclick="visitLinked()">View table</button>':''):'')+
 '<hr><small>Dining room</small>'+sim.parties.map((a,i)=>['gone','exit'].includes(a.state)?'':'<button onclick="inspect('+i+')">Table '+(linkedTiles.indexOf(a.table)+1)+' · '+esc(a.mood||stages[a.state])+'</button>').join('');
}
function chooseLinked(i){
 if(!pending)return;
 const action=pending.acts[i];pending=null;action.fn();
 $('story').innerHTML='';$('tools').hidden=false;linkedPanel();
}
function linkedTick(){
 if(++subtick===4){
  subtick=0;const step=engine.step();sim.minute=step.minute-1020;
  step.events.forEach(acceptEvent);
  if(step.decision){
   pending=step.decision;$('tools').hidden=true;
   $('story').innerHTML='<h3>'+esc(pending.title)+'</h3><p>'+esc(pending.body)+'</p>'+pending.acts.map((a,i)=>'<button onclick="chooseLinked('+i+')">'+esc(a.label)+'</button><p>'+esc(a.hint)+'</p>').join('');
  }
  if(step.done&&!pending){
   const end=engine.close();end.events.forEach(acceptEvent);sim.done=true;
   people.clear();stats();$('title').textContent='After hours';
   $('panel').innerHTML=row('Dinner revenue',cash(end.day.revenue))+row('Covers',end.day.covers)+row('Cash change',cash(engine.cash()-openingCash))+row('Cash on hand',cash(engine.cash()));
   $('hint').textContent='Service complete';$('start').hidden=false;$('start').textContent='Next dinner →';return;
  }
  stats();linkedPanel();
 }
 for(const a of [...sim.staff,...sim.parties]){
  if(a.path.length){
    const from=point(a.pos),to=point(a.path[0]);
    const step=a.fraction=(a.fraction||0)+1;
    a.lastXY=a.xy=from.map((v,i)=>v+(to[i]-v)*(step-1)/3);
    a.nextXY=from.map((v,i)=>v+(to[i]-v)*step/3);
    a.steps=(a.steps||0)+1;
    if(step===3){a.pos=a.path.shift();a.fraction=0}
  }else a.lastXY=null;
  if(a.role==='Server'&&!a.path.length)serveNext(a);
  if(!a.path.length&&a.state==='walk'){a.state=a.next;a.since=sim.minute}
  if(!a.path.length&&a.state==='exit')a.state='gone';
 }
}
function linkedFrame(now){
 if(sim&&!sim.done&&!pending&&speed){
  const dt=Math.min(100,now-last)*speed;elapsed+=dt;
  while(elapsed>=100&&!sim.done&&!pending){elapsed-=100;linkedTick()}
  if(pending)elapsed=0;
  if(!sim.done){
   const f=elapsed/100;
   for(const a of [...sim.staff,...sim.parties]){
     if(!a.lastXY)continue;
     const to=a.nextXY;
     a.xy=a.lastXY.map((v,i)=>v+(to[i]-v)*f);
     a.stride=((a.steps-1+f)*Math.PI*.65);
   }
   motionBlend=1-Math.exp(-dt/45);paint(true);
  }
 }
 last=now;renderWorld(now);requestAnimationFrame(linkedFrame);
}
engine.start(plan,57);showBlock(false);lockRoom();drawRoom();$('familyButton').hidden=true;
$('title').textContent='Opening night';$('phase').textContent='Suburban High Street';
$('panel').innerHTML='<p>Neighborhood kitchen · 16 seats</p><p>Watch dinner unfold, pick a table to see its order and decide how to handle requests.</p>'+row('Starting cash',cash(engine.cash()))+'<p>Playtest · Reloading starts over.</p>';
$('hint').textContent='Doors open at 6 PM';$('clock').textContent='6:00 PM';
$('start').onclick=linkedOpen;requestAnimationFrame(linkedFrame);
