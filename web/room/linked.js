// All management globals stay private. No autosave or access to a player's career.
const engine=(()=>{
/* CORE */
 // The pinned API does not publish a catalog or applicant list. Expose read-only copies
 // from its documented setup tables; every mutation still goes through SIM.do.
 return Object.freeze({...SIM,
  buildCatalog:()=>JSON.parse(JSON.stringify({machines:EQUIPMENT,furniture:FURNITURE})),
  applicants:()=>JSON.parse(JSON.stringify(G.applicants||[]))
 });
})();
let linkedTiles=[],plan=null,machineTiles=new Map(),tableTiles=new Map(),restaurant=null;
const coords=t=>[t%9,Math.floor(t/9)],tileOf=at=>at[0]+at[1]*9;
const cloneLayout=x=>JSON.parse(JSON.stringify(x));
const defaultDecor={8:'Plant',18:'Flowers',44:'Plant',36:'Lamp',53:'Jukebox'};
const kitchenPositions=[2,3,5,6,0,7,1,9,10,11,12,14,15,16,17];
const preferred={'cold-storage':2,'garde-manger':3,oven:5,grill:6,'dry-storage':0,saute:7,bar:1,coffee:7};
const stationModel={'cold-storage':'Cold','garde-manger':'Prep','dry-storage':'Wine',bar:'Wine',coffee:'Prep'};
const furnitureModel={folding:'Cafe',standard:'Table',walnut:'Booth',designed:'Booth'};
const decorAt=p=>p.decor||Object.fromEntries((p.blocked||[]).map(at=>[tileOf(at),defaultDecor[tileOf(at)]||'Wall']));
function mapFromPlan(p){
 const m={...decorAt(p),[tileOf(p.pass)]:'Pass'};
 for(const t of p.tables)m[tileOf(t.at)]=t.kind||'Table';
 for(const u of p.stations)m[tileOf(u.at)]=stationModel[u.station]||'Range';
 return m;
}
function applyLayout(p){
 plan=cloneLayout(p);map=mapFromPlan(plan);
 linkedTiles=plan.tables.map(t=>tileOf(t.at));
 tableTiles=new Map(plan.tables.map(t=>[t.id,tileOf(t.at)]));
 machineTiles=new Map(plan.stations.map(t=>[t.id,tileOf(t.at)]));
 facing=Object.fromEntries([...plan.tables,...plan.stations].filter(t=>t.rotation).map(t=>[tileOf(t.at),t.rotation]));
 drawRoom();drawTouches();
}
function starterLayout(r){
 const m={4:'Pass',...defaultDecor};
 const tables=[20,29,38,47,24,33,42,51].slice(0,Math.floor(r.seats/2)).map(t=>({id:'t'+t,at:coords(t),seats:2,kind:'Table'}));
 for(const t of tables)m[tileOf(t.at)]='Table';
 const stations=r.machines.map(u=>{
  const tile=kitchenPositions.includes(preferred[u.station])&&!m[preferred[u.station]]?preferred[u.station]:kitchenPositions.find(t=>!m[t]);
  if(tile==null)throw Error('No kitchen tile for '+u.name);m[tile]=stationModel[u.station]||'Range';
  return {station:u.station,id:u.id,at:coords(tile)};
 });
 return {version:1,width:9,depth:7,entrance:coords(entrance),pass:coords(4),tables,stations,decor:{...defaultDecor},blocked:Object.keys(defaultDecor).map(t=>coords(+t))};
}
function layoutFromRestaurant(){
 restaurant=engine.restaurant();
 if(restaurant.floorPlan){applyLayout(restaurant.floorPlan);return}
 const p=starterLayout(restaurant),check=engine.do('setFloorPlan',{plan:p});
 if(!check.ok)throw Error(check.why);applyLayout(p);
}
function layoutWalkable(p){
 const m=mapFromPlan(p);
 // Match renderer's actual staff doorway as well as SIM's own validation.
 return [...p.tables,...p.stations,{at:p.pass}].every(o=>route(m,entrance,tileOf(o.at))!==null);
}
function commitLayout(p){
 if(!layoutWalkable(p))return 'Leave a clear route from the entrance through the kitchen door to every table and machine.';
 const r=engine.do('setFloorPlan',{plan:p});
 if(!r.ok)return r.why;
 restaurant=engine.restaurant();applyLayout(restaurant.floorPlan);keepLinked();return null;
}
function buildTransaction(action,args,add){
 if(engine.company().live)return 'Close service before building.';
 const previous=engine.save(),oldPlan=cloneLayout(plan);
 const result=engine.do(action,args);
 if(!result.ok)return result.why;
 try{
  const r=engine.restaurant(),next=cloneLayout(oldPlan);
  add(next,r);
  const problem=commitLayout(next);if(problem)throw Error(problem);
  return null;
 }catch(e){
  engine.load(previous);restaurant=engine.restaurant();applyLayout(oldPlan);keepLinked();
  return e.message;
 }
}
function vacantTile(p,tiles){
 const m=mapFromPlan(p);return tiles.find(t=>t!==entrance&&t!==staffEntry&&t!==serviceAisle&&!m[t]);
}
const diningSpots=[19,23,21,25,28,32,30,34,37,41,39,43,46,50,48,52,55,57,59,61,27,35,45,54,56,60,62];
function fillTables(p,count,kind){
 // Backtrack to fit a ten-seat purchase without trapping any table or kitchen.
 const existing=new Set(p.tables.map(t=>t.id));
 let serial=1;while(existing.has('table-'+serial))serial++;
 const search=(start,left)=>{
  if(left===0)return true;
  for(let i=start;i<diningSpots.length;i++){
   const tile=diningSpots[i];if(vacantTile(p,[tile])==null)continue;
   while(existing.has('table-'+serial))serial++;
   const id='table-'+serial,entry={id,at:coords(tile),seats:2,kind:furnitureModel[kind]||'Table'};
   p.tables.push(entry);existing.add(id);
   if(layoutWalkable(p)&&search(i+1,left-1))return true;
   p.tables.pop();existing.delete(id);
  }
  return false;
 };
 if(!search(0,count))throw Error('Ten more seats cannot fit in the current room while preserving aisles. Move existing furniture first.');
}
function buyLinkedSeats(kind){
 const problem=buildTransaction('buySeats',{kind},(p,r)=>fillTables(p,(r.seats-p.tables.reduce((n,t)=>n+t.seats,0))/2,kind));
 showBuild(problem||'New tables placed. Move them anywhere accessible.');
 return !problem;
}
function buyLinkedMachine(model){
 const problem=buildTransaction('buyMachine',{model},(p,r)=>{
  const u=r.machines.find(m=>!p.stations.some(s=>s.id===m.id));if(!u)throw Error('No machine was added.');
  const slots=[preferred[u.station],...kitchenPositions].filter(t=>t!=null);
  for(const t of slots){if(vacantTile(p,[t])==null)continue;
   p.stations.push({id:u.id,station:u.station,at:coords(t)});
   if(layoutWalkable(p))return;
   p.stations.pop();
  }
  throw Error('No accessible kitchen tile is free. Rearrange the existing stations first.');
 });
 showBuild(problem||'Machine installed. Select it to reposition.');return !problem;
}
function sellLinkedMachine(id){
 const problem=buildTransaction('sellMachine',{id},p=>{p.stations=p.stations.filter(u=>u.id!==id)});
 showBuild(problem||'Machine sold. The proceeds are in your restaurant account.');return !problem;
}
let buildTile=null,buildTab='layout',partitionTool=null;
function moveLinked(from,to){
 if(engine.company().live||to==null||from===to||to===entrance||to===staffEntry||to===serviceAisle||map[to])return 'Choose an empty, permitted tile.';
 const p=cloneLayout(plan),table=p.tables.find(t=>tileOf(t.at)===from),unit=p.stations.find(t=>tileOf(t.at)===from);
 if(table&&to<kitchenEnd)return 'Tables belong in the dining room.';
 if(unit&&to>=kitchenEnd)return 'Equipment belongs behind the kitchen door.';
 if(table)table.at=coords(to);
 else if(unit)unit.at=coords(to);
 else if(decorAt(p)[from]){p.decor={...decorAt(p)};p.decor[to]=p.decor[from];delete p.decor[from];p.blocked=Object.keys(p.decor).map(t=>coords(+t))}
 else return 'The pass and entrance cannot be moved.';
 return commitLayout(p);
}
function rotateLinked(){
 const p=cloneLayout(plan),item=[...p.tables,...p.stations].find(t=>tileOf(t.at)===buildTile);
 if(!item)return showBuild('Select furniture or a machine to rotate.');
 item.rotation=((item.rotation||0)+1)%4;
 const problem=commitLayout(p);showBuild(problem||'Rotated.');
}
function configurePartition(tile,kind){
 const p=cloneLayout(plan);p.decor={...decorAt(p)};
 if(kind==='remove'){
  if(!['Wall','Window'].includes(p.decor[tile]))return 'Select an interior divider.';
  delete p.decor[tile];
 }else{
  if(tile<kitchenEnd||tile===entrance||tile===serviceAisle||map[tile])return 'Choose an empty dining-room tile.';
  p.decor[tile]=kind;
 }
 p.blocked=Object.keys(p.decor).map(t=>coords(+t));return commitLayout(p);
}
function choosePartition(kind){partitionTool=kind;buildTile=null;showBuild(kind==='remove'?'Select a divider to remove.':'Choose an empty dining-room tile.')}
function selectLinkedTile(tile){
 if(tile==null)return;
 if(partitionTool){const problem=configurePartition(tile,partitionTool);showBuild(problem||'Divider layout saved.');return}
 if(map[tile]){if(tile===tileOf(plan.pass)){showBuild('The service pass is fixed.');return}buildTile=tile;showBuild('Select an empty tile to move this piece.');return}
 if(buildTile==null){showBuild('Select a table, machine, or decoration first.');return}
 const problem=moveLinked(buildTile,tile);
 if(!problem)buildTile=tile;
 showBuild(problem||'Layout saved.');
}
function showBuild(message=''){
 if(engine.company().live)return;
 sim=null;building=true;grid.visible=true;selected=buildTile;drawRoom();
 if(inside)setInside(false);
 canvas.classList?.add('building');
 restaurant=engine.restaurant();
 $('title').textContent='Build & fit out';$('phase').textContent=restaurant.seats+' owned seats · '+restaurant.freeArea+' sq ft free';
 $('start').hidden=true;$('viewMode').disabled=true;
 const cat=engine.buildCatalog(),unit=plan.stations.find(u=>tileOf(u.at)===buildTile);
 const tabs=['layout','seats','equipment'].map(k=>'<button class="'+(buildTab===k?'on':'')+'" onclick="buildTab=&quot;'+k+'&quot;;partitionTool=null;showBuild()">'+({layout:'Layout',seats:'Tables',equipment:'Kitchen'}[k])+'</button>').join('');
 $('panel').innerHTML='<button class="buildSwitch" onclick="endLinkedBuild()">✓ Done building</button>'+row('Cash',cash(engineCash()))+'<div class="tabs">'+tabs+'</div>'+
 (message?'<p class="note">'+esc(message)+'</p>':'')+
 (buildTab==='layout'?'<p>Click a piece, then an empty tile. Moving or rotating owned furniture costs nothing.</p><button onclick="rotateLinked()" '+(buildTile==null?'disabled':'')+'>Rotate selected ↻</button>'+(unit?'<button onclick="sellLinkedMachine(&quot;'+unit.id+'&quot;)">Sell selected machine</button>':'')+ '<p>Green entrance and central kitchen door must stay clear.</p><hr><small>Reconfigurable dividers</small><p>Free layout panels; SIM treats them as blocked tiles.</p>'+[['Wall','Panel wall'],['Window','Glass divider'],['remove','Remove divider']].map(([k,n])=>'<button class="'+(partitionTool===k?'on':'')+'" onclick="choosePartition(&quot;'+k+'&quot;)">'+n+'</button>').join('')+'<button onclick="partitionTool=null;showBuild()">Move furniture</button>' :
 buildTab==='seats'?'<p>Each purchase adds ten actual seats and places five tables. Hire servers before expanding.</p>'+cat.furniture.map(f=>'<button class="check" onclick="buyLinkedSeats(&quot;'+f.id+'&quot;)"><span>'+esc(f.name)+'<em>'+f.foot*10+' sq ft</em></span><b>'+cash(f.perSeat*10)+'</b></button>').join(''):
 cat.machines.map(m=>'<button class="check" onclick="buyLinkedMachine(&quot;'+m.id+'&quot;)"><span>'+esc(m.name)+'<em>'+esc(m.station)+' · '+m.foot+' sq ft</em></span><b>'+cash(m.cost)+'</b></button>').join(''));
 $('hint').textContent=message||'Select a piece, then a destination tile.';
}
function endLinkedBuild(){building=false;buildTile=null;partitionTool=null;selected=null;grid.visible=false;canvas.classList?.remove('building');$('viewMode').disabled=false;drawRoom();showDesk()}
function showLinkedTeam(){
 restaurant=engine.restaurant();
 $('panel').innerHTML='<button onclick="showDesk()">← Back</button><h3>On the payroll</h3>'+restaurant.staff.map(p=>row(esc(p.name),esc(p.role)+' · '+cash(p.wage)+'/hr')).join('')+
 '<h3>Applicants</h3>'+engine.applicants().map(p=>'<button class="check" onclick="hireLinked(&quot;'+p.id+'&quot;)"><span>'+esc(p.name)+'<em>'+esc(p.role)+' · '+cash(p.wage)+'/hr</em></span><b>Hire</b></button>').join('');
}
function hireLinked(id){const r=engine.do('hire',{id});if(r.ok)keepLinked();showLinkedTeam();$('hint').textContent=r.ok?'New employee hired.':r.why}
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
   const table=tableTiles.get(id),count=Math.min(2,e.size-rows.length*2);
   if(count<1||table==null)break;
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
 const html=open.filter(s=>s.choices?.length).map(s=>'<div class="quote"><small>'+esc(s.place||'Restaurant')+(s.tables?.length?' · '+s.tables.map(t=>'Table '+(linkedTiles.indexOf(tableTiles.get(t))+1)).join(', '):'')+'</small><h3>'+esc(s.title)+'</h3><p>'+esc(s.body)+'</p>'+s.choices.map(c=>'<button '+(c.affordable===false?'disabled ':'')+'onclick="chooseLinked('+c.index+','+JSON.stringify(s.uid).replaceAll('"','&quot;')+')">'+esc(c.label)+'</button><p>'+esc(c.hint)+'</p>').join('')+'</div>').join('');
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
 if($('title').textContent==='Build & fit out'){$('title').textContent='Before service';$('phase').textContent='Dinner '+engineDay()+' · '+restaurant.seats+' seats'}
 $('start').hidden=false;$('start').textContent='Open for service →';$('start').onclick=linkedOpen;
 $('panel').innerHTML=summary+row('Cash on hand',cash(engineCash()))+'<button class="buildSwitch" onclick="showBuild()">Build &amp; fit out</button><button onclick="showLinkedTeam()">Staff &amp; hiring</button><hr><small>Small improvements</small>'+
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
 prop('labels',...point(tileOf(plan.stations.find(s=>s.station==='cold-storage')?.at||coords(2))),g=>{
  for(let i=0;i<4;i++){box(g,cream,.26,.29+i*.135,.46,.13,.046,.012);box(g,dark,.26,.29+i*.135,.469,.095,.008,.004)}
 });
 prop('knives',...point(tileOf(plan.stations.find(s=>s.station==='garde-manger')?.at||coords(3))),g=>{
  box(g,wood,.22,.63,.03,.19,.13,.18);for(let i=0;i<4;i++){const k=box(g,0xcbd2c9,.15+i*.045,.77,.02,.022,.20,.025);k.rotation.z=-.2;box(g,dark,.15+i*.045,.89,.02,.036,.075,.035)}
 });
 prop('locker',-3.9,-2.15,g=>{
  for(const x of [-.14,.14]){box(g,0x758786,x,.46,0,.25,.92,.27);box(g,dark,x+.065,.53,.14,.025,.06,.02);for(let i=0;i<3;i++)box(g,dark,x,.76+i*.035,.14,.13,.012,.01)}
  box(g,dark,.36,.58,.05,.16,.20,.15,round);box(g,cream,.36,.72,.05,.12,.09,.12,round);
 });
 prop('lights',0,0,g=>{
  for(const t of linkedTiles.filter((_,i)=>i%2===0)){const [x,z]=point(t);box(g,brass,x,1.32,z,.035,.48,.035);box(g,0xffe7ac,x,1.09,z,.34,.18,.34,round);box(g,cream,x,1.0,z,.27,.035,.27,round)}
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
try{const saved=localStorage.getItem(SAVE_KEY);if(saved){const data=JSON.parse(saved);const res=engine.load(data.save||data);if(res.ok){openingCash=data.openingCash??engineCash();if(res.room){layoutFromRestaurant();restoreLinked(res.room);setSpeed(data.speed??3)}else{layoutFromRestaurant();showDesk()}}}}catch(e){$('hint').textContent='Save could not be restored: '+e.message}
canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onpointerleave=null;
canvas.onclick=e=>{if(building)selectLinkedTile(pick(e));else if(sim&&!sim.done)inspectAt(e)};
window.addEventListener('keydown',e=>{if(!building||['INPUT','SELECT'].includes(e.target?.tagName))return;if(e.key==='Escape'||e.key.toLowerCase()==='r'){e.preventDefault();e.stopImmediatePropagation();if(e.key==='Escape')endLinkedBuild();else rotateLinked()}},true);
window.addEventListener('pagehide',keepLinked);
requestAnimationFrame(linkedFrame);
