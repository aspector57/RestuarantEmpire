// The 3D restaurant. `engine` (backroom.js) holds the rules; everything here goes through it.
let linkedTiles=[],plan=null,machineTiles=new Map(),tableTiles=new Map(),restaurant=null;
const coords=t=>[t%9,Math.floor(t/9)],tileOf=at=>at[0]+at[1]*9;
const cloneLayout=x=>JSON.parse(JSON.stringify(x));
const defaultDecor={8:'Plant',18:'Flowers',44:'Plant',36:'Lamp',53:'Jukebox'};
// With two rows the front one doubles as the aisle; with three, the aisle runs between the machines.
const kitchenSpots=()=>[2,3,5,6,0,7,1,8,...(kitchenRows===3?[18,19,20,21,23,24,25,26]:[]),9,17,10,11,12,14,15,16];
const preferred={'cold-storage':2,'garde-manger':3,oven:5,grill:6,'dry-storage':0,saute:7,bar:1,coffee:7};
const stationModel={'cold-storage':'Cold','garde-manger':'Prep','dry-storage':'Wine',bar:'Wine',coffee:'Prep'};
const furnitureModel={folding:'Folding',standard:'Table',walnut:'Booth',designed:'Grand'};
const decorAt=p=>p.decor||Object.fromEntries((p.blocked||[]).map(at=>[tileOf(at),defaultDecor[tileOf(at)]||'Wall']));
function mapFromPlan(p){
 const m={...decorAt(p),[tileOf(p.pass)]:'Pass'};
 for(const t of p.tables)m[tileOf(t.at)]=t.kind||'Table';
 for(const u of p.stations)m[tileOf(u.at)]=stationModel[u.station]||'Range';
 if(p.walls)wallsOf.set(m,p.walls);
 return m;
}
function applyLayout(p){
 setDepth(p.depth,p.kitchen||2);
 const look=p.look||{};
 finishId=look.floor||0;wallId=look.wall||0;fabric=look.color||0;faceId=look.face||0;trimId=look.trim||0;lampId=look.lamp||0;
 if(drawnAs!==p.depth+'/'+kitchenRows)buildRoom();
 plan=cloneLayout(p);map=mapFromPlan(plan);drawWalls();styleRoom();
 linkedTiles=plan.tables.map(t=>tileOf(t.at));
 tableTiles=new Map(plan.tables.map(t=>[t.id,tileOf(t.at)]));
 machineTiles=new Map(plan.stations.map(t=>[t.id,tileOf(t.at)]));
 facing=Object.fromEntries([...plan.tables,...plan.stations].filter(t=>t.rotation).map(t=>[tileOf(t.at),t.rotation]));
 skin={};for(const u of plan.stations){const m=restaurant?.machines?.find(x=>x.id===u.id);if(m)skin[tileOf(u.at)]=m.model}
 for(const t of plan.tables)skin[tileOf(t.at)]=setOf(t);
 drawRoom();drawTouches();
}
function starterLayout(r){
 const tables=[20,29,38,47,24,33,42,51].slice(0,Math.floor(r.seats/2)).map(t=>({id:'t'+t,at:coords(t),seats:2,kind:'Table'}));
 return {version:1,width:9,depth:7,fresh:true,entrance:coords(58),pass:coords(4),tables,stations:[],decor:{...defaultDecor},blocked:Object.keys(defaultDecor).map(t=>coords(+t))};
}
// One tile is about 14 square feet, so the building's own area says how deep the room is.
const SQFT_PER_ROW=129,DEEPEST=24;
let stored=[];
/* Make the room match what is owned, whatever was bought, sold or built since it was last drawn. */
function layoutFromRestaurant(){
 undoList=[];
 restaurant=engine.restaurant();
 if(engine.company().live){applyLayout(restaurant.floorPlan||plan);return}
 if(fitRoom(restaurant.floorPlan)||fitRoom(null))return;
 throw Error('This restaurant could not be laid out.');
}
function fitRoom(old){
 const r=restaurant,base=setDepthFor(r,old),p=old?cloneLayout(old):starterLayout(r);
 grow(p,base);p.walls??=kitchenLine(p.kitchen||2);
 const owned=new Map(r.machines.map(m=>[m.id,m]));
 p.stations=p.stations.filter(s=>owned.has(s.id)&&owned.get(s.id).station===s.station);
 while(p.tables.reduce((n,t)=>n+t.seats,0)>r.seats)p.tables.pop();
 stored=[];
 for(const m of r.machines)if(!p.stations.some(s=>s.id===m.id)&&!placeMachine(p,m)&&!(deepenKitchen(p)&&placeMachine(p,m)))stored.push(m.name);
 while(!addTables(p,r.seats-p.tables.reduce((n,t)=>n+t.seats,0))&&p.depth<DEEPEST)grow(p,p.depth+1);
 if(p.fresh){delete p.fresh;designed(p,DESIGN_FOR[r.concept]||'house')}
 const same=old&&JSON.stringify(p)===JSON.stringify(old);
 if(!layoutWalkable(p)||!same&&!engine.do('setFloorPlan',{plan:p}).ok)return false;
 restaurant=engine.restaurant();applyLayout(p);return true;
}
function setDepthFor(r,old){return Math.max(old?.depth||7,Math.min(16,Math.round(r.floorArea/SQFT_PER_ROW)))}
function grow(p,depth){setDepth(depth,p.kitchen||2);p.depth=depth;p.entrance=coords(entrance)}
/* A third kitchen row. The dining room and everything in it moves one tile toward the street. */
function deepenKitchen(p){
 if(p.kitchen===3)return false;
 const shift=at=>at[1]>=2?[at[0],at[1]+1]:at;
 for(const t of p.tables)t.at=shift(t.at);
 for(const u of p.stations)u.at=shift(u.at);
 p.decor=Object.fromEntries(Object.entries(decorAt(p)).map(([t,k])=>[tileOf(shift(coords(+t))),k]));
 p.blocked=Object.keys(p.decor).map(t=>coords(+t));
 p.walls=Object.fromEntries(Object.entries(p.walls||{}).map(([e,k])=>{const [x,z,side]=e.split(',');return [x+','+(+z>=2?+z+1:z)+','+side,k]}));
 p.kitchen=3;grow(p,p.depth+1);return true;
}
function placeMachine(p,m){
 for(const t of [preferred[m.station],...kitchenSpots()]){
  if(t==null||vacantTile(p,[t])==null)continue;
  p.stations.push({id:m.id,station:m.station,at:coords(t)});
  if(layoutWalkable(p))return true;
  p.stations.pop();
 }
 return false;
}
// Aisles run down columns 1, 4 and 7, so a full room can still be walked. The front row fills last.
function tableSpots(depth){
 const out=[];
 for(const pair of [[2,6],[0,8],[3,5]])for(let z=kitchenRows;z<depth-1;z++)for(const x of pair)out.push(z*9+x);
 for(const x of [0,8,1,7,2,6])out.push((depth-1)*9+x);
 return out;
}
function addTables(p,seats,kind='Table'){
 let serial=1;
 for(const tile of tableSpots(p.depth)){
  if(seats<=0)return true;
  if(vacantTile(p,[tile])==null)continue;
  while(p.tables.some(t=>t.id==='table-'+serial))serial++;
  p.tables.push(suit({id:'table-'+serial,at:coords(tile),seats:Math.min(2,seats),kind},p.design));
  if(layoutWalkable(p))seats-=2;else p.tables.pop();
 }
 return seats<=0;
}
function layoutWalkable(p){
 const m=mapFromPlan(p);
 // Match renderer's actual staff doorway as well as SIM's own validation.
 return [...p.tables,...p.stations,{at:p.pass}].every(o=>route(m,entrance,tileOf(o.at))!==null);
}
function commitLayout(p){
 if(!layoutWalkable(p))return 'Leave a clear way from the entrance to the pass, every table and every machine.';
 const r=engine.do('setFloorPlan',{plan:p});
 if(!r.ok)return r.why;
 if(JSON.stringify(plan)!==JSON.stringify(p)&&undoList.push(cloneLayout(plan))>40)undoList.shift();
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
  undoList=[];
  return null;
 }catch(e){
  engine.load(previous);restaurant=engine.restaurant();setDepth(oldPlan.depth,oldPlan.kitchen||2);applyLayout(oldPlan);keepLinked();
  return e.message;
 }
}
function vacantTile(p,tiles){
 const m=mapFromPlan(p);return tiles.find(t=>t!==entrance&&t!==staffEntry&&t!==serviceAisle&&!m[t]);
}
function buyLinkedSeats(kind){
 undoList=[];
 const r=engine.do('buySeats',{kind});
 if(r.ok){
  restaurant=engine.restaurant();
  const p=cloneLayout(plan),want=restaurant.seats-p.tables.reduce((n,t)=>n+t.seats,0);
  // New tables look like what was bought. If they do not fit as the room stands, it is laid out for you.
  if(addTables(p,want,furnitureModel[kind])&&engine.do('setFloorPlan',{plan:p}).ok)applyLayout(p);
  else layoutFromRestaurant();
  keepLinked();
 }
 SOUND.play(r.ok?'purchase':'refused');
 showBuild(r.ok?'New tables placed. Move them wherever you like.':r.why);
 return r.ok;
}
function extendLinked(){
 const r=engine.do('extend');
 if(r.ok){layoutFromRestaurant();keepLinked()}
 SOUND.play(r.ok?'purchase':'refused');
 showBuild(r.ok?'The builders have finished. The room is longer.':r.why);
 return r.ok;
}
function buyLinkedMachine(model){
 const problem=buildTransaction('buyMachine',{model},(p,r)=>{
  const u=r.machines.find(m=>!p.stations.some(s=>s.id===m.id));if(!u)throw Error('No machine was added.');
  if(placeMachine(p,u)||deepenKitchen(p)&&placeMachine(p,u))return;
  throw Error('No accessible kitchen tile is free. Rearrange the existing stations first.');
 });
 SOUND.play(problem?'refused':'purchase');
 showBuild(problem||'Machine installed. Select it to reposition.');return !problem;
}
function sellLinkedMachine(id){
 const problem=buildTransaction('sellMachine',{id},p=>{p.stations=p.stations.filter(u=>u.id!==id)});
 SOUND.play(problem?'refused':'purchase');
 showBuild(problem||'Machine sold. The proceeds are in your restaurant account.');return !problem;
}
let buildTile=null,buildTab='layout',partitionTool=null;
const STATIONS={oven:'Ovens',saute:'Ranges',grill:'Grills','garde-manger':'Cold kitchen',coffee:'Coffee',bar:'Bars','cold-storage':'Fridges','dry-storage':'Dry store'};
/* Cheapest to dearest, station by station, each with its own picture. */
const picture3=(id,wide)=>props?'<i style="display:block;'+(wide?'':'width:96px;flex:none')+'">'+thumbnail(id)+'</i>':'';
const machineShop=list=>Object.entries(STATIONS).map(([st,n])=>'<small>'+n+'</small>'+list.filter(m=>m.station===st).sort((a,b)=>a.cost-b.cost).map(m=>'<button class="check" onclick="buyLinkedMachine(&quot;'+m.id+'&quot;)">'+picture3(m.id)+'<span style="flex:1">'+esc(m.name)+'<em>'+m.foot+' sq ft</em></span><b>'+cash(m.cost)+'</b></button>').join('')).join('');
function moveLinked(from,to){
 if(engine.company().live||to==null||from===to||to===entrance||to===staffEntry||to===serviceAisle||map[to])return to===staffEntry||to===serviceAisle?'Your staff start the night there. Leave it clear.':'Choose an empty tile.';
 const p=cloneLayout(plan),table=p.tables.find(t=>tileOf(t.at)===from),unit=p.stations.find(t=>tileOf(t.at)===from);
 if(table&&to<kitchenEnd)return 'Tables belong in the dining room.';
 if(unit&&to>=kitchenEnd&&!['bar','coffee'].includes(unit.station))return 'Only a bar or a coffee machine belongs out in the dining room.';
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
 const problem=commitLayout(p);SOUND.play(problem?'refused':'putdown');showBuild(problem||'Rotated.');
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
 if(partitionTool){const problem=configurePartition(tile,partitionTool);SOUND.play(problem?'refused':partitionTool==='remove'?'wall_remove':'wall_build');showBuild(problem||'Divider layout saved.');return}
 if(map[tile]){if(tile===tileOf(plan.pass)){showBuild('The service pass is fixed.');return}buildTile=tile;SOUND.play('pickup');showBuild('Select an empty tile to move this piece.');return}
 if(buildTile==null){showBuild('Select a table, machine, or decoration first.');return}
 const problem=moveLinked(buildTile,tile);
 SOUND.play(problem?'refused':'putdown');
 if(!problem)buildTile=tile;
 showBuild(problem||'Layout saved.');
}
function showBuild(message=''){
 if(!building)$('panel').scrollTop=0;
 if(engine.company().live)return;
 NOTICE.what('arrange');
 sim=null;building=true;grid.visible=true;selected=buildTile;drawRoom();
 if(inside)setInside(false);
 canvas.classList?.add('building');
 restaurant=engine.restaurant();
 $('title').textContent='Build & fit out';$('phase').textContent=restaurant.seats+' owned seats · '+restaurant.freeArea+' sq ft free';
 $('start').hidden=true;$('viewMode').disabled=true;
 const cat=engine.catalog(),unit=plan.stations.find(u=>tileOf(u.at)===buildTile),seated=plan.tables.find(t=>tileOf(t.at)===buildTile);
 const tabs=['layout','walls','look','seats','equipment'].map(k=>'<button aria-pressed="'+(buildTab===k)+'" class="'+(buildTab===k?'on':'')+'" onclick="$(&quot;panel&quot;).scrollTop=0;buildTab=&quot;'+k+'&quot;;partitionTool=wallTool=null;showBuild()">'+({layout:'Move',walls:'Walls',seats:'Tables',equipment:'Kitchen',look:'Style'}[k])+'</button>').join('');
 $('panel').innerHTML='<button class="buildSwitch" onclick="endLinkedBuild()">✓ Done building</button><button onclick="undoBuild()" '+(undoList.length?'':'disabled')+'>Undo ↶</button>'+row('Cash',cash(engineCash()))+'<div class="tabs">'+tabs+'</div>'+
 (message?'<p class="note">'+esc(message)+'</p>':'')+
 (buildTab==='layout'?'<p>Click a piece, then an empty tile. Moving and turning things is free. Click a table to change its top or its chairs.</p><button onclick="rotateLinked()" '+(buildTile==null?'disabled':'')+'>Rotate selected ↻</button>'+(unit?'<button onclick="sellLinkedMachine(&quot;'+unit.id+'&quot;)">Sell selected machine</button>':'')+(seated?seatPanel(seated):'')+'<p>Keep the entrance clear, and a way to every table and machine.</p>' :
 buildTab==='walls'?wallPanel():
 buildTab==='look'?stylePanel():
 buildTab==='seats'?'<p>Each purchase is ten seats, five small tables. A server can look after about fourteen seats.</p>'+(cat.extend.most>=restaurant.floorArea+cat.extend.area?'<button class="check" '+(cat.extend.can?'':'disabled ')+'onclick="extendLinked()"><span>Extend the building<em>'+cat.extend.area+' sq ft more</em></span><b>'+cash(cat.extend.cost)+'</b></button>':'<p>The building is as big as this street allows.</p>')+cat.furniture.map(f=>'<button class="check" onclick="buyLinkedSeats(&quot;'+f.id+'&quot;)">'+picture3(furnitureModel[f.id])+'<span style="flex:1">'+esc(f.name)+'<em>'+f.foot*10+' sq ft</em></span><b>'+cash(f.perSeat*10)+'</b></button>').join(''):
 machineShop(cat.machines));
 $('hint').textContent=message||'Select a piece, then a destination tile.';
}
function endLinkedBuild(){wallTool=dragging=null;wallGhost.clear();buildTile=null;partitionTool=null;selected=null;grid.visible=false;canvas.classList?.remove('building');$('viewMode').disabled=false;drawRoom();showDesk()}
const dishById=id=>restaurant.menu.find(d=>d.id===id)||{id,name:id,station:'oven'};
const engineCash=()=>engine.company().cash;
const bankNow=()=>{const n=Math.round(engineCash());return (n<0?'−$':'$')+Math.abs(n).toLocaleString('en-US')};
const engineDay=()=>engine.company().day+1;
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
let pending=null,night,openingCash,subtick=0;
const visualSeed=value=>Array.from(String(value||'guest')).reduce((a,c)=>(Math.imul(a,31)+c.charCodeAt(0))>>>0,17);
const actor=pos=>({pos,xy:point(pos),path:[]});
let seenKeys=new Set(),lastPanel='',requestSeq=0;
function keepLinked(){engine.back.keep({openingCash,speed})}
function linkedOpen(){
 if(engine.company().live)return;
 layoutFromRestaurant();
 openingCash=engineCash();night=engine.open();
 if(!night){$('hint').textContent=restaurant.opensIn?'The team is still training. It opens in '+restaurant.opensIn+(restaurant.opensIn===1?' day.':' days.'):'The restaurant has no opening hours. Set some under Service.';return}
 beginLinked(night);SOUND.play('opening');
 keepLinked();
}
function setRoomSpeed(rate){
 setSpeed(rate);
 for(const b of $('tools').children)b.setAttribute?.('aria-pressed',String(+b.value===rate));
}
function beginLinked(room){
 SOUND.reset();
 people.clear();inspected=null;elapsed=subtick=0;pending=null;seenKeys=new Set();
 restaurant=engine.restaurant();
 sim={inspectPanel:linkedPanel,minute:room.minute-1020,staff:[...restaurant.cooks.map(p=>({...p,role:'Chef'})),...restaurant.servers.map(p=>({...p,role:'Server'}))].map(p=>({...actor(p.role==='Chef'?staffEntry:serviceAisle),...p})),
  parties:[],groups:new Map(),lost:0,served:0,sales:0,log:'Doors open · Select a table to see its order'};
 $('phase').textContent='Day '+engineDay()+' · '+restaurant.seats+' seats';$('title').textContent='On the floor';
 $('panel').scrollTop=0;
 $('panel').innerHTML='<div id="tools" role="group" aria-label="Service speed">'+[0,1,3,6,12].map(n=>'<button aria-label="'+(n?n+' times speed':'Pause service')+'" value="'+n+'" onclick="setRoomSpeed('+n+');NOTICE.what(&quot;speed&quot;)">'+(n?n+'×':'Pause')+'</button>').join('')+'</div><div id="story"></div><div id="checks"></div>';
 $('start').hidden=false;$('start').textContent='Skip to close';$('start').onclick=skipLinked;setRoomSpeed(3);lastPanel='';
}
function restoreLinked(room){
 beginLinked(room);
 engine.eventsAfter(null).forEach(e=>acceptEvent(e,true));      // already happened: shown, not heard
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
// A cook with nothing on the stove steps back to a place of their own, instead of everybody waiting at the staff door.
function restCook(a){
 if(a.cooking||a.path.length||a.resting===a.pos)return;
 const [dx]=point(staffEntry),free=[];
 for(let t=9;t<kitchenEnd;t++)if(!map[t]&&t!==staffEntry&&route(map,staffEntry,t))free.push(t);
 if(!free.length)return;
 const far=t=>Math.abs(point(t)[0]-dx)+Math.floor(t/9)*.1;
 free.sort((x,y)=>far(x)-far(y)||x-y);
 const i=sim.staff.filter(b=>b.role==='Chef').indexOf(a),post=free[i%free.length];
 a.resting=post;
 if(a.pos!==post){a.path=route(map,a.pos,post)||[];a.fraction=0}
 a.target=i%4===3&&post%9<8?post+1:post-9;      // most face the counter, some face whoever is next to them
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
function acceptEvent(e,quiet){
 if(seenKeys.has(e.key))return; if(e.key)seenKeys.add(e.key);
 if(quiet!==true)SOUND.event(e);      // forEach passes a number here
 if(e.type==='arrived')sim.groups.set(e.party,{size:e.size,name:e.name||e.guest,profile:e.profile,portrait:visualSeed(e.name||e.party),look:e.look,kind:e.guest,knownId:e.known?.id,rows:[],orders:[],server:null});
 const group=sim.groups.get(e.party);
 if(!group)return;
 const rows=group.rows;
 if(e.type==='renamed'){group.name=group.called=e.name;for(const p of rows)p.name=e.name;return}
 if(e.server!=null)group.server=e.server;
 const waiter=sim.staff.find(a=>a.id===(e.server??group.server)),cook=sim.staff.find(a=>a.id===e.cook);
 switch(e.type){
 case 'turned_away':sim.lost+=group.size;sim.log=group.size+' left · '+e.reason.replaceAll('_',' ');break;
 case 'seated':
  for(const id of e.tables||[]){
   const table=tableTiles.get(id),count=Math.min(2,e.size-rows.length*2);
   if(count<1||table==null)break;
   const p={...actor(entrance),table,count,name:group.name,profile:group.profile,lead:!rows.length,look:group.look,kind:group.kind,party:e.party,row:rows.length,knownId:rows.length?null:group.knownId,avatarSeed:group.portrait+rows.length*2,arrival:sim.minute,since:sim.minute,state:'walk',next:'read',path:route(map,entrance,table)||[],dishes:[]};
   rows.push(p);sim.parties.push(p);
  }
  sim.log=group.profile?.named?group.name+' is here':'Party of '+e.size+' seated';break;
 case 'ordered':
  group.orders=e.dishes.map(dishById).filter(Boolean);
  rows.forEach((p,i)=>{p.dishes=group.orders.slice(i*2,i*2+p.count);p.dish=p.dishes[0];p.next='cook';if(p.state==='read')p.state='cook';if(e.regular&&!group.called)p.name=e.regular});
  if(rows.length&&waiter&&!waiter.job&&!waiter.deliveries?.length)dispatch(waiter,rows[0].table);break;
 case 'cook_started':
  if(cook){cook.cooking=1;cook.resting=null;dispatch(cook,machineTiles.get(e.machine)??3)}break;
 case 'plate_ready':
  if(cook){cook.cooking=0;cook.resting=null;dispatch(cook,4)}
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
/* A few lines about who is at the table. */
function guestCard(p){
 const q=p.profile;if(!q)return '';
 const nth=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
 const line=[q.sort[0].toUpperCase()+q.sort.slice(1),q.job].filter(Boolean).join(' · ');
 return '<p>'+esc(line)+'<br>'+(q.visits?esc(nth(q.visits+1))+' visit':'First time here')+'</p>'+(q.favorite?row('Usually has',esc(q.favorite)):'')+(q.server?row('Asks for',esc(q.server)):'')+(q.diet?row('Diet',esc(q.diet)):'')+
  (q.next?row(q.next.kind[0].toUpperCase()+q.next.kind.slice(1),q.next.days?'in '+q.next.days+(q.next.days===1?' day':' days'):'today'):'');
}
/* Call a guest what you like: they keep the name whenever they come back. */
let naming=null;
function nameLinked(){
 naming=inspected;lastPanel='';linkedPanel();
 const box=$('guestName');box.focus();box.select();
 box.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')nameDone(true);if(e.key==='Escape')nameDone(false)};
}
function nameDone(keep){
 const p=naming,box=$('guestName');naming=null;
 if(keep&&p&&box){const r=engine.do('renameGuest',{party:p.party,name:box.value});sim.log=r.ok?'They go by '+box.value.trim()+' now':r.why;engine.eventsAfter(null).forEach(acceptEvent);keepLinked()}
 linkedPanel();
}
function linkedPanel(){
 const p=inspected;
 if(naming&&naming===p&&$('guestName'))return;
 if(naming!==p)naming=null;
 $('hint').textContent=sim.log;
 const html=(p?'<hr><small>Table '+(linkedTiles.indexOf(p.table)+1)+'</small><p><b>'+esc(p.name)+'</b> · '+esc(p.mood||stages[p.state])+'</p>'+(naming?'<p><input id="guestName" maxlength="30" aria-label="Guest name" value="'+esc(p.name)+'"> <button onclick="nameDone(true)">Save name</button></p>':'')+guestCard(p)+'<p>'+esc(p.dishes.map(d=>d.name).join(', '))+'</p>'+(!['gone','exit'].includes(p.state)?'<button onclick="visitLinked()">View table</button>'+(p.profile?.friend||naming?'':'<button onclick="nameLinked()">Rename</button>'):''):'')+
 '<hr><small>Team on duty</small>'+sim.staff.map(a=>row(esc(a.name),esc(a.role))).join('')+'<hr><small>Dining room</small>'+sim.parties.map((a,i)=>['gone','exit'].includes(a.state)?'':'<button class="tableTicket" aria-pressed="'+(p===a)+'" onclick="inspect('+i+')"><b>Table '+(linkedTiles.indexOf(a.table)+1)+'</b> '+esc(a.name)+'<em>'+esc(a.mood||stages[a.state])+'</em></button>').join('');
 if($('checks').innerHTML!==html)$('checks').innerHTML=html;
}
function chooseLinked(i,uid){
 const target=engine.situations().find(s=>s.uid===uid)||(uid==null?pending:null);
 if(!target)return;
 const result=engine.answer(target.uid,i);
 if(!engine.company().live){keepLinked();showDesk('<p>'+esc(result.said||result.why)+'</p>');return}
 if(result.ok){sceneKey='-';if(pending?.uid===target.uid)pending=null;sim.log=result.said||'Situation resolved';keepLinked()}
 else sim.log=result.why;
 lastPanel='';updateLinked(engine.room());
}
/* The people and tables a question is about, in the room while it is waiting for an answer. */
const AT_DOOR=new Set(['visitor_at_door','party_at_door','family_arrives','visitor_with_notebook','knock_at_door','musician_plays','celebrity_arrival','late_arrival','friends_arrive']);
const onScene=group(scene);let sceneKey='';
function stageSituations(open){
 const asked=sim&&!sim.done?open.filter(s=>s.opened!=null&&s.choices?.length):[],key=asked.map(s=>s.uid).join();
 if(key===sceneKey)return;
 sceneKey=key;onScene.clear();
 let caller=0;
 for(const s of asked){
  for(const id of s.tables||[]){
   const t=tableTiles.get(id);if(t==null)continue;
   const [x,z]=point(t),mark=group(onScene,x,z);mark.name='marker';
   box(mark,brass,0,1.52,0,.09,.24,.09,round);box(mark,brass,0,1.32,0,.1,.1,.1,ball);
  }
  if(!s.tables?.length&&AT_DOOR.has(s.cue)&&caller<4){
   const v=person([0x496b86,0x7d4a42,0x516842,0x9c704a][visualSeed(s.id)%4],false,1+visualSeed(s.id)%48),side=caller%2?1:-1;
   v.name='visitor';if(v.book)v.book.visible=false;if(v.tray)v.tray.visible=false;
   v.position.set(side*(.45+.7*(caller>>1)),standingLift,point(entrance)[1]-1.35);v.rotation.y=.61;
   box(v,brass,0,1.42,0,.07,.2,.07,round);box(v,brass,0,1.25,0,.08,.08,.08,ball);
   onScene.add(v);caller++;
  }
 }
}
function showSituations(room){
 const open=engine.situations();stageSituations(open);
 const html=open.filter(s=>s.choices?.length).map(s=>'<div class="quote"><small>'+(s.tables?.length?(/^table$/i.test(s.place||'')?'':esc(s.place||'Restaurant')+' · ')+s.tables.map(t=>'Table '+(linkedTiles.indexOf(tableTiles.get(t))+1)).join(', '):esc(s.place||'Restaurant'))+'</small><h3>'+esc(s.title)+'</h3><p>'+esc(s.body)+'</p>'+s.choices.map(c=>'<button '+(c.affordable===false?'disabled ':'')+'onclick="chooseLinked('+c.index+','+JSON.stringify(s.uid).replaceAll('"','&quot;')+')">'+esc(c.label)+'</button><p>'+esc(c.hint)+'</p>').join('')+'</div>').join('');
 if(html!==lastPanel){
  $('story').innerHTML=html;lastPanel=html;
  if(pending&&html){
   $('panel').scrollTop=0;
  }
 }
}
function updateLinked(room){
 if(!room)return;
 sim.minute=room.minute-1020;sim.sales=room.tonight.takings;sim.served=room.tonight.covers;sim.lost=room.tonight.walkouts+room.tonight.turnedAway;
 showSituations(room);stats();linkedPanel();
}
function finishLinked(){
 const end=engine.close();if(!end)return;
 end.events.forEach(acceptEvent);sim.done=true;people.clear();stageSituations([]);layoutFromRestaurant();keepLinked();
 const day=end.day;
 SOUND.play('closing');SOUND.play(engineCash()>=openingCash?'good_night':'bad_night');
 sim.sales=day.revenue;sim.served=day.covers;      // the totals include whoever was still eating
 $('phase').textContent='After hours';$('title').textContent='Service report';
 const change=engineCash()-openingCash;
 showDesk('<div class="receipt">'+row('Sales',cash(day.revenue))+row('Guests served',day.covers)+(end.bills||[]).map(b=>row(esc(b.name),(b.amount>0?'+':'')+cash(b.amount))).join('')+row('Cash change',(change>0?'+':'')+cash(change))+row('Closing balance',cash(engineCash()))+'</div>'+troubleLine(end.report)+(end.report?.moments||[]).map(m=>'<p class="note">'+esc(m)+'</p>').join('')+(end.report?.project?'<p>'+esc(end.report.project)+'</p>':''),true);
}
function advanceLinked(ms,rate){
 if(!sim||sim.done||pending)return;
 const step=engine.tick(ms,rate);if(!step)return;
 sim.minute=step.minute-1020;step.events.forEach(acceptEvent);
 pending=step.stopped||null;
 if(pending)SOUND.event({...pending,type:'house_event',asked:true});
 updateLinked(engine.room());STORY.look();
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
  if(a.role==='Chef')restCook(a);
  if(!a.path.length&&a.state==='walk'){a.state=a.next;a.since=sim.minute}
  if(!a.path.length&&a.state==='exit')a.state='gone';
 }
}
/* What the room sounds like follows who is sitting in it, twice a second. */
let heard=-Infinity;
function listen(now){
 if(now-heard<500)return;
 heard=now;
 const room=sim&&!sim.done?engine.room():null,parties=room?.parties||[];
 SOUND.update({seated:parties.filter(p=>p.stage!=='arriving').reduce((n,p)=>n+p.size,0),cooking:parties.reduce((n,p)=>n+p.plates.filter(x=>x.state==='cooking').length,0),
  speed:room?speed:0,paused:!room||!speed||!!pending,inside,style:restaurant?.concept});
}
/* Outside the windows: what day it is, and whatever is falling. */
let seasonNext=0,seasonAt=0;
function seasonFrame(now){
 if(now>seasonNext){seasonNext=now+1000;const c=engine.company();if(c)SEASONS.set(c.season,c.day);drawKeepsake();CREATOR.redress()}
 SEASONS.frame(Math.min(100,Math.max(0,now-(seasonAt||now))));seasonAt=now;
}
function linkedFrame(now){
 listen(now);STORY.frame();GUIDE.frame();seasonFrame(now);
 if(sim&&!sim.done&&!pending&&speed&&!titleUp&&!STORY.talking()){
  const dt=Math.min(100,Math.max(0,now-(last||now)));
  elapsed+=dt*speed;lifeClock+=dt/1000*Math.min(2,speed);
  while(elapsed>=100&&!sim.done&&!pending&&!STORY.talking()){elapsed-=100;linkedTick()}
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
 const since=Math.min(100,Math.max(0,now-(last||now)));last=now;CREATOR.frame(now);sceneFrame(now,since);requestAnimationFrame(linkedFrame);
}
/* THE SCRAPBOOK ON ITS STAND, by the door, once there is something in it. Pressing it opens the book. */
let keepsake=null,keepsakeKey='';
function drawKeepsake(){
 const pages=engine.memories().pages,key=pages.length+'/'+roomDepth+'/'+engine.company().active;
 if(key===keepsakeKey&&keepsake?.parent)return;
 keepsakeKey=key;keepsake?.removeFromParent();keepsake=null;if(!pages.length)return;
 const g=keepsake=group(scene,1.28,roomDepth-3.74);g.name='keepsake';
 box(g,wood,0,.02,0,.24,.04,.24);box(g,wood,0,.4,0,.05,.74,.05);
 const top=group(g,0,0);top.position.y=.8;top.rotation.x=-.42;                              // tilted back towards whoever is standing at it
 box(top,wood,0,0,0,.5,.03,.36);box(top,wood,0,.03,.17,.5,.05,.02);
 box(top,0x31513f,0,.03,0,.45,.022,.32);
 for(const s of [-1,1]){const leaf=box(top,cream,s*.104,.05,0,.2,.016,.29);leaf.rotation.z=s*.06;
  for(let i=0;i<3;i++)box(top,0x8b8374,s*.104,.063,.06+i*.03,.13-i*.02,.003,.006)}
 box(top,0x9a6a4a,-.104,.064,-.06,.12,.004,.1);box(top,0xd9b88a,-.104,.067,-.06,.095,.004,.076);box(top,brass,.104,.064,-.06,.05,.006,.05,round);
 box(top,0x8e2f2a,.01,.055,.15,.022,.006,.1);
}
function onKeepsake(e){
 if(!keepsake?.parent||building||titleUp)return false;
 const r=canvas.getBoundingClientRect();ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},inside?eye:cam);
 keepsake.updateMatrixWorld(true);return ray.intersectObject(keepsake,true).length>0;
}
function buyLinked(id){
 const result=engine.do('buyTouch',{id},'touch-'+engine.company().active+'-'+id+'-'+(++requestSeq));
 SOUND.play(result.ok?'purchase':'refused');
 if(result.ok){
  const item=restaurant.small.find(t=>t.id===id);
  drawTouches();keepLinked();
  showDesk('<p class="note" role="status"><b>'+esc(item?.name||'Improvement')+' added.</b> '+esc(item?.does||'')+'</p>');
 }
 else showDesk('<p class="quote">'+esc(result.why)+'</p>');
}
/* What held the night back, and anything that cost money without anybody being asked. */
function troubleLine(r){return [r?.why,r?.cost].filter(Boolean).map(t=>'<p>'+esc(t)+'</p>').join('')}
/* A night somebody else runs: it is not watched, and the results are waiting in the morning. */
function nightOff(){
 const r=engine.do('nightOff');
 if(!r.ok)return showDesk('<p class="quote">'+esc(r.why)+'</p>');
 const had=engineCash(),here=engine.company().active;
 engine.skip(1);engine.visit(here);layoutFromRestaurant();keepLinked();
 const report=engine.report(),led=report?.led,change=engineCash()-had;
 $('title').textContent='The morning after';$('phase').textContent='Day '+engineDay();
 showDesk(led?'<p class="note">'+esc(led.line)+'</p><div class="receipt">'+row('Guests served',led.covers)+row('You expected','~'+led.expected)+row('Sales',cash(led.takings))+row('Gave up waiting',led.walkouts)+row('Cash change',(change>0?'+':'')+cash(change))+'</div>'+
  troubleLine(report)+(report.decisions||[]).map(d=>'<p>'+esc(d)+'</p>').join('')+(report.moments||[]).map(m=>'<p class="note">'+esc(m)+'</p>').join(''):'',true);
}
/* The company's scrapbook, and what has been said. Plain on purpose: how it looks is still to be drawn. */
function showScrapbook(){
 $('panel').scrollTop=0;
 const book=engine.memories(),said=engine.storyHistory();
 $('title').textContent='Scrapbook';
 $('panel').innerHTML='<button onclick="showDesk()">← Back</button>'+(book.pages.length?'':'<p class="note">'+esc(book.empty)+'</p>')+
  book.pages.map(p=>'<article class="page"><small>'+esc(p.restaurant)+'</small><h3>'+esc(p.title)+'</h3>'+guestPicture(p.guest)+p.lines.map(l=>'<p>'+esc(l.say)+'<small>'+dateOf(l.day)+'</small></p>').join('')+'</article>').join('')+
  (said.length?'<details><summary>Conversations <span>'+said.length+'</span></summary>'+said.map(b=>'<p><small>Day '+(b.day+1)+(b.title?' · '+esc(b.title):'')+'</small><br>'+b.lines.map(l=>(l.who?'<b>'+esc(l.who.name)+'</b> ':'')+esc(l.say)).join('<br>')+(b.answer?'<br><em>'+esc(b.answer.label)+'</em>':'')+'</p>').join('')+'</details>':'');
}
/* The day a page was written, the way the rest of the game counts. */
const dateOf=day=>'Day '+(day+1);
/* A photograph of a guest, kept as who they are and drawn when it is looked at. */
function guestPicture(g){
 const src=typeof portrait==='function'&&g?.key?portrait({guest:g}):null;
 return src?'<figure><img alt="" src="'+src+'"><figcaption>'+esc(g.name)+'</figcaption></figure>':'';
}
const DATE_ICON={season:'☼',competition:'★',money:'$',restaurant:'⌂',promise:'✎',guest:'♥',street:'◈'};
function showCalendar(){
 const c=engine.calendar(),cap=s=>s[0].toUpperCase()+s.slice(1),when=n=>n===0?'Today':n===1?'Tomorrow':'In '+n+' days';
 $('panel').scrollTop=0;$('title').textContent='Calendar';
 $('panel').innerHTML='<button onclick="showDesk()">← Back</button><div class="seasonbar" style="--at:'+(c.seasonDay/90*100).toFixed(1)+'%"><b>'+cap(c.season)+', year '+c.year+'</b><span>'+cap(c.next.season)+' in '+c.next.days+(c.next.days===1?' day':' days')+'</span><i></i></div>'+
  [['This week',0,7],['This month',8,30],['Later',31,999]].map(([name,a,b])=>{
   const list=c.dates.filter(d=>d.days>=a&&d.days<=b);
   return list.length?'<h4>'+name+'</h4><ul class="dates">'+list.map(d=>'<li class="'+d.kind+'"><i aria-hidden="true">'+DATE_ICON[d.kind]+'</i><div><b>'+esc(d.title)+'</b>'+(d.say?'<p>'+esc(d.say)+'</p>':'')+(d.site?'<p>'+esc(d.site)+'</p>':'')+'</div><span>'+when(d.days)+'</span></li>').join('')+'</ul>':'';
  }).join('');
}
/* Before and after service. The room shows tonight; everything longer than tonight is in the office. */
const ROOMS=[
 ['menu','Menu & prices','Dishes, marketing','M5 3h14v18H5z M9 3v18 M12 8h4 M12 12h4'],
 ['team','Staff','Hiring, shifts, pay','M15 20v-2a6 6 0 0 0-12 0v2 M9 4a3 3 0 1 0 0 6 3 3 0 1 0 0-6 M16 5a3 3 0 0 1 0 6 M17 14q4 1 4 6'],
 ['pantry','Supplies','Stock, suppliers','M3 5h18v4H3z M5 9v11h14V9 M10 13h4'],
 ['service','Service','Hours, guests, rivals','M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18 M12 7v5l4 2'],
 ['books','Finances','Books, loans, goals','M3 20h18 M6 16v-4 M12 16V5 M18 16V9'],
 ['build','Properties','Equipment, sites','M4 10v11h16V10 M3 10l2-7h14l2 7q-3 4-6 0-3 4-6 0-3 4-6 0 M9 21v-6h6v6']
];
function deskButton([tab,name,what,path]){
 return '<button onclick="toOffice(&quot;'+tab+'&quot;)"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>'+name+'<em>'+what+'</em></button>';
}
function prepareRoomControls(){
 if(typeof document.createElement!=='function')return;
 for(const b of document.querySelectorAll('footer button')){
  const label={'−':'Zoom out','+':'Zoom in','Center':'Reset camera'}[b.textContent];
  if(label){b.title=label;b.setAttribute('aria-label',label)}
 }
 $('covers').previousElementSibling.textContent='Served';
 $('lost').previousElementSibling.textContent='Lost guests';
 $('hint').setAttribute('role','status');
}
function officeGuide(root,tab,aim){
 if(!root)return;
 root.querySelector('.fieldTip')?.remove();
 root.querySelector('.guideTarget')?.classList.remove('guideTarget');
 if(!aim)return;
 const {id,title,body}=aim;
 const dish=root.querySelector('#panel .dish .priceline input[type=range]')?.closest('.dish');
 const site=root.querySelector('#sitestrip [data-open]')?.parentElement;
 const target=(id==='prices'||id==='card'?dish:id==='second'?site:root.querySelector('[data-guide="'+id+'"]'))||root.querySelector('#panel .card');
 if(!target)return;
 const tip=document.createElement('div'),h=document.createElement('strong'),p=document.createElement('p'),close=document.createElement('button');
 tip.className='fieldTip';tip.tabIndex=-1;tip.setAttribute('role','note');
 h.textContent=title;p.textContent=body;
 close.type='button';close.className='btn';close.textContent='Got it';
 close.onclick=()=>{tip.remove();target.classList.remove('guideTarget');target.tabIndex=-1;target.focus({preventScroll:true})};
 tip.append(h,p,close);target.classList.add('guideTarget');target.before(tip);
 tip.focus({preventScroll:true});tip.scrollIntoView({block:'start'});
}
function toOffice(tab='service',aim=null){
 const s=engine.story();
 if(s&&!engine.company().live)engine.do('storySaw',{tab});
 if(!engine.back.open(tab)){$('hint').textContent='Close the restaurant for the night first.';return}
 const root=document.getElementById('backroom')?.shadowRoot;
 if(!root)return;
 if(!root.querySelector('.tabs').dataset.tour){
  root.querySelector('.tabs').dataset.tour='1';
  root.addEventListener('click',e=>{
   const page=e.target.closest?.('.tab')?.dataset.tab;
   if(!page||!engine.story())return;
   engine.do('storySaw',{tab:page});
   officeGuide(root,page);
  });
 }
 if(s)officeGuide(root,tab,aim);
}

/* Whatever was done in the office, the room catches up. */
function backToRoom(){
 if(!engine.back.entered()){TITLE.show();return}
 buildTile=null;partitionTool=null;layoutFromRestaurant();keepLinked();showDesk();
}
function enterRoom(){
 STORY.reset();
 people.clear();sim=null;pending=null;stageSituations([]);openingCash=engineCash();GUIDE.begin();
 layoutFromRestaurant();CREATOR.begin(GAME.takeLooks(),false);resumeEvening(engine.room());
}
function resumeEvening(room){
 if(!room)return showDesk();
 const kept=engine.back.evening();
 openingCash=kept.openingCash??engineCash();restoreLinked(room);setRoomSpeed(kept.speed??3);
}
/* Never over a restaurant that is already there: another place, or the list of them if all three are taken. */
function newGame(){
 const here=engine.back.slots()[engine.back.slot-1];
 if(!here.saved&&!here.broken)return engine.back.setup();
 const r=GAME.startSandbox();if(!r.ok)TITLE.show(r.why);
}
function keepNow(){if(engine.back.entered())keepLinked()}
function skipLinkedDays(n){
 const had=engineCash(),r=engine.skip(n);
 if(!r)return;
 NOTICE.what('skip');
 layoutFromRestaurant();keepLinked();
 const change=engineCash()-had;
 $('title').textContent='Before service';$('phase').textContent='Day '+engineDay();
 showDesk('<p class="note">'+r.days+(r.days===1?' day':' days')+' went by. '+(change<0?'You are '+cash(-change)+' down.':'You are '+cash(change)+' up.')+(r.days<n?' Something needs you, so it stopped there.':'')+'</p>');
}
function visitSite(i){engine.visit(i);layoutFromRestaurant();keepLinked();showDesk()}
function newsCard(news){
 return news?'<div class="quote"><small>Needs you</small><h3>'+esc(news.title)+'</h3><p>'+esc(news.body)+'</p><button onclick="toOffice()">Review now</button></div>':'';
}
function showDesk(summary='',report=false){
 const c=engine.company();restaurant=engine.restaurant();
 building=false;grid.visible=false;$('viewMode').disabled=false;
 $('houseName').textContent=restaurant.name;$('streetName').textContent=restaurant.streetName;stats();
 $('panel').scrollTop=0;
 if(!report){$('title').textContent='Before service';$('phase').textContent=(c.season?c.season[0].toUpperCase()+c.season.slice(1)+' · day ':'Day ')+engineDay()}
 if(c.closed){
  $('title').textContent='It is over';$('phase').textContent='Closed on day '+c.closed.day;
  $('start').hidden=true;$('hint').textContent='The restaurant has closed.';
  $('panel').innerHTML='<p>'+(c.closed.twice?'The account went under a second time and the bank would not cover it again.':'The loan fell due and there was not enough in the account to pay it.')+'</p>'+row('Still owed',cash(c.closed.owed))+
   '<p>Look at the books to see where it went wrong. Every street and every kind of restaurant can be made to pay.</p><button class="buildSwitch" onclick="newGame()">Open a new restaurant</button><button onclick="toOffice(&quot;books&quot;)">Look at the books</button>';
  return;
 }
 $('start').hidden=false;$('start').textContent='Open for service →';$('start').onclick=linkedOpen;
 STORY.keepReport(summary,report);
 const f=restaurant.forecast,small=restaurant.small.filter(t=>!t.have);
 $('panel').innerHTML=summary+GUIDE.desk()+STORY.card()+newsCard(c.news)+'<div id="story"></div>'+
 (c.restaurants.length>1?'<small>Your restaurants</small><div class="plain">'+c.restaurants.map(s=>'<button class="'+(s.index===c.active?'on':'')+'" onclick="visitSite('+s.index+')">'+esc(s.name)+'</button>').join('')+'</div>':'')+
 '<div class="outlook">'+(f?row('Expected guests','~'+Math.round(f.covers)):'')+row('Reputation',restaurant.standing+' / 100')+'</div>'+
 (restaurant.opensIn?'<p class="note">The team is training. The doors open in '+restaurant.opensIn+(restaurant.opensIn===1?' day':' days')+'.</p>':'')+
 (stored.length?'<p class="quote">There is no kitchen tile free for: '+esc(stored.join(', '))+'. It still works, but move things around to give it a place.</p>':'')+
 '<div class="desk">'+ROOMS.map(deskButton).join('')+'</div>'+
 '<div class="plain shortcuts"><button onclick="showBuild()">Arrange room</button><button onclick="showLinkedAdvice()">Ask the Advisor</button><button onclick="showCalendar()">Calendar</button><button onclick="showScrapbook()">Scrapbook</button><button onclick="CREATOR.edit(&quot;owner&quot;)">You</button><button onclick="CREATOR.edit(&quot;restaurant&quot;)">Sign &amp; uniforms</button>'+(restaurant.lead&&!restaurant.lead.why&&!restaurant.opensIn?'<button onclick="nightOff()">Leave '+esc(restaurant.lead.name.split(' ')[0])+' in charge tonight</button>':'')+'</div>'+
 (small.length?'<details><summary>Small improvements <span>From '+cash(Math.min(...small.map(t=>t.cost)))+'</span></summary>'+small.map(t=>'<button class="check" '+(!t.can?'disabled ':'')+'onclick="buyLinked(&quot;'+t.id+'&quot;)"><span>'+esc(t.name)+'<em>'+esc(t.does)+'</em></span><b>'+cash(t.cost)+'</b></button>').join('')+'</details>':'')+
 '<details><summary>Skip ahead</summary><p>Run service automatically until a decision needs you.</p><div class="plain"><button onclick="skipLinkedDays(1)">1 day</button><button onclick="skipLinkedDays(7)">1 week</button><button onclick="skipLinkedDays(30)">30 days</button></div></details>'+STORY.options()+GUIDE.again();
 $('hint').textContent='';lastPanel='';showSituations(null);STORY.look();
}
let adviceView=[];
function showLinkedAdvice(){
 NOTICE.what('advisor');
 $('panel').scrollTop=0;
 adviceView=engine.advice();
 $('title').textContent='The Advisor';
 $('panel').innerHTML='<button onclick="showDesk()">← Back</button>'+(adviceView.length?'':'<p class="note">Nothing needs changing right now. Open the doors.</p>')+adviceView.map((x,i)=>'<div class="quote"><h3>'+esc(x.head)+'</h3><p>'+esc(x.body)+'</p>'+(x.teach?'<p>'+esc(x.teach)+'</p>':'')+x.options.map((o,j)=>'<div><button onclick="takeLinkedAdvice('+i+','+j+')">'+esc(o.label)+'</button><p>'+esc(o.effect)+' '+esc(o.but)+'</p></div>').join('')+'<button onclick="dismissLinkedAdvice('+i+')">Not now</button></div>').join('');
}
function takeLinkedAdvice(i,j){
 const a=adviceView[i],o=a?.options[j];if(!o)return;
 if(o.sure&&!(typeof confirm==='function'&&confirm(o.sure)))return;
 engine.back.wanted();
 const r=engine.do('takeAdvice',{id:a.id,option:o.id,sure:!!o.sure},'advice-'+(++requestSeq)),tab=engine.back.wanted();
 layoutFromRestaurant();keepLinked();showDesk(r.ok?'<p class="note">Done.</p>':'<p class="quote">'+esc(r.why)+'</p>');
 if(tab)toOffice(tab);
}
function dismissLinkedAdvice(i){const a=adviceView[i];if(a){engine.do('declineAdvice',{id:a.id});keepLinked();showLinkedAdvice()}}
let touchGroup;
function drawTouches(){
 if(touchGroup)scene.remove(touchGroup);
 touchGroup=group(scene);touchGroup.name='Purchased improvements';
 const owned=new Set(engine.restaurant().small.filter(t=>t.have).map(t=>t.id));
 lighting=owned.has('lights')?2:0;
 const prop=(id,x,z,draw)=>{if(!owned.has(id))return;const g=group(touchGroup,x,z);g.name=id;draw(g)};
 prop('board',-.95,roomDepth-3.62,g=>{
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
showBlock(false);lockRoom();layoutFromRestaurant();styleRoom();$('familyButton').hidden=true;
$('title').textContent='Opening night';
engine.back.listen(backToRoom,enterRoom);engine.back.onSaved(NOTICE.saved);
function boot(){
 if(GAME.pending())return;
 // A game saved by the first 3D build lives under its own key. It is read once and kept.
 let old=null;if(engine.back.slot===1)try{old=JSON.parse(localStorage.getItem('one-street-sim-v1'))}catch(_){}
 const title=TITLE.wanted();
 if(!engine.back.saved()&&!old){showDesk();if(title)TITLE.show();else newGame();return}
 const fromOld=!engine.back.saved(),r=engine.back.resume(fromOld?old.save||old:null);
 if(!r.ok){layoutFromRestaurant();showDesk();if(title)TITLE.show();else newGame();$('hint').textContent=r.why;return}
 layoutFromRestaurant();
 if(fromOld&&old.openingCash!=null)engine.back.keep({openingCash:old.openingCash,speed:old.speed});
 CREATOR.resume();resumeEvening(r.room);if(title)TITLE.show();
}
prepareRoomControls();
boot();
// A page may make no sound until somebody has touched it.
for(const k of ['click','keydown'])document.addEventListener?.(k,e=>{if(e.isTrusted)SOUND.start()},true);
canvas.onpointerdown=wallDown;canvas.onpointermove=wallMove;canvas.onpointerup=wallUp;canvas.onpointercancel=canvas.onpointerleave=()=>{if(!dragging)wallGhost.clear()};
canvas.addEventListener?.('pointermove',e=>{const on=(!sim||sim.done)&&onKeepsake(e);canvas.title=on?'Scrapbook':'';canvas.classList?.toggle('onKeepsake',!!on)});
canvas.onclick=e=>{if(building&&wallTool)return;if((!sim||sim.done)&&onKeepsake(e))return showScrapbook();if(building)selectLinkedTile(pick(e));else if(sim&&!sim.done){inspectAt(e);if(inspected)NOTICE.what('guest')}};
window.addEventListener('keydown',e=>{if(!building||['INPUT','SELECT'].includes(e.target?.tagName))return;if(e.key==='Escape'||e.key.toLowerCase()==='r'){e.preventDefault();e.stopImmediatePropagation();if(e.key==='Escape'){if(wallTool)chooseWall(wallTool);else endLinkedBuild()}else rotateLinked()}},true);
window.addEventListener('pagehide',keepNow);
// An evening in progress is written down every minute, in case the power goes.
if(typeof setInterval==='function')setInterval(()=>{if(sim&&!sim.done&&!titleUp)keepNow()},60000)?.unref?.();
requestAnimationFrame(linkedFrame);
