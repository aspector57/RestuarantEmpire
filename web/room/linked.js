// All management globals stay private. No autosave or access to a player's career.
const engine=(()=>{
/* CORE */
 return SIM;
})();
let linkedTiles=[],plan=null,machineTiles=new Map(),restaurant=null;
const coords=t=>[t%9,Math.floor(t/9)];
function layoutFromRestaurant(){
 restaurant=engine.restaurant();
 linkedTiles=[20,29,38,47,24,33,42,51].slice(0,Math.floor(restaurant.seats/2));
 map={4:'Pass',8:'Plant',18:'Flowers',44:'Plant',36:'Lamp',53:'Jukebox'};
 for(const t of linkedTiles)map[t]='Table';
 machineTiles=new Map();
 const positions=[2,3,5,6,0,7,1,9,10,11,12,14,15,16,17];
 const preferred={'cold-storage':2,'garde-manger':3,oven:5,grill:6,'dry-storage':0,saute:7,bar:1};
 const model={'cold-storage':'Cold','garde-manger':'Prep','dry-storage':'Wine',bar:'Wine'};
 const stations=restaurant.machines.map(m=>{
  const t=positions.includes(preferred[m.station])&&!map[preferred[m.station]]?preferred[m.station]:positions.find(t=>!map[t]);
  if(t==null)throw Error('The starter room has no more machine tiles.');
  map[t]=model[m.station]||'Range';machineTiles.set(m.id,t);
  return {station:m.station,id:m.id,at:coords(t)};
 });
 plan={version:1,width:9,depth:7,entrance:coords(entrance),pass:coords(4),
 tables:linkedTiles.map(t=>({id:'t'+t,at:coords(t),seats:2})),stations,
 blocked:[8,18,44,36,53].filter(t=>!stations.some(m=>m.at[0]+9*m.at[1]===t)).map(coords)};
 const check=engine.do('setFloorPlan',{plan});
 if(!check.ok)throw Error(check.why);
 drawRoom();drawTouches();
}
const dishById=id=>restaurant.menu.find(d=>d.id===id)||{id,name:id,station:'oven'};
const engineCash=()=>engine.company().cash;
const engineDay=()=>engine.company().day+1;
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
let pending=null,night,openingCash,subtick=0;
const visualSeed=value=>Array.from(String(value||'guest')).reduce((a,c)=>(Math.imul(a,31)+c.charCodeAt(0))>>>0,17);
const actor=pos=>({pos,xy:point(pos),path:[]});
const SAVE_KEY='one-street-sim-v1';
let seenKeys=new Set(),lastPanel='',requestSeq=0;
function keepLinked(){
 try{localStorage.setItem(SAVE_KEY,JSON.stringify({save:engine.save(),openingCash,speed}))}catch(_){}
}
function linkedOpen(){
 if(engine.company().live)return;
 layoutFromRestaurant();
 openingCash=engineCash();night=engine.open();
 if(!night){$('hint').textContent='No service tonight.';return}
 beginLinked(night);
 keepLinked();
}
function beginLinked(room){
 people.clear();inspected=null;elapsed=subtick=0;pending=null;seenKeys=new Set();
 restaurant=engine.restaurant();
 sim={inspectPanel:linkedPanel,minute:room.minute-1020,staff:[...restaurant.cooks.map(p=>({...p,role:'Chef'})),...restaurant.servers.map(p=>({...p,role:'Server'}))].map(p=>({...actor(p.role==='Chef'?12:22),...p})),
  parties:[],groups:new Map(),lost:0,served:0,sales:0,log:'Doors open · Select a table to see its order'};
 $('phase').textContent='Dinner '+engineDay()+' · '+restaurant.seats+' seats';$('title').textContent='On the floor';
 $('panel').innerHTML='<div id="tools">'+[0,1,3,6,12].map(n=>'<button value="'+n+'" onclick="setSpeed('+n+')">'+(n?n+'×':'Pause')+'</button>').join('')+'</div><div id="story"></div><div id="checks"></div>';
 $('start').hidden=false;$('start').textContent='Skip to close';$('start').onclick=skipLinked;setSpeed(3);lastPanel='';
}
function restoreLinked(room){
 beginLinked(room);
 engine.eventsAfter(null).forEach(acceptEvent);
 for(const a of sim.parties){if(a.state==='exit'){a.state='gone';continue}a.pos=a.table;a.xy=point(a.table);a.path=[];a.state=a.next||a.state}
 for(const a of sim.staff){a.path=[];a.deliveries=[];a.job=null}
 const live=engine.room();
 pending=live.waiting?engine.situations().find(x=>x.opened!=null&&x.choices?.length)||null:null;
 for(const p of live.parties){const group=sim.groups.get(p.party);if(!group)continue;let i=0;
  const dishes=p.plates.filter(x=>x.state==='served').map(x=>dishById(x.dish));
  for(const a of group.rows){a.portions=dishes.slice(i,i+a.count);i+=a.count;if(a.portions.length){a.dish=a.portions[0];a.state=a.next='eat'}}
 }
 updateLinked(live);
}
function skipLinked(){
 if(!sim||sim.done)return;
 for(let i=0;i<2000&&!sim.done&&!pending;i++){advanceLinked(12*1000,1)}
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
 if(seenKeys.has(e.key))return; if(e.key)seenKeys.add(e.key);
 if(e.type==='arrived')sim.groups.set(e.party,{size:e.size,name:e.known?.name||e.guest,portrait:visualSeed(e.known?.id||e.party),rows:[],orders:[],server:null});
 const group=sim.groups.get(e.party);
 if(!group)return;
 const rows=group.rows;
 if(e.server!=null)group.server=e.server;
 const waiter=sim.staff.find(a=>a.id===(e.server??group.server)),cook=sim.staff.find(a=>a.id===e.cook);
 switch(e.type){
 case 'turned_away':sim.lost+=group.size;sim.log=group.size+' left · '+e.reason.replaceAll('_',' ');break;
 case 'seated':
  for(const id of e.tables||[]){
   const table=Number(id.slice(1)),count=Math.min(2,e.size-rows.length*2);
   if(count<1)break;
   const p={...actor(entrance),table,count,name:group.name,avatarSeed:group.portrait+rows.length*2,arrival:sim.minute,since:sim.minute,state:'walk',next:'read',path:route(map,entrance,table)||[],dishes:[]};
   rows.push(p);sim.parties.push(p);
  }
  sim.log='Party of '+e.size+' seated';break;
 case 'ordered':
  group.orders=e.dishes.map(dishById).filter(Boolean);
  rows.forEach((p,i)=>{p.dishes=group.orders.slice(i*2,i*2+p.count);p.dish=p.dishes[0];p.next='cook';if(p.state==='read')p.state='cook';if(e.regular)p.name=e.regular});
  if(rows.length&&waiter&&!waiter.job&&!waiter.deliveries?.length)dispatch(waiter,rows[0].table);break;
 case 'cook_started':
  if(cook){cook.cooking=1;dispatch(cook,machineTiles.get(e.machine)??3)}break;
 case 'plate_ready':
  if(cook){cook.cooking=0;dispatch(cook,4)}
  if(waiter&&!waiter.job&&!waiter.deliveries?.length)dispatch(waiter,4);break;
 case 'plate_served':{
  const available=r=>(r.assigned||0)<r.count;
  const p=rows.find(r=>available(r)&&r.dishes.some(d=>d.id===e.dish))||rows.find(available);
  if(!p)break;
  p.assigned=(p.assigned||0)+1;
  const dish=dishById(e.dish);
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
 const html=(p?'<hr><small>Table '+(linkedTiles.indexOf(p.table)+1)+'</small><p>'+esc(p.name)+' · '+esc(p.mood||stages[p.state])+'</p><p>'+esc(p.dishes.map(d=>d.name).join(', '))+'</p>'+(!['gone','exit'].includes(p.state)?'<button onclick="visitLinked()">View table</button>':''):'')+
 '<hr><small>Team on duty</small>'+sim.staff.map(a=>row(esc(a.name),esc(a.role))).join('')+'<hr><small>Dining room</small>'+sim.parties.map((a,i)=>['gone','exit'].includes(a.state)?'':'<button onclick="inspect('+i+')">Table '+(linkedTiles.indexOf(a.table)+1)+' · '+esc(a.mood||stages[a.state])+'</button>').join('');
 if($('checks').innerHTML!==html)$('checks').innerHTML=html;
}
function chooseLinked(i,uid){
 const target=engine.situations().find(s=>s.uid===uid)||(uid==null?pending:null);
 if(!target)return;
 const result=engine.answer(target.uid,i);
 if(!engine.company().live){keepLinked();showDesk('<p>'+esc(result.said||result.why)+'</p>');return}
 if(result.ok){if(pending?.uid===target.uid)pending=null;sim.log=result.said||'Situation resolved';keepLinked()}
 else sim.log=result.why;
 lastPanel='';updateLinked(engine.room());
}
function showSituations(room){
 const open=engine.situations();
 const html=open.filter(s=>s.choices?.length).map(s=>'<div class="quote"><small>'+esc(s.place||'Restaurant')+(s.tables?.length?' · '+s.tables.map(t=>'Table '+(linkedTiles.indexOf(Number(t.slice(1)))+1)).join(', '):'')+'</small><h3>'+esc(s.title)+'</h3><p>'+esc(s.body)+'</p>'+s.choices.map(c=>'<button '+(c.affordable===false?'disabled ':'')+'onclick="chooseLinked('+c.index+','+JSON.stringify(s.uid).replaceAll('"','&quot;')+')">'+esc(c.label)+'</button><p>'+esc(c.hint)+'</p>').join('')+'</div>').join('');
 if(html!==lastPanel){$('story').innerHTML=html;lastPanel=html}
}
function updateLinked(room){
 if(!room)return;
 sim.minute=room.minute-1020;sim.sales=room.tonight.takings;sim.served=room.tonight.covers;sim.lost=room.tonight.walkouts+room.tonight.turnedAway;
 showSituations(room);stats();linkedPanel();
}
function finishLinked(){
 const end=engine.close();if(!end)return;
 end.events.forEach(acceptEvent);sim.done=true;people.clear();keepLinked();
 const day=end.day;
 $('phase').textContent='After hours';$('title').textContent='Dinner report';
 showDesk(row('Dinner revenue',cash(day.revenue))+row('Covers',day.covers)+row('Cash change',cash(engineCash()-openingCash))+(end.report?.moments||[]).map(m=>'<p class="note">'+esc(m)+'</p>').join('')+(end.report?.project?'<p>'+esc(end.report.project)+'</p>':''));
}
function advanceLinked(ms,rate){
 if(!sim||sim.done||pending)return;
 const step=engine.tick(ms,rate);if(!step)return;
 sim.minute=step.minute-1020;step.events.forEach(acceptEvent);
 pending=step.stopped||null;
 updateLinked(engine.room());
 if(step.done&&!pending)finishLinked();
}
function linkedTick(){
 if(++subtick===10){subtick=0;advanceLinked(1000,1);if(sim.done)return}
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
  const dt=Math.min(100,Math.max(0,now-(last||now)));
  elapsed+=dt*speed;
  while(elapsed>=100&&!sim.done&&!pending){elapsed-=100;linkedTick()}
  if(pending)elapsed=0;
  if(!sim.done){
   const f=elapsed/100;
   for(const a of [...sim.staff,...sim.parties]){
     if(!a.lastXY)continue;
     a.xy=a.lastXY.map((v,i)=>v+(a.nextXY[i]-v)*f);
     a.stride=((a.steps-1+f)*Math.PI*.65);
   }
   motionBlend=1-Math.exp(-dt/45);paint(true);
  }
 }
 last=now;renderWorld(now);requestAnimationFrame(linkedFrame);
}
function buyLinked(id){
 const result=engine.do('buyTouch',{id},'touch-'+engine.company().active+'-'+id+'-'+(++requestSeq));
 if(result.ok){drawTouches();keepLinked();showDesk('<p class="note">Purchased. Look around the room to see your improvement.</p>')}
 else showDesk('<p class="quote">'+esc(result.why)+'</p>');
}
function showDesk(summary=''){
 restaurant=engine.restaurant();
 $('start').hidden=false;$('start').textContent='Open for service →';$('start').onclick=linkedOpen;
 $('panel').innerHTML=summary+row('Cash on hand',cash(engineCash()))+'<hr><small>Small improvements</small>'+
 restaurant.small.map(t=>'<button class="check" '+(!t.can?'disabled ':'')+'onclick="buyLinked(&quot;'+t.id+'&quot;)"><span>'+esc(t.name)+'<em>'+esc(t.does)+'</em></span><b>'+(t.have?'Owned':cash(t.cost))+'</b></button>').join('')+
 '<hr><div id="story"></div><small>Difficulty</small>'+['relaxed','standard','realistic'].map(id=>'<button class="'+(engine.company().difficulty===id?'on':'')+'" onclick="changeLinkedDifficulty(&quot;'+id+'&quot;)">'+id+'</button>').join('')+'<hr><button onclick="showLinkedAdvice()">Advisor</button>';
 $('hint').textContent='Make the restaurant yours before the next service.';lastPanel='';showSituations(null);
}
function changeLinkedDifficulty(id){engine.do('setDifficulty',{id});keepLinked();showDesk()}
const roomSafeAdvice=new Set(['price','reprice','dearer','drop','dish','restock','repay','feature','repair','hours','campaign','cut','stop']);
let adviceView=[];
function showLinkedAdvice(){
 adviceView=engine.advice();
 $('panel').innerHTML='<button onclick="showDesk()">← Back</button>'+adviceView.map((x,i)=>'<div class="quote"><h3>'+esc(x.head)+'</h3><p>'+esc(x.body)+'</p><p>'+esc(x.teach)+'</p>'+x.options.map((o,j)=>'<div><b>'+esc(o.label)+'</b><p>'+esc(o.effect)+'</p><p>'+esc(o.but)+'</p>'+(roomSafeAdvice.has(o.id)?'<button onclick="takeLinkedAdvice('+i+','+j+')">Choose</button>':'<small>Requires expanded management tools</small>')+'</div>').join('')+'<button onclick="dismissLinkedAdvice('+i+')">Not now</button></div>').join('');
}
function takeLinkedAdvice(i,j){
 const a=adviceView[i],o=a?.options[j];if(!o||!roomSafeAdvice.has(o.id))return;
 if(o.sure&&!(typeof confirm==='function'&&confirm(o.sure)))return;
 const r=engine.do('takeAdvice',{id:a.id,option:o.id,sure:!!o.sure},'advice-'+(++requestSeq));
 keepLinked();showDesk(r.ok?'<p class="note">Advice applied.</p>':'<p>'+esc(r.why)+'</p>');
}
function dismissLinkedAdvice(i){const a=adviceView[i];if(a){engine.do('declineAdvice',{id:a.id});keepLinked();showLinkedAdvice()}}
let touchGroup;
function drawTouches(){
 if(touchGroup)scene.remove(touchGroup);
 touchGroup=group(scene);touchGroup.name='Purchased improvements';
 const owned=new Set(engine.restaurant().small.filter(t=>t.have).map(t=>t.id));
 lighting=owned.has('lights')?2:0;
 const prop=(id,x,z,draw)=>{if(!owned.has(id))return;const g=group(touchGroup,x,z);g.name=id;draw(g)};
 prop('board',-.95,3.38,g=>{
  for(const x of [-.16,.16])box(g,wood,x,.43,0,.05,.86,.055);
  box(g,wood,0,.58,0,.44,.57,.07);box(g,dark,0,.58,.042,.39,.51,.018);
  for(let i=0;i<5;i++)box(g,cream,-.02,.75-i*.08,.055,.25-i%2*.09,.012,.004);
 });
 prop('labels',...point(2),g=>{
  for(let i=0;i<4;i++){box(g,cream,.26,.29+i*.135,.46,.13,.046,.012);box(g,dark,.26,.29+i*.135,.469,.095,.008,.004)}
 });
 prop('knives',...point(3),g=>{
  box(g,wood,.22,.63,.03,.19,.13,.18);for(let i=0;i<4;i++){const k=box(g,0xcbd2c9,.15+i*.045,.77,.02,.022,.20,.025);k.rotation.z=-.2;box(g,dark,.15+i*.045,.89,.02,.036,.075,.035)}
 });
 prop('locker',-3.9,-2.15,g=>{
  for(const x of [-.14,.14]){box(g,0x758786,x,.46,0,.25,.92,.27);box(g,dark,x+.065,.53,.14,.025,.06,.02);for(let i=0;i<3;i++)box(g,dark,x,.76+i*.035,.14,.13,.012,.01)}
  box(g,dark,.36,.58,.05,.16,.20,.15,round);box(g,cream,.36,.72,.05,.12,.09,.12,round);
 });
 prop('lights',0,0,g=>{
  for(const t of [20,24,38,42]){const [x,z]=point(t);box(g,brass,x,1.32,z,.035,.48,.035);box(g,0xffe7ac,x,1.09,z,.34,.18,.34,round);box(g,cream,x,1.0,z,.27,.035,.27,round)}
  for(const x of [-3.75,3.75]){const p=group(g,x,2.2);box(p,wood,0,.09,0,.28,.18,.28,round);for(let i=0;i<6;i++)box(p,green,.11*Math.cos(i),.29,.11*Math.sin(i),.15,.31,.15,ball)}
 });
 prop('plates',0,0,g=>{
  for(const t of linkedTiles){const [x,z]=point(t);for(const dx of [-.155,.155]){box(g,0x426b79,x+dx,.54,z,.188,.017,.188,round);box(g,cream,x+dx,.55,z,.155,.013,.155,round)}}
 });
}
engine.start({seed:57,street:'suburban-high-street',concept:'neighborhood-standard'});
showBlock(false);lockRoom();layoutFromRestaurant();$('familyButton').hidden=true;
$('title').textContent='Opening night';$('phase').textContent='Suburban High Street';
showDesk();
try{const saved=localStorage.getItem(SAVE_KEY);if(saved){const data=JSON.parse(saved);const res=engine.load(data.save||data);if(res.ok){openingCash=data.openingCash??engineCash();if(res.room){restaurant=engine.restaurant();drawTouches();restoreLinked(res.room);setSpeed(data.speed??3)}else{layoutFromRestaurant();showDesk()}}}}catch(e){$('hint').textContent='Save could not be restored: '+e.message}
window.addEventListener('pagehide',keepLinked);
requestAnimationFrame(linkedFrame);
