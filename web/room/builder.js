// Each placed object owns its tile. Layout history deliberately excludes menu prices.
const catalog={
 Table:['Bistro table',450,'Dining'],Booth:['Velvet booth',1050,'Dining'],Cafe:['Café table',320,'Dining'],
 Cold:['Fridge',2400,'Kitchen'],Prep:['Prep counter',1100,'Kitchen'],Range:['Chef’s range',3800,'Kitchen'],Pass:['Pickup counter',950,'Kitchen'],
 Wall:['Panel wall',180,'Structure'],Window:['Glass divider',250,'Structure'],Door:['Archway',350,'Structure'],
 Plant:['Olive tree',220,'Decor'],Flowers:['Flowers',150,'Decor'],Fountain:['Fountain',1250,'Decor'],Wine:['Wine display',650,'Decor'],Jukebox:['Jukebox',900,'Decor'],Lamp:['Floor lamp',290,'Decor']
};
const needs=['Cold','Prep','Range','Pass'],undoStack=[],redoStack=[];
const fabrics=[
 [0xb62925,0xed8a76,0xfff4d5,0xa33d41],
 [0x134c66,0x71b1b1,0xf6efcc,0x23616b],
 [0x8b612b,0xe2b15e,0xfff1ca,0x486037],
 [0x344747,0x879787,0xf9eed2,0x295957]
];
let fabric=0,lighting=0,building=false;
let faceId=0,trimId=0,lampId=0;       // wall surface, woodwork and lamps: only the realistic room draws them
for(const c of [[0x25364f,0x5d7ba0,0xf4f1e6,0x2f4668],[0xa97718,0xe0b04a,0xfff6dc,0xc08a22],[0x25282b,0x565b60,0xf7f3ea,0x34383c],[0x9c5a62,0xd79aa0,0xfbf1ea,0xb06f77]])fabrics.push(c);
function lockRoom(){
 building=false;drag=null;clearSelection();
 canvas.classList?.remove('building');
}
function toggleBuild(){
 if(sim)return;
 if(building)lockRoom();
 else{
   if(inside)setInside(false);
   office='';draft=null;clearSelection();building=true;category='Dining';
   canvas.classList?.add('building');
 }
 refresh();
}
function canBuild(){return building&&!sim&&!inside&&!office}

const collections=[
 ['Italian trattoria',0,0,0,'Value seekers'],
 ['French bistro',2,1,1,'Date nights'],
 ['American steakhouse',1,0,2,'Food lovers'],
 ['Modern Japanese',0,2,1,'Pre-theater guests']
];
function dressRoom(id){
 remember();fabric=id;
 [,wallId,finishId,lighting]=collections[id];refresh();
}
function setLights(id){remember();lighting=id;refresh()}
function roomStyles(){
 return '<h4>Collections</h4>'+collections.map(([label,,,light,guests],i)=>
   '<button class="check '+(fabric===i?'on':'')+'" onclick="dressRoom('+i+')"><span>'+label+'<br>'+guests+'</span>'+
   fabrics[i].map(c=>'<i style="flex:0 0 10px;height:24px;background:#'+c.toString(16).padStart(6,'0')+'"></i>').join('')+'</button>'
 ).join('')+'<p>Guests who like the style can give an extra star for on-time service.</p><h4>Lighting</h4>'+
 ['Warm','Bright','Candlelight'].map((label,i)=>'<button class="'+(lighting===i?'on':'')+'" onclick="setLights('+i+')">'+label+'</button>').join('');
}
// Render the actual catalog pieces once per finish combination.
const previews=new Map();
function thumbnail(k){
 if(!document.createElement)return '';
 const key=[k,fabric,wallId].join('/');
 if(!previews.has(key)){
   const image=document.createElement('canvas'),preview=softwareRenderer(image,T);
   preview.setSize(148,96);
   const studio=new T.Scene(),subject=group(studio);
   piece(subject,k);
   const bounds=new T.Box3().setFromObject(subject),center=bounds.getCenter(new T.Vector3());
   const size=bounds.getSize(new T.Vector3());
   const half=Math.max(.57,(size.y*.86+.36*(size.x+size.z))*.57);
   const camera=new T.OrthographicCamera(-half*148/96,half*148/96,half,-half,.1,20);
   camera.position.copy(center).add(new T.Vector3(2,2.6,4));camera.lookAt(center);
   preview.render(studio,camera);
   previews.set(key,image.toDataURL());
 }
 return '<img alt="" width="100%" style="display:block" src="'+previews.get(key)+'">';
}
let facing={},rotation=0,finishId=0,wallId=0,category='Dining',drag=null,suppress=false;
const money=n=>'$'+n.toLocaleString('en-US');
const remaining=m=>Math.round(((career?.funds??25000)-Object.values(m).reduce((sum,v)=>sum+catalog[v][1],0))*100)/100;
const snap=()=>JSON.stringify({map,facing,finishId,wallId,fabric,lighting,enclosed:!legacyOpen.has(map)});
function restore(str){
 const state=JSON.parse(str);
 // Preserve older custom plans whose equipment would otherwise be stranded.
 if(state.map&&state.enclosed!==true&&!valid(state.map))legacyOpen.add(state.map);
 if(![0,1,2].includes(state.finishId)||![0,1,2].includes(state.wallId)||!Object.values(state.facing).every(n=>[0,1,2,3].includes(n)))throw Error('Invalid finishes');
 if(!state.map||!state.facing||!Object.entries(state.map).every(([i,v])=>Number.isInteger(+i)&&+i>=0&&+i<9*roomDepth&&Object.hasOwn(catalog,v))||remaining(state.map)<0&&remaining(state.map)<remaining(map)||!valid(state.map))throw Error('Invalid layout');
 lighting=[0,1,2].includes(state.lighting)?state.lighting:0;
 fabric=[0,1,2,3].includes(state.fabric)?state.fabric:0;
 ({map,facing,finishId,wallId}=state);clearSelection();refresh();
}
function remember(){undoStack.push(snap());if(undoStack.length>80)undoStack.shift();redoStack.length=0}
function historyStep(back){
 const [from,to]=back?[undoStack,redoStack]:[redoStack,undoStack];
 if(from.length){to.push(snap());restore(from.pop())}
}
function clearSelection(){tool='';selected=null;rotation=0;ghost.visible=false;grid.visible=false}
function preset(empty){
 if(!empty&&remaining(initial)<0)return tell('The furnished layout is over budget.');
 remember();map=empty?{}:{...initial};facing={};finishId=wallId=fabric=lighting=0;clearSelection();category=empty?'Kitchen':'Dining';refresh();
}
function storePlan(load){
 try{
   if(load){
     const data=localStorage.getItem('pass.room.v1');
     if(!data)return tell('No layout saved in this browser yet.');
     remember();restore(data);tell('Saved layout loaded.');
   }else{localStorage.setItem('pass.room.v1',snap());tell('Layout saved in this browser.')}
 }catch{tell('Storage unavailable. Open the file directly in a browser.')}
}
function tell(msg){$('hint').textContent=msg}
function turnPiece(){
 if(selected!=null){remember();facing[selected]=((facing[selected]||0)+1)%4}
 else rotation=(rotation+1)%4;
 refresh();tell('Rotated '+(selected==null?rotation:facing[selected])*90+'°');
}
function setFinish(wall,n){remember();if(wall)wallId=n;else finishId=n;refresh()}
function selectTool(k){
 const next=k===tool?'':k;clearSelection();tool=next;refresh();
}
function missing(m){return [...needs.filter(k=>!Object.values(m).includes(k)),...(!Object.values(m).some(isDining)?['Table']:[])]}
function refresh(){
 drawRoom();styleRoom();grid.visible=canBuild();
 const boost=Math.round(100*appeal(map));
 const missingItems=missing(map),seats=2*Object.values(map).filter(isDining).length;
 const build=building;
 $('title').textContent=build?'Build mode':'Dinner menu';
 $('phase').textContent=money(remaining(map))+' left  ·  '+seats+' seats';
 $('panel').innerHTML=(build?'<div class="tabs">'+['Dining','Kitchen','Structure','Decor','Finishes'].map(n=>'<button class="'+(category===n?'on':'')+'" onclick="category=this.textContent;clearSelection();refresh()">'+n+'</button>').join('')+'</div>':'')+
 (build&&category==='Finishes'?roomStyles()+['Walnut,Marble,Oak','Forest,Merlot,Indigo'].map((list,j)=>'<h4>'+(j?'Wall paint':'Floor')+'</h4>'+list.split(',').map((n,i)=>'<button class="'+((j?wallId:finishId)===i?'on':'')+'" onclick="setFinish('+j+','+i+')">'+n+'</button>').join('')).join(''):
 build?'<div class="catalog">'+Object.entries(catalog).filter(([,v])=>v[2]===category).map(([k,[name,cost]])=>'<button class="'+(tool===k?'on':'')+'" onclick="selectTool(\''+k+'\')">'+thumbnail(k)+name+'<em>'+money(cost)+'</em></button>').join('')+'</div>':
 menu.map((d,i)=>'<div class="row"><span>'+d.name+'</span><button onclick="price('+i+',-1)">−</button><b id="p'+i+'">$'+prices[i]+'</b><button onclick="price('+i+',1)">+</button></div>').join('')+'<p>Higher prices can turn couples away. '+(career?'Reputation affects how many couples visit.':'The same 17 couples visit each night.')+'</p>')+
 (build?'<div class="tabs"><button onclick="turnPiece()">Rotate ↻</button><button class="'+(tool==='Remove'?'on':'')+'" onclick="selectTool(\'Remove\')">Sell</button><button onclick="clearSelection();refresh()">Cancel</button><button onclick="historyStep(true)" '+(!undoStack.length?'disabled':'')+'>Undo</button><button onclick="historyStep(false)" '+(!redoStack.length?'disabled':'')+'>Redo</button><button onclick="storePlan(false)">Save</button></div><div class="row"><button onclick="preset(true)">Empty</button><button onclick="preset(false)">Furnished</button><button onclick="storePlan(true)">Load</button></div>':'')+
 '<p class="note">'+(missingItems.length?'Add '+missingItems.map(k=>catalog[k][0]).join(', '):'Ready for dinner · '+money(180+helperCost()+seats*6)+' nightly overhead')+'</p>'+
 '<p><b>Price tolerance '+(boost>=0?'+':'')+boost+'%</b><br>Booths and nearby decor help. Leave two sides open to avoid crowding. Sell for a full refund.</p>';
 const toggle='<button class="buildSwitch" onclick="toggleBuild()">'+(build?'✓ Done building':'Build')+'</button>';
 $('panel').innerHTML=(build?'':modeStrip())+(office?officePanel():toggle+$('panel').innerHTML);
 $('start').hidden=build;
 $('viewMode').disabled=build;
 if(office)$('title').textContent=({Team:'Staff room',Street:'Market Street',Special:'Test kitchen',Goals:'Ambitions'})[office];
 if(office==='Special')editRecipe();
 showBlock(office==='Street');
 $('start').disabled=!!missingItems.length||remaining(map)<0;
 if(remaining(map)<0)return tell('Sell furniture to cover the shortfall before opening.');
 if(office==='Special')return tell('Design a dish · Add it to the menu to serve it.');
 if(office==='Goals')return tell('Progress is saved after each dinner.');
 if(office)return tell(office==='Street'?'Market Street · Tonight’s neighbors':'Select a candidate or coach someone on shift.');
 if(legacyOpen.has(map))return tell('Saved open plan · Build → Furnished restores the enclosed kitchen.');
 if(!build)return tell('Ready to open · Choose Build to customize the room.');
 if(category==='Kitchen'&&!tool&&selected==null)return tell('Kitchen · Use the back two rows and keep the central door clear.');
 tell(tool==='Remove'?'Tap a piece to sell it.':tool?catalog[tool][0]+' · Tap a free tile to place · '+rotation*90+'°':selected!=null?catalog[map[selected]][0]+' · Tap a tile to move':'Drag furniture or choose a piece from the catalog.');
}
function proposed(i,origin=selected){
 if(i==null||i===entrance||map[i])return 'Choose an empty tile away from the entrance.';
 const k=origin!=null?map[origin]:tool;
 if(!catalog[k])return 'Select a piece first.';
 if(!legacyOpen.has(map)&&zoneError(i,k))return zoneError(i,k);
 if(needs.includes(k)&&origin==null&&Object.values(map).includes(k))return 'One per kitchen. Drag the existing station to move it.';
 const next={...map,[i]:k};
 if(origin!=null)delete next[origin];
 if(legacyOpen.has(map))legacyOpen.add(next);
 if(remaining(next)<0)return 'Over budget. Sell a piece to free up cash.';
 if(!valid(next))return 'Blocked route. Leave an aisle from the door.';
 return next;
}
function place(i,origin=selected){
 if(!canBuild())return;
 const next=proposed(i,origin);
 if(typeof next==='string')return tell(next);
 remember();facing[i]=origin!=null?facing[origin]||0:rotation;
 if(origin!=null)delete facing[origin];
 map=next;selected=null;if(needs.includes(tool))tool='';
 ghost.visible=false;refresh();
}
const ghost=group(scene);ghost.visible=false;
const outline=box(ghost,0x7fd19b,0,.035,0,.96,.034,.96);
function bindBuilder(){
 if(typeof window!=='undefined')window.addEventListener('keydown',e=>{
   if(['INPUT','SELECT'].includes(e.target?.tagName))return;
   const arrows={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
   if(arrows[e.key]){e.preventDefault();panView(...arrows[e.key]);return}
   if(!canBuild()||e.repeat)return;
   if(e.key==='Escape'){toggleBuild();return}
   if(e.key.toLowerCase()==='r'&&!e.metaKey&&!e.ctrlKey)turnPiece();
   if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();historyStep(!e.shiftKey)}
 });
 canvas.onpointerdown=e=>{
   if(!canBuild()||tool)return;
   const i=pick(e);
   if(map[i]){grid.visible=true;drag={i,x:e.clientX,y:e.clientY};canvas.setPointerCapture?.(e.pointerId)}
 };
 canvas.onpointermove=e=>{
   ghost.visible=false;
   if(!canBuild()||tool==='Remove'||(!tool&&selected==null&&!drag))return;
   const i=pick(e);if(i==null)return;
   const [x,z]=point(i);ghost.position.set(x,0,z);ghost.visible=true;
   outline.material.color.setHex(typeof proposed(i,drag?.i??selected)==='string'?0xe66542:0x7fd19b);
 };
 canvas.onpointerup=e=>{
   if(canBuild()&&drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5){
     place(pick(e),drag.i);suppress=true;setTimeout(()=>suppress=false,0)
   }
   drag=null;grid.visible=canBuild();ghost.visible=false;
 };
 canvas.onpointercancel=canvas.onpointerleave=()=>{ghost.visible=false;grid.visible=canBuild();drag=null};
 canvas.onclick=e=>{
   if(sim){if(!sim.done)inspectAt(e);return}if(!canBuild()||suppress)return;
   const i=pick(e);if(i==null)return;
   if(tool==='Remove'){
     if(!map[i])return;
     remember();delete map[i];delete facing[i];refresh();return;
   }
   if(map[i]&&!tool){selected=selected===i?null:i;refresh();return}
   place(i);
 };
}
