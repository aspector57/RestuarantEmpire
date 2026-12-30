// node tools/room-test.js
const fs=require('fs'),assert=require('assert');
const src=['menu','service'].map(n=>fs.readFileSync(__dirname+'/../web/room/'+n+'.js','utf8')).join('\n');
new Function('assert',src+`
assert(valid(initial));assert(!valid({...initial,49:'Plant',57:'Plant',59:'Plant'}));
for(const map of [initial,{...initial,2:undefined,54:'Cold'}]){
 const s=dinner(map,menu.map(d=>d.price));
 const states=new Set();
 for(let i=0;i<3000&&!s.done;i++){
   s.tick();
   const occupied=new Set();
   for(const p of s.parties){
     states.add(p.state);
     if(p.table!=null&&(p.dirty||!['gone','exit'].includes(p.state))){
       assert(!occupied.has(p.table),'Double booking or uncleared table');
       occupied.add(p.table);
     }
   }
 }
 for(const name of ['queue','read','order','cook','ready','eat','exit','gone','left'])assert(states.has(name));
 assert(s.parties.every(p=>!p.dirty));assert(s.done);assert.equal(s.served+s.lost,34);assert(s.served);
 assert.equal(s.sales,s.parties.filter(p=>p.state==='gone').reduce((v,p)=>v+p.bill,0));
 console.log(s.steps,s.served,s.lost,s.sales,s.cost,s.wait);
}
`)(assert);
