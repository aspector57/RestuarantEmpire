// node tools/room-test.js
const fs=require('fs'),assert=require('assert');
const src=['menu','service'].map(n=>fs.readFileSync(__dirname+'/../web/room/'+n+'.js','utf8')).join('\n');
new Function('assert',src+`
assert(valid(initial));assert(!valid({...initial,49:'Plant',57:'Plant',59:'Plant'}));
for(const map of [initial,{...initial,2:undefined,54:'Cold'}]){
 const s=dinner(map,menu.map(d=>d.price));
 for(let i=0;i<3000&&!s.done;i++)s.tick();
 assert(s.done);assert.equal(s.served+s.lost,34);assert(s.served);
 assert.equal(s.sales,s.parties.reduce((v,p)=>v+p.bill,0));
 console.log(s.steps,s.served,s.lost,s.sales,s.cost,s.wait);
}
`)(assert);
