const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/../web/DinnerLinked.html','utf8');
assert(!html.includes('script src='));
const elements={},ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(img){this.image=img}};
const canvas={clientWidth:690,clientHeight:520,getContext:t=>t==='2d'?ctx:null};
const document={getElementById:id=>elements[id]??={children:[]},querySelector:()=>canvas};
const env=vm.createContext({document,window:{addEventListener(){}},ResizeObserver:class{observe(){}},requestAnimationFrame(){},devicePixelRatio:1,location:{hash:'#software'}});
for(const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(script[1],env);
env.assert=assert;
vm.runInContext(`
let delivered=0,carried=0;
for(let d=1;d<=14;d++){
 const before=engine.cash();$('start').onclick();assert.equal(openingCash,before);let decisions=0,count=0;
 while(!sim.done&&count++<1500){
  linkedTick();
  if(pending){
   const minute=sim.minute;
   if(d===1){linkedFrame(500);assert.equal(sim.minute,minute)}
   decisions++;chooseLinked(0);
  }
  if(!sim.done&&count%5===0){
    paint(true);
    for(const w of sim.staff)if(w.job){
     assert(w.avatar.tray.visible);assert.strictEqual(w.avatar.tray.dish,w.job.plates[0]);carried++;
    }
    const seated=sim.parties.find(p=>p.state==='eat'&&p.food);
    if(seated&&delivered++===0){inspect(sim.parties.indexOf(seated));visitLinked();assert(inside);setInside(false)}
  }
 }
 assert(sim.done);assert(sim.served>0);assert(sim.sales>0);assert(sim.parties.length);
 if(d===1)assert(decisions>0);
 assert(!district.visible);
 assert(sim.parties.every(p=>linkedTiles.includes(p.table)&&p.count<=2));
 assert($('panel').innerHTML.includes(cash(engine.cash())));
 assert.equal(engine.day(),d+1);
}
assert(carried>0&&delivered>0);
`,env);
console.log('Linked dinners passed');
