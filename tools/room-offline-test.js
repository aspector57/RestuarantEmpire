const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/../web/Dinner3D.html','utf8');
assert(!html.includes('script src='));
const elements={},ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(img){this.image=img}};
const canvas={clientWidth:690,clientHeight:520,getContext:t=>t==='2d'?ctx:null};
const document={getElementById:id=>elements[id]??={children:[]},querySelector:()=>canvas};
const env=vm.createContext({document,window:{addEventListener(){}},ResizeObserver:class{observe(){}},requestAnimationFrame(){},devicePixelRatio:1,location:{hash:'#software'}});
for(const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(script[1],env);
env.frame(0);
assert(!elements.panel.innerHTML.includes('Velvet booth'));
env.toggleBuild();assert(elements.panel.innerHTML.includes('Velvet booth'));env.toggleBuild();
vm.runInContext("category='Menu';refresh()",env);
assert(elements.panel.innerHTML.includes('Margherita'));
assert(ctx.image.data.filter((v,i)=>i%4===3&&v).length>45000);
if(process.argv[2])fs.writeFileSync(process.argv[2],ctx.image.data);
elements.start.onclick();env.setSpeed(8);env.frame(100);env.frame(200);
elements.start.onclick();assert(elements.panel.innerHTML.includes('$31.26'));
console.log('Standalone rendering and service passed');
// Exercise the bundled edition, including simulated browser storage.
const saved=new Map();
env.localStorage={setItem:(k,v)=>saved.set(k,v),getItem:k=>saved.get(k)};
env.assert=assert;
vm.runInContext(`
edit();toggleBuild();preset(true);
assert.equal(remaining(map),25000);assert($('start').disabled);
for(const [index,k] of needs.entries()){selectTool(k);place(index+2)}
selectTool('Booth');turnPiece();place(20);assert.equal(facing[20],1);
assert.equal($('start').disabled,false);
selectTool('Wall');place(57);place(59);place(49);
assert(!map[49]);assert.match($('hint').textContent,/Blocked/);
selectTool('Door');place(49);assert(valid(map));
setFinish(true,1);setFinish(false,1);
const before=snap();storePlan(false);preset(true);historyStep(true);assert.equal(snap(),before);
historyStep(false);assert.equal(remaining(map),25000);storePlan(true);assert.equal(snap(),before);
toggleBuild();openDoors();$('start').onclick();assert(sim.done&&sim.served>0);
edit();toggleBuild();preset(true);selectTool('Fountain');
for(let i=0;i<22;i++)if(i!==staffEntry)place(i);
assert.equal(remaining(map),0);assert(!map[21]);assert.match($('hint').textContent,/budget/);
assert(appeal({20:'Booth',21:'Plant'})>appeal({20:'Cafe'}));
preset(false);for(const k in catalog){if(needs.includes(k))continue;selectTool(k);place(32);assert.equal(map[32],k);historyStep(true);clearSelection()}
`,env);
console.log('Budget, stations, rotation, doors, aisle checks, finishes, undo, save, catalog and custom dinner passed');
vm.runInContext(`
const original=snap(),basePrice=prices[0];
switchMode();assert.equal(career.day,1);
price(0,2);toggleBuild();selectTool('Flowers');place(30);const savedPlan=snap();toggleBuild();
const funds=remaining(map);openDoors();
for(let i=0;i<35;i++)sim.tick();
paint();inspect(0);assert($('checks').innerHTML.includes(sim.parties[0].name));
$('start').onclick();assert.equal(career.day,2);
assert(Math.abs(remaining(map)-funds-previous.profit)<.01);
assert(sim.parties.filter(p=>p.review).length===sim.served/2);
assert.equal(sim.lost+sim.served,2*sim.arrivals);
const balance=remaining(map),rep=career.rep;
edit();switchMode();assert(!career);assert.equal(snap(),original);assert.equal(prices[0],basePrice);
sessionSave=null;switchMode();assert.equal(career.day,2);assert.equal(career.rep,rep);
assert.equal(snap(),savedPlan);assert.equal(prices[0],basePrice+2);assert.equal(remaining(map),balance);
for(let day=2;day<=15;day++){
 openDoors();$('start').onclick();assert.equal(career.day,day+1);
 assert.equal(sim.served+sim.lost,sim.arrivals*2);edit();
}
`,env);
console.log('15 career nights, feedback, cash, resume and sandbox isolation passed');
vm.runInContext(`
recruit(2);recruit(3);assert.equal(helperCost(),192);
openDoors();assert.equal(sim.staff.length,4);
for(let i=0;i<100;i++)sim.tick();
paint();renderer.render(scene,cam);$('start').onclick();
assert.equal(previous.profit,sim.sales-432-sim.cost);
`,env);
console.log('Staff and payroll passed');
vm.runInContext(`
edit();openOffice(1);
assert($('panel').innerHTML.includes('Rosa'));
recruit(4);recruit(5);assert.equal(helperCost(),110);
const oldFunds=career.funds;coach(4);coach(5);
assert.equal(career.funds,oldFunds-65);assert.equal(team(career)[2].skill,45);
openOffice(0);toggleBuild();category='Finishes';dressRoom(1);
assert.equal(fabric,1);historyStep(true);assert.equal(fabric,0);
historyStep(false);assert.equal(fabric,1);
openOffice(2);renderWorld(3000);
assert(district.visible);assert.equal(promos.filter(o=>o.visible).length,1);
`,env);
if(process.argv[3])fs.writeFileSync(process.argv[3],ctx.image.data);
vm.runInContext(`
const winsBefore=career.street.map(r=>r.wins);
openDoors();assert(!district.visible);$('start').onclick();
assert.equal(sim.staff[2].name,'Dani');
assert.equal(sim.staff[3].name,'Bea');
assert.equal(sim.lost,sim.declined+sim.diverted.reduce((a,b)=>a+b,0)+2*sim.parties.filter(p=>p.state==='left').length);
career.street.forEach((r,i)=>assert.equal(r.wins,winsBefore[i]+sim.diverted[i]));
const skillAfter=team(career)[2].skill;
assert(skillAfter>45);
edit();switchMode();sessionSave=null;switchMode();
assert.equal(team(career)[2].skill,skillAfter);assert.equal(fabric,1);
assert.equal(helperCost(),110);
const legacy=JSON.parse(savedSlot());
function savedSlot(){return localStorage.getItem(saveKey)}
delete legacy.career.skills;delete legacy.career.street;delete legacy.career.floorId;delete legacy.career.cookId;
const layout=JSON.parse(legacy.layout);delete layout.fabric;legacy.layout=JSON.stringify(layout);
switchMode();sessionSave=null;localStorage.setItem(saveKey,JSON.stringify(legacy));switchMode();
assert.equal(helperCost(),192);assert.equal(fabric,0);openOffice(2);openDoors();$('start').onclick();
assert.equal(career.street.length,3);
`,env);
console.log('Hiring, coaching, skill growth, district, themes and legacy migration passed');
vm.runInContext(`
edit();openOffice(2);runOffer(0);assert.equal(career.offer,0);
runOffer(2);assert.equal(career.offer,2);openDoors();$('start').onclick();assert.equal(career.offer,null);
`,env);
vm.runInContext(`
edit();openOffice(3);
for(let base=0;base<4;base++){
 editRecipe('base',base);renderWorld(5000);
 assert(plate.children.length>15);
}
draft.name="Lina's <b>special</b>";editRecipe('base',0);editRecipe('price',12);
publishRecipe(true);renderWorld(5001);assert(career.featured&&!career.recipe.name.includes('<'));
`,env);
if(process.argv[4])fs.writeFileSync(process.argv[4],ctx.image.data);
vm.runInContext(`
const priorPlates=career.progress.plates;
openDoors();$('start').onclick();
assert(sim.feature&&$('panel').innerHTML.includes('House special'));
assert.equal(career.progress.plates,priorPlates+sim.parties.filter(p=>p.dish.special&&p.review?.score>=4).length*2);
edit();openOffice(4);assert($('panel').innerHTML.includes('The Chef'));
switchMode();sessionSave=null;switchMode();assert(career.featured);
openOffice(3);publishRecipe(false);openDoors();assert(!sim.feature);$('start').onclick();
`,env);
console.log('Dish previews, publishing, reporting, goals and retirement passed');
vm.runInContext(`
edit();openDoors();while(sim.minute<65)sim.tick();paint();setInside(true);
for(let n=0;n<viewpoints.length;n++){renderWorld(5000);assert(!canBuild());turn(1)}
setInside(false);$('start').onclick();edit();assert(!canBuild());
`,env);
console.log('All dining cameras and post-service layout lock passed');
vm.runInContext(`{
 lightDinner(0);
 const daylight=sun.intensity;
 lightDinner(80);
 assert(scene.userData.night>0 && scene.userData.night<1);
 lightDinner(180);
 assert.equal(scene.userData.night,1);
 assert(sun.intensity<daylight);
 lightDinner(0);
 assert.equal(sun.intensity,daylight);
 const guest=person(red,false,1);
 assert(!guest.fork.visible);
 gestures(guest,{state:'eat'},-guest.offset,true,false,false);
 const low=guest.fork.position.y;
 assert(handShapes[0].attributes.position.count>1000);
 assert.notEqual(guest.arms[0].hand.geometry,guest.arms[1].hand.geometry);
 assert(guest.arms[0].hand.morphTargetInfluences[0]>.9);
 assert(guest.arms[1].hand.morphTargetInfluences[0]<.5);
 assert(handShapes.every(m=>m.attributes.normal.array.every(Number.isFinite)));
 gestures(guest,{state:'eat'},Math.PI/1.88-guest.offset,true,false,false);
 assert(guest.fork.visible && guest.fork.position.y>low+.1);
 gestures(guest,{state:'read'},1,true,true,false);
 assert(!guest.fork.visible);
 people.remove(guest);
}`,env);
console.log('Evening light, daylight reset and fork gestures passed');
vm.runInContext(`{
 for(const id of [0,1,3]){
   const actor=person(green,false,id);
   const meshes=actor.children.filter(m=>m.isSkinnedMesh);
   assert.equal(actor.rig.bones.length,10);
   assert(meshes.length>=4);
   const sleeve=meshes.find(m=>m.geometry===patterns[0].long||m.geometry===patterns[0].bare);
   const sample=()=>sleeve.applyBoneTransform(0,new T.Vector3().fromBufferAttribute(sleeve.geometry.attributes.position,0));
   const rest=sample();
   actor.arms[0].elbow.rotation.x=-1.4;
   actor.legs[1].rotation.x=.4;
   actor.position.set(2,0,1);
   actor.rotation.y=.7;
   actor.updateMatrixWorld(true);
   assert(sample().distanceTo(rest)>.1);
   for(const mesh of meshes){
     assert(mesh.material.map||mesh.geometry===patterns[0].bare||mesh.geometry===patterns[1].bare);
     const {skinWeight:w,position}=mesh.geometry.attributes;
     for(let i=0;i<w.count;i++){
       assert(Math.abs(w.getX(i)+w.getY(i)-1)<1e-6);
       const v=mesh.applyBoneTransform(i,new T.Vector3().fromBufferAttribute(position,i));
       assert(Number.isFinite(v.length())&&v.length()<.7);
     }
   }
   actor.rig.computeBoneTexture();
   people.remove(actor);
   assert(!actor.rig.boneTexture);
 }
}`,env);
console.log('Weighted sleeves, trousers, moving skeletons and cleanup passed');
vm.runInContext(`{
 const roster=new Set();
 for(let id=1;id<=24;id++){
   const g=person(green,false,id);
   const geo=g.face.geometry;
   assert.equal(geo.attributes.position.count,geo.attributes.color.count);
   assert(geo.morphAttributes.position[0].array.some(x=>x!==0));
   assert(geo.attributes.position.array.every(Number.isFinite));
   assert(geo.index.array.every(i=>i<geo.attributes.position.count));
   roster.add([geo.id,g.face.material.color.getHex(),g.scale.x,g.head.children.find(o=>cuts.includes(o.geometry)).geometry.id].join('/'));
   gestures(g,{id,state:'cook'},2,true,false,false);
   assert(g.face.morphTargetInfluences[0]>.12);
   gestures(g,{id,state:'read'},3,true,true,false);
   assert.equal(g.face.morphTargetInfluences[0],.12);
   people.remove(g);
 }
 assert.equal(roster.size,24);
}`,env);
console.log('24 character combinations and MakeHuman expression data passed');
vm.runInContext(`{
 const shader={fragmentShader:T.ShaderLib.standard.fragmentShader};
 complexion(0xe99f69).onBeforeCompile(shader);
 assert(shader.fragmentShader.includes('vec3 pigment'));
 assert(shader.fragmentShader.includes('#include <opaque_fragment>'));
 for(const geometry of Object.values(hairstyles).flat().concat(whiskers)){
   const points=geometry.attributes.position;
   assert(points.array.every(Number.isFinite));
   assert(geometry.index.array.every(i=>i<points.count));
 }
 const actor=person(green,false,5);
 gestures(actor,{state:'cook',id:0},2,true,false,false);
 assert(actor.teeth.visible);
 actor.seatSide=-1;
 gestures(actor,{state:'cook',id:0},2,true,false,false);
 assert(!actor.teeth.visible);
 actor.seatSide=1;
 gestures(actor,{state:'read',id:0},2,true,true,false);
 assert(!actor.teeth.visible);
 people.remove(actor);
}`,env);
console.log('Painted material hook, swept hair and speech poses passed');
vm.runInContext(`{
 edit(); inviteFamily(true); openDoors();
 while(sim.parties.length<3&&!sim.done){sim.tick();paint()}
 assert.deepEqual(sim.parties.slice(0,3).flatMap(p=>p.guests.map(g=>g.userData.regular)),[0,1,2,3,4,5]);
 const i=sim.parties.findIndex(p=>p.table!=null&&p.familyLabel&&!['gone','exit'].includes(p.state));
 assert(i>=0);inspect(i);visitFamily();assert(inside);setInside(false);
 $('start').onclick();edit();inviteFamily(false);openDoors();
 while(!sim.parties.length&&!sim.done)sim.tick();
 paint();assert(sim.parties[0].guests.every(g=>g.userData.regular===-1));
}`,env);
console.log('Family pairings, table camera and regular service passed');

vm.runInContext(`{
 $('start').onclick();edit();toggleBuild();preset(false);
 assert.match(proposed(13,38),/doorway/);
 assert.match(proposed(22,38),/doorway/);
 assert.match(proposed(9,38),/dining room/);
 assert.match(proposed(30,2),/behind/);
 const enclosed=snap();
 const old=JSON.parse(enclosed);delete old.enclosed;
 old.map[30]=old.map[2];delete old.map[2];restore(JSON.stringify(old));
 assert(legacyOpen.has(map));assert(valid(map));
 restore(enclosed);assert(!legacyOpen.has(map));
 dressRoom(3);setLights(2);const japanese=snap();dressRoom(0);restore(japanese);
 assert.equal(fabric,3);assert.equal(lighting,2);
 toggleBuild();openDoors();let opened=false;
 while(!sim.done){
   sim.tick();updatePartition();
   if(serviceDoors[0].leaf.rotation.y)opened=true;
   assert(sim.parties.every(p=>p.pos>=kitchenEnd&&p.path.every(i=>i>=kitchenEnd)));
 }
 assert(opened);updatePartition();assert.equal(serviceDoors[0].leaf.rotation.y,0);
 assert(sim.served>0);
}`,env);
console.log('Enclosed kitchen, legacy layouts, finishes, door movement and guest paths passed');

vm.runInContext(`{
 const cook=person(cream,true);
 const height=standingLift+cook.head.position.y+.252*cook.head.scale.y;
 const counter=group(scene),cold=group(scene);
 piece(counter,'Prep');piece(cold,'Cold');
 const top=new T.Box3().setFromObject(counter).max.y;
 const fridge=new T.Box3().setFromObject(cold).max.y;
 assert(height>1.21&&top<height*.64&&fridge>height);
 assert(Math.abs(standingLift+cook.legs[0].position.y-thighLength-shinLength)<.001);
 assert(cook.tray.position.y+standingLift>top);
 assert(cold.children.length>20);
 scene.remove(counter,cold);people.remove(cook);
}`,env);
console.log('Standing proportions, prep clearance and tall refrigerator passed');
