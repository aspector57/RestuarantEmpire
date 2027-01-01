// Building the room itself: walls that go up and come down, ready-made restaurants, and undo.
// A wall stands on the line between two tiles and is saved in the floor plan as walls["x,z,back"] or walls["x,z,left"] (docs/interface.md).
const WALLS={solid:['Full wall','Closes a room off'],glass:['Glass wall','Walled off, but seen'],half:['Half wall','Waist high, stone top'],arch:['Archway','People walk through'],door:['Swing door','People walk through']};
/* What every restaurant starts with: glass across the kitchen, and a door in the middle of it. */
const kitchenLine=(k,kind='glass')=>Object.fromEntries([0,1,2,3,4,5,6,7,8].filter(x=>x===4||kind!=='none').map(x=>[x+','+k+',back',x===4?{glass:'door',solid:'door',half:null,none:null,arch:'arch'}[kind]:kind==='arch'?(x%2?'solid':'arch'):kind]).filter(e=>e[1]));

/* ---- drawing them ---- */
const wallGroup=group(scene),wallGhost=group(scene);let swinging=[];
const spotOf=k=>{const [x,z,side]=k.split(',');return side==='back'?[+x-4,0,+z-3.5,0]:[+x-4.5,0,+z-3,Math.PI/2]};
const endsOf=k=>{const [x,z,side]=k.split(',').map((v,i)=>i<2?+v:v);return side==='back'?[[x,z],[x+1,z]]:[[x,z],[x,z+1]]};
function drawWalls(){
 wallGroup.clear();swinging=[];
 const byKind={},corners=new Map();
 for(const [k,kind] of Object.entries(plan.walls||{})){
  const spot=spotOf(k);(byKind[kind]??=[]).push(spot);
  if(kind==='door'){const [x,,z,turn]=spot;swinging.push({x,z,turn,leaves:[]})}
  for(const c of endsOf(k)){const at=c.join();if(!corners.has(at))corners.set(at,[]);corners.get(at).push([k.endsWith('back'),kind])}
 }
 // A post where a run ends, turns, or changes from high to low. Not against the outside walls.
 for(const [at,list] of corners){
  const [x,z]=at.split(',').map(Number),high=list.some(l=>l[1]!=='half');
  if(list.length===2&&list[0][0]===list[1][0]&&(list[0][1]==='half')===(list[1][1]==='half')||list.length<3&&(x===0||x===9||z===0||z===roomDepth))continue;
  (byKind[high?'post':'stub']??=[]).push([x-4.5,0,z-3.5,0]);
 }
 for(const [kind,spots] of Object.entries(byKind)){const g=group(wallGroup);g.low=['half','stub'].includes(kind);wallPieces(g,kind,spots)}
 const doors=group(wallGroup);for(const d of swinging)d.leaves=doorLeaves(doors,d.x,d.z,d.turn);
}
/* From above, high walls are cut down so the room can be seen. Doors swing for whoever is going through. */
const kitchenPartition=updatePartition;
updatePartition=()=>{
 kitchenPartition();
 for(const g of wallGroup.children)g.scale.y=inside?1:g.low?.86:building?.3:.37;
 const about=sim&&!sim.done?[...sim.staff,...sim.parties].filter(a=>a.path?.length&&a.xy&&!['left','gone'].includes(a.state)):[];
 for(const d of swinging){
  const near=Math.min(9,...about.map(a=>Math.hypot(a.xy[0]-d.x,a.xy[1]-d.z))),swing=1-T.MathUtils.smoothstep(near,.22,.55);
  for(const {leaf,side} of d.leaves)leaf.rotation.y=-side*swing*1.45;
 }
};

/* The eye never stands inside a wall or right up against one. */
const aimed=aimEye;
aimEye=()=>{
 aimed();
 const at=[eye.position.x+4.5,eye.position.z+3.5],i=at.map(Math.floor),has=(x,z,side)=>plan?.walls?.[x+','+z+','+side],room=.42;let moved=false;
 for(const [axis,side] of [[0,'left'],[1,'back']]){
  const low=has(i[0],i[1],side),high=axis?has(i[0],i[1]+1,side):has(i[0]+1,i[1],side),v=at[axis]-i[axis];
  if(low&&v<room){at[axis]=i[axis]+room;moved=true}else if(high&&1-v<room){at[axis]=i[axis]+1-room;moved=true}
 }
 if(moved){const [,,,a,b,c]=viewpoints[shot];eye.position.set(at[0]-4.5,eye.position.y,at[1]-3.5);eye.lookAt(a,b,c);eye.updateMatrixWorld()}
};

/* ---- putting them up and taking them down ---- */
let wallTool=null,wallShape='line',dragging=null,undoList=[];
/* Where on the floor the pointer is, in tiles from the back left corner. */
function floorAt(e){
 const r=canvas.getBoundingClientRect();
 ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},cam);
 const {origin:o,direction:d}=ray.ray,t=-o.y/d.y;return [o.x+d.x*t+4.5,o.z+d.z*t+3.5];
}
const insideEdge=k=>{const [x,z,side]=k.split(',');return +x>=0&&+z>=0&&+x<9&&+z<roomDepth&&(side==='back'?+z>0:side==='left'&&+x>0)};
/* The lines a drag covers: straight along the longer way, or all round a room. A click is the nearest single line. */
function edgesFrom(a,b,shape='line'){
 const [x0,z0]=a.map(Math.round),[x1,z1]=b.map(Math.round),out=[];
 const across=(z,from,to)=>{for(let x=Math.min(from,to);x<Math.max(from,to);x++)out.push(x+','+z+',back')};
 const along=(x,from,to)=>{for(let z=Math.min(from,to);z<Math.max(from,to);z++)out.push(x+','+z+',left')};
 if(Math.hypot(b[0]-a[0],b[1]-a[1])<.45||x0===x1&&z0===z1){
  const [x,z]=b,i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,side=Math.min(u,1-u)<Math.min(v,1-v);
  out.push(side?Math.round(x)+','+j+',left':i+','+Math.round(z)+',back');
 }else if(shape==='room'&&x0!==x1&&z0!==z1){across(z0,x0,x1);across(z1,x0,x1);along(x0,z0,z1);along(x1,z0,z1)}
 else if(Math.abs(x1-x0)>=Math.abs(z1-z0))across(z0,x0,x1);else along(x0,z0,z1);
 return out.filter(insideEdge);
}
/* Builds on a copy of the plan. A wall that would shut something in is given a way through. Returns what to tell the player. */
/* Build, and let it be heard: something went up or came down only if the plan took it. */
function buildWalls(edges,kind){
 const before=Object.keys(plan.walls||{}).length,old=plan,said=raiseWalls(edges,kind);
 SOUND.play(plan===old?'refused':Object.keys(plan.walls||{}).length<before?'wall_remove':'wall_build');
 return said;
}
function raiseWalls(edges,kind){
 if(engine.company().live)return 'Close service before building.';
 const p=cloneLayout(plan),walls=p.walls={...p.walls};
 if(!edges.length)return 'The outside walls stay. Extend the building to make the room longer.';
 if(kind==='remove'){
  const gone=edges.filter(k=>walls[k]);if(!gone.length)return 'There is no wall there.';
  gone.forEach(k=>delete walls[k]);return commitLayout(p)||(gone.length===1?'Wall taken down.':gone.length+' sections taken down.');
 }
 const fresh=edges.filter(k=>walls[k]!==kind);if(!fresh.length)return 'That is already built.';
 fresh.forEach(k=>walls[k]=kind);
 let note=fresh.length===1?'Built.':fresh.length+' sections built.';
 if(!layoutWalkable(p)){
  const middle=(fresh.length-1)/2,way=fresh.slice().sort((a,b)=>Math.abs(fresh.indexOf(a)-middle)-Math.abs(fresh.indexOf(b)-middle)).find(k=>{
   if(kind==='half')delete walls[k];else walls[k]='door';
   if(layoutWalkable(p))return true;walls[k]=kind;return false;
  });
  if(!way)return 'That would shut in a table or a machine. Leave a way through, or build a door first.';
  note+=' A way through was left so nobody is shut in.';
 }
 return commitLayout(p)||note;
}
function chooseWall(kind){wallTool=wallTool===kind?null:kind;buildTile=null;partitionTool=null;showBuild(!wallTool?'':kind==='remove'?'Click a wall to take it down, or drag along several.':'Click a line on the floor, or drag to build a run.')}
function shapeWall(s){wallShape=s;wallTool=s==='room'&&['remove','arch','door',null].includes(wallTool)?'solid':wallTool;showBuild(s==='room'?'Drag from corner to corner to wall off a room.':'')}
function kitchenWall(kind){
 const p=cloneLayout(plan),k=kitchenRows;p.walls={...p.walls};
 for(let x=0;x<9;x++)delete p.walls[x+','+k+',back'];
 Object.assign(p.walls,kitchenLine(k,kind));
 showBuild(commitLayout(p)||(kind==='none'?'The kitchen is open to the room.':'Kitchen wall rebuilt.'));
}
function undoBuild(){
 const last=undoList.pop();if(!last)return;
 const r=engine.do('setFloorPlan',{plan:last});
 if(!r.ok){undoList=[];return showBuild(r.why)}
 restaurant=engine.restaurant();applyLayout(last);keepLinked();buildTile=null;showBuild('Undone.');
}
/* The line under the pointer, and the run being dragged. */
function showGhost(edges,kind){
 wallGhost.clear();const tall=kind==='half'?.5:.8;
 for(const k of edges){if(kind==='remove'&&!plan.walls?.[k])continue;const [x,,z,turn]=spotOf(k),g=group(wallGhost,x,z);g.rotation.y=turn;box(g,kind==='remove'?red:brass,0,tall/2,0,1,tall,.13).castShadow=false}
}
function wallDown(e){if(!building||!wallTool)return;dragging=floorAt(e);canvas.setPointerCapture?.(e.pointerId);wallMove(e)}
function wallMove(e){
 if(!building||!wallTool)return void(wallGhost.children.length&&wallGhost.clear());
 const at=floorAt(e);showGhost(edgesFrom(dragging||at,at,dragging?wallShape:'line'),wallTool);
}
function wallUp(e){
 if(!dragging)return;
 const edges=edgesFrom(dragging,floorAt(e),wallShape);dragging=null;wallGhost.clear();showBuild(buildWalls(edges,wallTool));
}
function wallPanel(){
 const have=k=>wallTool===k?'on':'',kitchen=k=>'<button onclick="kitchenWall(&quot;'+k[0]+'&quot;)">'+k[1]+'</button>';
 return '<p>Free. Click a line on the floor, or drag along it. Guests and staff walk around walls, and your night changes with them.</p><div class="plain">'+
 [['line','A wall'],['room','A whole room']].map(([k,n])=>'<button class="'+(wallShape===k?'on':'')+'" onclick="shapeWall(&quot;'+k+'&quot;)">'+n+'</button>').join('')+'</div>'+
 Object.entries(WALLS).map(([k,[n,what]])=>'<button class="check '+have(k)+'" onclick="chooseWall(&quot;'+k+'&quot;)"><span>'+n+'<em>'+what+'</em></span></button>').join('')+
 '<button class="check '+have('remove')+'" onclick="chooseWall(&quot;remove&quot;)"><span>Sledgehammer<em>Take walls down</em></span></button>'+
 '<hr><small>Kitchen wall</small><div class="plain">'+[['glass','Glass'],['solid','Solid'],['half','Counter'],['arch','Arches'],['none','Take it down']].map(kitchen).join('')+'</div>'+
 (Object.values(decorAt(plan)).some(k=>['Wall','Window'].includes(k))?'<hr><p>This room still has free-standing dividers from before.</p><button class="'+(partitionTool==='remove'?'on':'')+'" onclick="wallTool=null;choosePartition(&quot;remove&quot;)">Remove a divider</button>':'');
}

/* ---- tables and chairs ----
   What a table costs is its grade (`kind`). Within a grade the table and its chairs are a free choice, table by table: `top` and `chair`. */
const TABLETOPS={foldtable:'Trestle',formica:'Diner top',spool:'Cable drum',table:'Walnut and runner',cafetable:'Marble round',gingham:'Checked cloth',boothtable:'Booth table',walnutround:'Round walnut',liveedge:'Live edge slab',grandtable:'White linen',marblebrass:'Black marble and brass'};
const CHAIRS={stool:'Molded plastic',foldchair:'Folding slats',woodstool:'Wooden stool',chair:'Ladder back',cafechair:'Bentwood',steelchair:'Pressed steel',windsor:'Windsor',bench:'Banquette',captain:'Captain',wingback:'Wingback',armchair:'Channel armchair',shellchair:'Velvet shell',wishbone:'Wishbone'};
const GRADES={Folding:[['foldtable','formica','spool'],['stool','foldchair','woodstool']],Cafe:[['cafetable','formica','spool'],['cafechair','stool','foldchair','woodstool']],
 Table:[['table','cafetable','gingham'],['chair','cafechair','steelchair','windsor']],Booth:[['boothtable','walnutround','liveedge'],['bench','captain','wingback']],Grand:[['grandtable','marblebrass','liveedge'],['armchair','shellchair','wishbone','wingback']]};
const gradeOf=t=>GRADES[t.kind||'Table']||GRADES.Table;
/* What is drawn for a table: its own choice where its grade allows it, else the first of the grade. */
const setOf=t=>{const [tops,chairs]=gradeOf(t);return {top:tops.includes(t.top)?t.top:tops[0],chair:chairs.includes(t.chair)?t.chair:chairs[0]}};
/* Each design picks, grade by grade, what goes best with it. */
const SETS3={trattoria:{Folding:[2,2],Table:[2,1],Booth:[1,1],Grand:[2,2]},bistro:{Folding:[1,1],Table:[1,1],Booth:[0,0],Grand:[1,0]},diner:{Folding:[1,0],Table:[1,2],Booth:[0,0],Grand:[0,1]},salon:{Folding:[0,1],Table:[0,0],Booth:[1,2],Grand:[0,0]},loft:{Folding:[2,2],Table:[0,2],Booth:[2,1],Grand:[1,2]},coast:{Folding:[2,1],Table:[1,3],Booth:[1,1],Grand:[2,2]},garden:{Folding:[1,1],Table:[1,3],Booth:[1,1],Grand:[1,1]}};
function suit(t,id){const pick=SETS3[id]?.[t.kind||'Table'];if(pick){const [tops,chairs]=gradeOf(t);t.top=tops[pick[0]];t.chair=chairs[pick[1]]}else{delete t.top;delete t.chair}return t}
function setSeat(part,model,all){
 const p=cloneLayout(plan),one=p.tables.find(t=>tileOf(t.at)===buildTile);if(!one)return;
 for(const t of all?p.tables.filter(t=>gradeOf(t)===gradeOf(one)):[one])t[part]=model;
 showBuild(commitLayout(p)||(all?'Changed at every table of this kind.':'Changed. This table only.'));
}
function seatPanel(t){
 const now=setOf(t),[tops,chairs]=gradeOf(t),many=plan.tables.filter(o=>gradeOf(o)===gradeOf(t)).length;
 const choice=(part,list,names)=>'<small>'+(part==='top'?'Table':'Chairs')+'</small><div class="catalog">'+list.map(m=>'<button class="'+(now[part]===m?'on':'')+'" onclick="setSeat(&quot;'+part+'&quot;,&quot;'+m+'&quot;)">'+picture3(m,true)+names[m]+'</button>').join('')+'</div>'+
  (many>1?'<button onclick="setSeat(&quot;'+part+'&quot;,&quot;'+now[part]+'&quot;,true)">Use at all '+many+' of this kind</button>':'');
 return '<hr>'+choice('top',tops,TABLETOPS)+choice('chair',chairs,CHAIRS)+'<p>Free. Better ones come with better tables.</p>';
}

/* ---- ready-made restaurants ---- */
const LOOKS={
 floor:['Floor',['Walnut boards','Marble','Oak herringbone','Checkerboard','Terracotta','Polished concrete']],
 face:['Walls',['Brick','Plaster','White brick','Wallpaper','Glazed tile','White boards']],
 wall:['Paint',['Forest','Merlot','Indigo','Black','Ivory','Sage','Sea blue','Ochre','Blush','Teal']],
 trim:['Woodwork',['Walnut','Pale oak','Black','White']],
 lamp:['Lamps',['Enamel domes','Glass globes','Woven cane','Chandeliers','Bare bulbs']],
 color:['Cushions and linen',['Red','Teal','Tan','Green','Navy','Mustard','Black','Rose']]};
const SWATCH={floor:['#8a5a3a','#e6e1d8','#c79a62','repeating-conic-gradient(#222 0 25%,#eee 0 50%) 0/10px 10px','#b9704c','#8d8a84'],face:['#8a4330','#dccdb4','#e8e3da','#a8a294','#d5d0c6','#efece3'],wall:['#2f5648','#692a33','#2e476b','#26282b','#d6ccb8','#84957c','#7897ab','#a9702f','#bb8478','#1d5258'],trim:['#6b3f26','#c9a67a','#26221f','#e9e4d8'],color:['#7a2420','#1f525a','#a0602e','#33503d','#24344d','#a8741c','#26272a','#94555c']};
/* Low walls between every third row of tables, leaving the aisles open. */
const booths=(k,d,kind='half')=>{const w={};for(let z=k+3;z<d-1;z+=3)for(const x of [0,2,3,5,6,8])w[x+','+z+',back']=kind;return w};
/* The front of the room set apart, with ways through at the three aisles. */
const salon=(k,d,kind,way)=>{const z=Math.max(k+2,d-3),w={};if(z<d-1)for(let x=0;x<9;x++)w[x+','+z+',back']=[1,4,7].includes(x)?way:kind;return w};
/* A room of its own down the right-hand side. */
const wing=(k,d,kind,way)=>{const w={};for(let z=k+1;z<d-1;z++)w['7,'+z+',left']=(z-k)%3===2?way:kind;return w};
const DESIGNS={
 house:['The neighborhood room','Brick, walnut and green paint. Where everybody starts.',{},(k,d)=>[kitchenLine(k)],['Plant','Flowers','Lamp','Plant','Jukebox']],
 trattoria:['Trattoria','Terracotta underfoot, plaster walls, and the kitchen open over a counter.',{floor:4,face:1,wall:1,trim:0,lamp:2,color:0},(k,d)=>[kitchenLine(k,'half')],['Wine','Plant','Wine','Flowers','Plant']],
 bistro:['Paris bistro','Oak herringbone, teal wallpaper and glass globes, with low walls between the tables.',{floor:2,face:3,wall:9,trim:0,lamp:1,color:0},(k,d)=>[kitchenLine(k),booths(k,d)],['Wine','Lamp','Flowers','Lamp','Plant']],
 diner:['Corner diner','Checkerboard, glazed tile and a jukebox. You order across the counter.',{floor:3,face:4,wall:6,trim:3,lamp:0,color:0},(k,d)=>[kitchenLine(k,'half'),booths(k,d)],['Jukebox','Plant','Lamp','Plant','Flowers']],
 salon:['Grand salon','Marble, ivory paneling and chandeliers. The kitchen is out of sight and the front room is through the arches, so staff walk further.',{floor:1,face:1,wall:4,trim:2,lamp:3,color:7},(k,d)=>[kitchenLine(k,'solid'),salon(k,d,'solid','arch')],['Flowers','Lamp','Fountain','Lamp','Flowers']],
 loft:['Warehouse loft','Brick, concrete, black steel and bare bulbs. Glass divides the floor.',{floor:5,face:0,wall:3,trim:2,lamp:4,color:2},(k,d)=>[kitchenLine(k),wing(k,d,'glass','arch')],['Wine','Plant','Lamp','Wine','Plant']],
 coast:['Coast house','White boards, pale oak and cane. No kitchen wall at all.',{floor:2,face:5,wall:6,trim:3,lamp:2,color:4},(k,d)=>[kitchenLine(k,'none')],['Plant','Plant','Flowers','Plant','Lamp']],
 garden:['Garden room','White brick, sage and a lot of green, with arches through to the kitchen. Staff walk a little further.',{floor:4,face:2,wall:5,trim:1,lamp:1,color:3},(k,d)=>[kitchenLine(k,'arch'),salon(k,d,'half','none')],['Plant','Fountain','Plant','Flowers','Plant']]};
/* A new restaurant opens in a room that suits what it sells. */
const DESIGN_FOR={'cheap-and-cheerful':'diner','neighborhood-standard':'house',pizzeria:'trattoria','fine-dining':'salon','coffee-counter':'garden','wine-bar':'bistro','broad-card':'loft'};
/* Changes the building and the finishes of a plan, and moves nothing that was bought: tables and chairs only change style within what was paid for. Anything that would block the way is left out. */
function designed(p,id){
 const [,,look,walls,decor]=DESIGNS[id],k=p.kitchen||2;
 p.design=id;p.look={...look};p.tables.forEach(t=>suit(t,id));p.walls={};p.decor={};p.blocked=[];
 for(const part of walls(k,p.depth)){
  const before=p.walls;p.walls={...before,...part};
  for(const e in p.walls)if(p.walls[e]==='none')delete p.walls[e];
  if(!layoutWalkable(p))p.walls=before;
 }
 const corner=p.depth-2,places=[8,k*9,corner*9,corner*9+8,(k+2)*9+8];
 places.forEach((t,i)=>{
  if(vacantTile(p,[t])==null)return;
  p.decor[t]=decor[i];p.blocked=Object.keys(p.decor).map(t=>coords(+t));
  if(!layoutWalkable(p)){delete p.decor[t];p.blocked=Object.keys(p.decor).map(t=>coords(+t))}
 });
 return p;
}
function useDesign(id){showBuild(commitLayout(designed(cloneLayout(plan),id))||DESIGNS[id][0]+'. Change anything you like, or undo it.')}
function setLook(k,i){const p=cloneLayout(plan);p.look={...p.look,[k]:i};showBuild(commitLayout(p)||'')}
function stylePanel(){
 const now=plan.look||{},patch=(k,i)=>SWATCH[k]?'<i style="display:inline-block;width:14px;height:14px;border-radius:3px;vertical-align:-2px;margin-right:6px;border:1px solid #0003;background:'+SWATCH[k][i]+'"></i>':'';
 return '<p>Free. Tables and machines stay where they are.</p><small>Ready-made restaurants</small>'+
 Object.entries(DESIGNS).map(([k,[n,what,l]])=>'<button class="check '+(plan.design===k?'on':'')+'" onclick="useDesign(&quot;'+k+'&quot;)"><span>'+['floor','face','wall'].map(x=>patch(x,l[x]||0)).join('')+n+'<em>'+what+'</em></span></button>').join('')+
 '<hr><small>Or choose each part</small>'+
 Object.entries(LOOKS).map(([k,[name,list]])=>'<small>'+name+'</small><div class="plain">'+list.map((n,i)=>'<button class="'+((now[k]||0)===i?'on':'')+'" onclick="setLook(&quot;'+k+'&quot;,'+i+')">'+patch(k,i)+n+'</button>').join('')+'</div>').join('');
}
