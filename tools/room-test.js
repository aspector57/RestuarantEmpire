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
for(const helper of [false,true])for(const runner of [false,true]){
 const totals={helper,paid:0,minutes:0,net:0};
 for(let day=1;day<=15;day++){
   const s=dinner(initial,menu.map(d=>d.price),{day,rep:50,helper,runner});
   for(let i=0;i<3000&&!s.done;i++)s.tick();
   assert(s.done);assert.equal(s.served+s.lost,34);
   assert.equal(s.staff.length,2+Number(helper)+Number(runner));
   totals.paid+=s.served;totals.minutes+=s.wait*2;
   totals.net+=s.sales-s.cost-240-(helper?120:0)-(runner?72:0);
 }
 console.log(helper?'Two cooks':'One cook',runner?'with runner':'solo server',totals.paid,'paid',Math.round(totals.minutes/totals.paid),'minutes average wait',Math.round(totals.net),'net');
}

let retained=0,discounts=0;
for(let day=1;day<=30;day++){
 const c={day,rep:50},focus=block(c).find(r=>r.special).focus;
 const results=[null,focus].map(offer=>{
   const s=dinner(initial,menu.map(d=>d.price),{...c,offer});
   for(let i=0;i<3000&&!s.done;i++)s.tick();
   assert(s.done);
   assert.equal(s.sales+s.discounts,s.parties.filter(p=>p.state==='gone').reduce((v,p)=>v+p.dish.price*2,0));
   discounts+=s.discounts;
   return s.diverted.reduce((a,b)=>a+b,0);
 });
 assert(results[0]>=results[1]);retained+=results[0]-results[1];
}
assert(retained>0&&discounts>0);
console.log('30 matched promotions:',retained,'fewer guests chose rivals, discounts $'+discounts);
`)(assert);
