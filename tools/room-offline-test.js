const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/../web/Dinner3D.html','utf8');
assert(!html.includes('script src='));
const elements={},ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(img){this.image=img}};
const canvas={clientWidth:690,clientHeight:520,getContext:t=>t==='2d'?ctx:null};
const document={getElementById:id=>elements[id]??={children:[]},querySelector:()=>canvas};
const env=vm.createContext({document,window:{addEventListener(){}},ResizeObserver:class{observe(){}},requestAnimationFrame(){},devicePixelRatio:1,location:{hash:'#software'}});
for(const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(script[1],env);
env.frame(0);
assert(elements.panel.innerHTML.includes('Velvet booth'));
vm.runInContext("category='Menu';refresh()",env);
assert(elements.panel.innerHTML.includes('Margherita'));
assert(ctx.image.data.filter((v,i)=>i%4===3&&v).length>45000);
if(process.argv[2])fs.writeFileSync(process.argv[2],ctx.image.data);
elements.start.onclick();env.setSpeed(8);env.frame(100);env.frame(200);
elements.start.onclick();assert(elements.panel.innerHTML.includes('$51.46'));
console.log('Standalone rendering and service passed');
// Exercise the bundled edition, including simulated browser storage.
const saved=new Map();
env.localStorage={setItem:(k,v)=>saved.set(k,v),getItem:k=>saved.get(k)};
env.assert=assert;
vm.runInContext(`
edit();preset(true);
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
openDoors();$('start').onclick();assert(sim.done&&sim.served>0);
edit();preset(true);selectTool('Fountain');
for(let i=0;i<21;i++)place(i);
assert.equal(remaining(map),0);assert(!map[20]);assert.match($('hint').textContent,/budget/);
assert(appeal({20:'Booth',21:'Plant'})>appeal({20:'Cafe'}));
preset(false);for(const k in catalog){if(needs.includes(k))continue;selectTool(k);place(32);assert.equal(map[32],k);historyStep(true);clearSelection()}
`,env);
console.log('Budget, stations, rotation, doors, aisle checks, finishes, undo, save, catalog and custom dinner passed');
