"""Run the actual offline linked edition in JavaScriptCore (macOS) or Node.
The scene uses the real software renderer, with a minimal browser DOM stub.
Optional --previews writes raw RGBA frames, not fabricated screenshots.
"""
from pathlib import Path
import argparse, re, shutil, subprocess, tempfile
ROOT=Path(__file__).resolve().parents[1]
args=argparse.ArgumentParser()
args.add_argument('--previews', action='store_true')
opts=args.parse_args()
subprocess.run(['python3',str(ROOT/'tools/build-room.py')],check=True)
subprocess.run(['python3',str(ROOT/'tools/build-linked.py')],check=True)
html=(ROOT/'web/Restaurant3D.html').read_text()
assert 'script src=' not in html
stub="""
const elements={},ctx={createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),putImageData(img){this.image=img}};
const testCanvas={clientWidth:690,clientHeight:520,getContext:t=>t==='2d'?ctx:null};
const document={getElementById:id=>elements[id]??={children:[]},querySelector:()=>testCanvas};
const window={addEventListener(){}},ResizeObserver=class{observe(){}},requestAnimationFrame=()=>{},devicePixelRatio=1,location={hash:'#software'};
const storage=new Map(),localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
"""
test="""
function check(x,m){if(!x)throw Error(m)}
function capture(tag){
 renderWorld(1000);check(ctx.image.data.some((v,i)=>i%4===3&&v),'render is blank');
 if(PREVIEWS) print('FRAME',tag,ctx.image.width,ctx.image.height,Uint8Array.from(ctx.image.data).toBase64())
}
check(engine.version==='1.0.0','public engine version');
check(plan.tables.reduce((n,t)=>n+t.seats,0)===restaurant.seats,'owned seats');
check(plan.stations.length===restaurant.machines.length,'owned machines');
check(!restaurant.floorProblems.length,'floor validation');
capture('before');
const startingFunds=engineCash();
for(const t of restaurant.small){
 buyLinked(t.id);
 check(engine.restaurant().small.find(x=>x.id===t.id).have,'ownership '+t.id);
 check(touchGroup.children.some(g=>g.name===t.id&&g.children.length), 'physical prop '+t.id);
}
check(engineCash()===startingFunds-1410,'actual $1,410 purchase total');
buyLinked('board');check(engineCash()===startingFunds-1410,'duplicate purchase blocked');
capture('after');print('Six improvements, costs, duplicate refusal and actual rendered scene PASS');
let dishes=0,decisions=0,restored=false;
for(let d=1;d<=7;d++){
 linkedOpen();let n=0;
 while(!sim.done&&n++<10000){
  linkedTick();
  if(pending){decisions++;chooseLinked(pending.safe??pending.choices[0].index,pending.uid)}
  if(!sim.done&&n%20===0){
   paint(true);
   const party=sim.parties.find(p=>p.state==='eat'&&p.food);
   if(party){
    dishes++;
    if(dishes===1){capture('service');inspected=party;visitLinked();capture('character-closeup');setInside(false)}
    if(!restored){
     const snapshot=engine.room(), save=engine.save(), before=engineCash();
     const result=engine.load(save);check(result.ok,'save load');
     restoreLinked(result.room);check(engineCash()===before,'cash on reload');
     check(engine.room().minute===snapshot.minute,'minute on reload');
     check(engine.room().parties.length===snapshot.parties.length,'parties on reload');
     restored=true;
    }
   }
  }
 }
 check(sim.done,'dinner finish '+d);
 check(engineDay()===d+1,'day advances exactly once');
 check(sim.served>0,'covers '+d);check($('panel').innerHTML.includes('<span>Guests served</span><b>'+sim.served+'</b>'),'header and report agree');
 check($('panel').innerHTML.includes(cash(engineCash()))&&$('bank').textContent===bankNow(),'authoritative cash display');
 print('Dinner',d,'PASS: covers',sim.served,'cash',engineCash());
}
check(restored&&decisions&&dishes,'recovery, questions, food all exercised');
print('PASS: seven dinners, critical choices, meals, save restoration, six purchases and software rendering');
// Build on a fresh company so the preceding seven-dinner regression stays unchanged.
engine.start({seed:57,street:'suburban-high-street',concept:'neighborhood-standard'});
layoutFromRestaurant();showBuild();
const baseCash=engineCash(),firstTable=plan.tables[0],from=tileOf(firstTable.at);
const free=[21,23,28,30,32,34].find(t=>!map[t]&&moveLinked(from,t)===null);
check(free!=null,'table can be moved');check(engineCash()===baseCash,'moving is free');
check(engine.restaurant().floorPlan.tables.find(t=>t.id===firstTable.id).at[0]===coords(free)[0],'SIM retains moved stable table');
check(moveLinked(free,13)!==null,'doorway protected');
const wallTile=[27,35,45,54,62].find(t=>!map[t]&&configurePartition(t,'Wall')===null);
check(wallTile!=null&&engine.restaurant().floorPlan.blocked.some(at=>tileOf(at)===wallTile),'divider blocks actual SIM tile');
check(configurePartition(wallTile,'remove')===null&&!map[wallTile],'divider removed');
let persisted=engine.save();engine.load(persisted);layoutFromRestaurant();check(tableTiles.get(firstTable.id)===free,'table movement persists after load');
const server=engine.applicants().find(p=>p.role==='server');check(server,'available server');check(engine.do('hire',{id:server.id}).ok,'hire');restaurant=engine.restaurant();
check(engine.restaurant().servers.length===2,'server hired through SIM');
let purchaseCash=engineCash();check(buyLinkedSeats('standard'),'ten-seat purchase');
check(engine.restaurant().seats===26&&plan.tables.length===13,'ten seats, five physical tables');
check(engineCash()===purchaseCash-1200,'authoritative table purchase cost');
purchaseCash=engineCash();const equipmentCount=plan.stations.length;
check(buyLinkedMachine('oven-secondhand'),'purchase machine');
check(plan.stations.length===equipmentCount+1&&engineCash()===purchaseCash-1600,'machine owned and placed');
const newMachine=engine.restaurant().machines.filter(m=>m.model==='oven-secondhand').at(-1);
check(machineTiles.has(newMachine.id),'new machine stable id on floor');
capture('expanded');
const afterPurchases=engine.save();engine.load(afterPurchases);layoutFromRestaurant();
check(plan.tables.length===13&&machineTiles.has(newMachine.id),'expanded room persisted');
const beforeInvalid=engineCash();const countBefore=engine.restaurant().machines.length;
check(buildTransaction('buyMachine',{model:'oven-secondhand'},()=>{throw Error('No valid placement in fixture')})!==null,'transaction rollback');
check(engineCash()===beforeInvalid&&engine.restaurant().machines.length===countBefore,'rollback restores money and equipment');
check(!buyLinkedMachine('invalid-model'),'invalid purchase refused');
check(engineCash()===beforeInvalid,'failed purchase no cash loss');
endLinkedBuild();linkedOpen();let ticks=0;
while(!sim.done&&ticks++<10000){linkedTick();if(pending)chooseLinked(pending.safe??pending.choices[0].index,pending.uid);if(!sim.done&&ticks%30===0)paint(true)}
check(sim.done&&sim.served>0,'expanded room service works');
const priorSale=engineCash();showBuild();check(sellLinkedMachine(newMachine.id),'sell installed machine');
check(engineCash()>priorSale&&!machineTiles.has(newMachine.id),'sale proceeds and floor removal');
// Extending grows the drawn room, a crowded kitchen gains a row, and everything keeps its own id.
engine.start({seed:9,street:'suburban-high-street',concept:'neighborhood-standard'});
let rich=engine.save();rich.cash=400000;engine.load(rich);layoutFromRestaurant();
for(let i=0;i<8;i++){const h=engine.applicants().find(p=>p.role==='server');if(h)engine.do('hire',{id:h.id});engine.skip(1)}
layoutFromRestaurant();
for(let i=0;i<4;i++)check(extendLinked(),'extend '+i);
check(roomDepth>7&&tiles.length===9*roomDepth&&drawnAs===roomDepth+'/'+kitchenRows,'the room drawn is the room built');
while(buyLinkedSeats('standard')){}
const seatsPlaced=()=>plan.tables.reduce((n,t)=>n+t.seats,0);
check(restaurant.seats>=42&&seatsPlaced()===restaurant.seats,'every seat owned is on the floor');
const movedTable=plan.tables[0].id;
for(let i=0;i<9;i++)check(buyLinkedMachine('oven-secondhand'),'oven '+i);
check(kitchenRows===3&&plan.tables[0].id===movedTable&&layoutWalkable(plan)&&!engine.restaurant().floorProblems.length,'third kitchen row');
check(tiles.length===9*roomDepth,'floor redrawn');
// Bought elsewhere than in build mode, it still turns up.
engine.do('sellMachine',{id:plan.stations.at(-1).id});layoutFromRestaurant();
check(plan.stations.length===restaurant.machines.length&&!stored.length,'machines sold in the office leave the room');
const grown=engine.save();check(engine.load(grown).ok,'grown save');layoutFromRestaurant();check(kitchenRows===3&&seatsPlaced()===restaurant.seats,'grown room reloads');
setLook('floor',1);setLook('color',2);engine.load(engine.save());layoutFromRestaurant();check(finishId===1&&fabric===2&&marble.visible,'the look is kept');check(engine.applicants().every(p=>p.claimed>0),'a CV says something');
// Walls stand between tiles, and every ready-made restaurant takes whatever is owned without losing a seat or a machine.
{
 const seats=seatsPlaced(),machines=plan.stations.length,cashBefore=engineCash();
 for(const id of Object.keys(DESIGNS)){
  check(commitLayout(designed(cloneLayout(plan),id))===null,'design '+id);
  check(plan.design===id&&seatsPlaced()===seats&&plan.stations.length===machines&&!engine.restaurant().floorProblems.length&&layoutWalkable(plan),'design keeps everything '+id);
  check(plan.tables.every(t=>gradeOf(t)[0].includes(setOf(t).top)&&gradeOf(t)[1].includes(setOf(t).chair)),'table styles stay in their grade '+id);
 }
 check(engineCash()===cashBefore,'designs are free');
 useDesign('coast');check(!Object.keys(plan.walls).length,'the kitchen wall comes down');
 const open=JSON.stringify(plan),run=edgesFrom([0,kitchenRows],[9,kitchenRows]);
 check(run.length===9&&/way through/.test(buildWalls(run,'solid')),'a wall that shuts the kitchen in gets a door');
 check(Object.values(plan.walls).filter(k=>k==='door').length===1&&Object.keys(plan.walls).length===9,'one door, eight sections');
 check(route(map,entrance,tileOf(plan.pass))!==null&&!buildWalls(run,'remove').includes('no wall'),'sledgehammer');
 check(!Object.keys(plan.walls).length,'all of it gone');undoBuild();check(Object.keys(plan.walls).length===9,'undo');undoBuild();check(JSON.stringify(plan)===open,'undo twice');
 check(edgesFrom([2,4],[6,6],'room').length===12&&!edgesFrom([0,0],[9,0]).length,'a room is its four sides, and outside walls are not touched');
 kitchenWall('half');const saved=engine.save(),had=JSON.stringify(plan.walls);engine.load(saved);layoutFromRestaurant();check(JSON.stringify(plan.walls)===had&&plan.design==='coast','walls are saved');
 buildTile=tileOf(plan.tables[0].at);const pick3=gradeOf(plan.tables[0])[1][2];setSeat('chair',pick3);check(setOf(plan.tables[0]).chair===pick3&&setOf(plan.tables[1]).chair!==pick3,'one table, its own chairs');setSeat('chair',pick3,true);check(plan.tables.filter(t=>gradeOf(t)===gradeOf(plan.tables[0])).every(t=>setOf(t).chair===pick3),'or all of them');
 for(const tab of ['layout','walls','look','seats','equipment']){buildTab=tab;showBuild();check($('panel').innerHTML.length>300,'panel '+tab)}
 capture('walls');buildTile=null;buildTab='layout';endLinkedBuild();
}
// Going broke is an ending, not a dead end.
const broke=engine.save();broke.cash=-300000;engine.load(broke);for(let i=0;i<40&&!engine.company().closed;i++)engine.skip(30);
layoutFromRestaurant();showDesk();check(engine.company().closed&&$('panel').innerHTML.includes('newGame()')&&$('start').hidden,'an ending with a way on');
print('PASS: extending, tables, a third kitchen row, office purchases, reload and bankruptcy');
print('PASS: move, blocked doorway, dividers, reload, hire, 10 seats, equipment, rollback, invalid purchase, expanded service, sale');
"""
jsc=Path('/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc')
node=shutil.which('node')
if not jsc.exists() and not node: raise SystemExit('Install Node or run on macOS with JavaScriptCore.')
prefix='const PREVIEWS='+str(opts.previews).lower()+';\n'
if node and not jsc.exists():
    prefix+='module=exports=undefined;const print=(...args)=>console.log(...args);\n'
else:
    prefix+='const console={warn(){},log(){},error(){}};\n'
with tempfile.TemporaryDirectory() as tmp:
    script=Path(tmp)/'test.js'
    script.write_text(prefix+stub+'\n'+'\n'.join(re.findall(r'<script>(.*?)</script>',html,re.S))+'\n'+test)
    subprocess.run([str(jsc) if jsc.exists() else node,str(script)],check=True)
