// Smoke test the real geometry, picking and UI flow without a GPU.
const fs=require('fs'),assert=require('assert'),root=__dirname+'/../web/room/';
const THREE=require(root+'three.min.js');
THREE.WebGLRenderer=class {setSize(){} setPixelRatio(){} render(){}};
const elements={},document={getElementById:id=>elements[id]??={children:[]},
 querySelector:()=>({clientWidth:900,clientHeight:700,getBoundingClientRect:()=>({width:900,height:700,left:0,top:0})})};
const src=['menu','service','hands','heads','bodyfit','view','special','career','builder','game'].map(n=>fs.readFileSync(root+n+'.js','utf8')).join('\n');
new Function('THREE','document','assert','devicePixelRatio','ResizeObserver','requestAnimationFrame',src+`
scene.updateMatrixWorld();cam.updateMatrixWorld();
function pointer(i,y){
 const [x,z]=point(i),v=new T.Vector3(x,y,z).project(cam);
 return {clientX:(v.x+1)*450,clientY:(1-v.y)*350};
}
function tap(i,y){canvas.onclick(pointer(i,y))}
function assertLocked(){
 const before=snap();
 canvas.onpointerdown(pointer(38,.5));canvas.onpointermove(pointer(37,0));canvas.onpointerup(pointer(37,0));
 tap(38,.5);tap(37,0);assert.equal(snap(),before);assert.equal(selected,null);assert(!ghost.visible&&!grid.visible);
}
assertLocked();toggleBuild();assert(building&&grid.visible);
zoom(1.5);panView(1,1);homeView();
canvas.onpointerdown(pointer(38,.5));canvas.onpointermove(pointer(37,0));
assert(ghost.visible);canvas.onpointerup(pointer(37,0));assert.equal(map[37],'Table');
historyStep(true);suppress=false;
tap(38,.5);assert.equal(selected,38);tap(37,0);assert.equal(map[37],'Table');
toggleBuild();assertLocked();openDoors();for(let i=0;i<150;i++)frame(i*100);
assert(people.children.length>2);$('start').onclick();assert(sim.done);
$('start').onclick();assert(!sim);assertLocked();turn(1);zoom(1.12);openDoors();$('start').onclick();
assert($('panel').innerHTML.includes('Previous night'));
console.log('Room smoke test passed')
`)(THREE,document,assert,1,class {observe(){}},()=>{});
