// The repeatable sandbox and the ongoing restaurant have separate balances.
let career=null,sandboxState=null,inspected=null,sessionSave=null;
const saveKey='pass.career.v1';
function snapshotNight(){
 return {layout:snap(),prices:[...prices],previous,career:career&&{...career}};
}
function readNight(){
 if(sessionSave)return sessionSave;
 try{return JSON.parse(localStorage.getItem(saveKey))}catch{return null}
}
function saveNight(){
 sessionSave=snapshotNight();
 try{localStorage.setItem(saveKey,JSON.stringify(sessionSave));return 'Saved in this browser'}
 catch{return 'Storage unavailable · saved for this tab only'}
}
function helperCost(){return (career?.helper?120:0)+(career?.runner?72:0)}
function toggleRunner(){
 if(sim||!career)return;
 career.runner=!career.runner;refresh();
 tell(career.runner?'A second server will take orders, deliver meals and clear tables.':'Back to one server.');
}
function toggleHelper(){
 if(sim||!career)return;
 career.helper=!career.helper;refresh();
 tell(career.helper?'A second cook will take orders for $120 per dinner.':'Back to one chef. No extra wage.');
}
function modeStrip(){
 if(!career)return '<div class="strip"><b>Sandbox</b><button onclick="switchMode()">'+(readNight()?'Resume career':'Start career')+' →</button></div>';
 return '<div class="strip"><b>Night '+career.day+' · Rep '+career.rep+'</b><button onclick="switchMode()">Sandbox</button></div><button class="check '+(career.helper?'on':'')+'" onclick="toggleHelper()">'+(career.helper?'Release sous chef':'Hire sous chef')+'<span>$120 / night</span></button><button class="check '+(career.runner?'on':'')+'" onclick="toggleRunner()">'+(career.runner?'Release runner':'Hire runner')+'<span>$72 / night</span></button>';
}
function switchMode(){
 if(sim)return;
 let target;
 if(career){saveNight();target=sandboxState}
 else{
   sandboxState=snapshotNight();
   target=readNight()||{...sandboxState,previous:null,career:{day:1,funds:25000,rep:50}};
 }
 const backup=snapshotNight();
 try{
   if(!target||!Array.isArray(target.prices)||target.prices.length!==menu.length||!target.prices.every(v=>Number.isFinite(v)&&v>=1))throw Error();
   if(target.career&&(!Number.isInteger(target.career.day)||!Number.isFinite(target.career.rep)||!Number.isFinite(target.career.funds)))throw Error();
   career=target.career&&{...target.career};prices=target.prices.slice();previous=target.previous;
   restore(target.layout);
 }catch{
   career=backup.career;prices=backup.prices;previous=backup.previous;restore(backup.layout);tell('Could not read the saved restaurant.');return;
 }
 undoStack.length=redoStack.length=0;refresh();
 if(career)tell('Career · Profit funds future purchases. Each night saves at close.');
}
function settle(s,profit){
 const paid=s.parties.filter(p=>p.review),ratings=paid.map(p=>p.review.score);
 const mean=ratings.length?ratings.reduce((a,b)=>a+b,0)/ratings.length:0;
 const comments=paid.sort((a,b)=>a.review.score-b.review.score);
 const detail=[...new Set([comments[0],comments.at(-1)])].filter(Boolean).map(p=>
   '<p class="quote"><b>'+p.name+' · '+p.review.score+'/5</b><br>'+p.review.text+'</p>').join('');
 let summary='';
 if(career){
   const before=career.rep;
   career.rep=Math.max(0,Math.min(100,before+Math.round(3*(mean-3.2)-s.lost/6)));
   career.funds=Math.round((career.funds+profit)*100)/100;
   career.day++;
   summary=row('Available cash',cash(remaining(map)))+row('Reputation',before+' → '+career.rep)+'<p>'+saveNight()+'</p>';
 }
 return summary+row('Passed on price',s.declined)+row('Left the queue',s.lost-s.declined)+'<hr><small>Guest reviews · '+(ratings.length?mean.toFixed(1)+'/5':'No meals')+'</small>'+detail;
}
const stages={queue:'At door',walk:'Arriving',read:'Reading',order:'Ordering',cook:'Kitchen',ready:'Pickup',eat:'Dining',exit:'Paid',gone:'Paid',left:'Left'};
function inspectAt(e){
 const tile=pick(e);
 people.updateMatrixWorld();
 const hit=ray.intersectObjects(people.children,true).find(h=>h.object.parent.userData.party);
 const party=hit?.object.parent.userData.party||sim.parties.find(p=>p.table===tile&&tile!=null&&!['left','exit','gone'].includes(p.state));
 inspect(sim.parties.indexOf(party));
}
function inspect(i){
 inspected=sim.parties[i]||null;
 showChecks();
}
function showChecks(){
 const p=inspected;
 const checks=sim.parties.map((a,i)=>['left','exit','gone'].includes(a.state)?'':
   '<button class="check '+(a===p?'on':'')+'" onclick="inspect('+i+')"><span>'+a.name+'</span>'+stages[a.state]+'</button>').join('');
 const html=(p?'<div class="quote"><button style="float:right" onclick="inspect(-1)">×</button><b>'+p.name+'</b><p>'+p.profile.label+' · '+stages[p.state]+'</p>'+p.dish.name+' × 2 · '+cash(p.bill)+
    '<p>'+(p.review?p.review.score+'/5 · '+p.review.text:p.state==='left'?'Couldn’t get a table.':p.profile.tip+'<br>Wait '+Math.floor(sim.minute-p.arrival)+' / '+p.profile.goal+' min to eat')+'</p></div>':'<p>Select a guest or table to inspect the order.</p>')+checks;
 const node=$('checks');
 if(node.lastChecks!==html){node.innerHTML=html;node.lastChecks=html}
}
