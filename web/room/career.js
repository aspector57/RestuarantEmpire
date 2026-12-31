// The repeatable sandbox and the ongoing restaurant have separate balances.
let career=null,sandboxState=null,inspected=null,sessionSave=null;
const saveKey='pass.career.v1';
function snapshotNight(){
 return {layout:snap(),prices:[...prices],previous,career:career&&JSON.parse(JSON.stringify(career))};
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
let office='';
function helperCost(){return team(career).reduce((sum,r)=>sum+r.wage,0)}
function recruit(id){
 const r=roster[id];
 if(sim||!career||!r||id<2)return;
 const cook=r.role==='Sous chef',flag=cook?'helper':'runner',key=cook?'cookId':'floorId';
 career[flag]=!team(career).some(x=>x.id===id);
 career[key]=id;
 refresh();tell((career[flag]?r.name+' joins for $'+r.wage+' per night.':r.name+' is off the schedule.')+' '+saveNight());
}
function coach(id){
 if(sim||!career)return;
 const member=team(career).find(r=>r.id===id);
 if(!member||member.skill>=member.cap||remaining(map)<65||career.lesson===career.day)return;
 const gain=Math.min(6,member.cap-member.skill);
 career.funds-=65;career.lesson=career.day;
 career.skills??={};career.skills[id]=(career.skills[id]||0)+gain;
 refresh();tell(member.name+' gained '+gain+' skill. '+saveNight());
}
function modeStrip(){
 if(!career)return '<div class="strip"><b>Sandbox</b><button onclick="switchMode()">'+(readNight()?'Resume career':'Start career')+' →</button></div>';
 const activeDish=career.featured&&createDish(career.recipe);
 return '<div class="strip"><b>Night '+career.day+' · Rep '+career.rep+'</b><button onclick="switchMode()">Sandbox</button></div><div class="tabs">'+['Menu','Team','Street','Special','Goals'].map((label,i)=>'<button class="'+((office||'Menu')===label?'on':'')+'" onclick="openOffice('+i+')">'+label+'</button>').join('')+'</div>'+(activeDish&&office!=='Special'?'<button class="check" onclick="openOffice(3)"><span>★ '+activeDish.name+'</span>$'+activeDish.ask+'</button>':'');
}
function openOffice(i){
 lockRoom();
 if(inside)setInside(false);
 draft=null;office=['','Team','Street','Special','Goals'][i];clearSelection();refresh();
}
function runOffer(focus){
 if(!career||sim)return;
 career.offer=career.offer===focus?null:focus;
 refresh();tell((career.offer===null?'Offer canceled.':'Tonight only · '+tastes[focus].label+' get $2 off per guest.')+' '+saveNight());
}
function officePanel(){
 if(office==='Special')return specialPanel();
 if(office==='Goals')return goalPanel();
 if(office==='Street')return '<p>Couples compare your prices, room and reputation with these neighbors. Counter one rival tonight with $2 off per guest in their segment, capped at half price. Discounts reduce your sales.</p>'+block(career).map(r=>
   '<div class="quote" style="border-color:#'+r.color.toString(16).padStart(6,'0')+'"><b>'+r.name+'</b>'+row(r.owner,'Rep '+r.rep)+'<p>'+tastes[r.focus].label+' · '+r.wins+' guests won so far</p>'+(r.special?'<b>Tonight · '+r.offer+'</b>':'')+'<button class="check '+(career.offer===r.focus?'on':'')+'" onclick="runOffer('+r.focus+')">'+(career.offer===r.focus?'Cancel tonight’s offer':'Offer $2 off')+'</button></div>').join('');
 const active=team(career),busy=career.lesson===career.day;
 return row('Extra payroll','$'+helperCost()+' / night')+'<p>Cooks prepare food faster as skill rises. Floor staff take orders and clear tables faster. At 85 skill, staff walk faster too.</p><small>On shift</small>'+
 active.map(r=>'<div class="quote"><b>'+r.name+' · '+r.role+'</b>'+row('Skill / potential',r.skill+' / '+r.cap)+
 '<meter min="0" max="100" value="'+r.skill+'"></meter><div class="row"><button onclick="coach('+r.id+')" '+(busy||remaining(map)<65||r.skill>=r.cap?'disabled':'')+'>Coach · $65</button>'+
 (r.id>1?'<button onclick="recruit('+r.id+')">Release</button>':'')+'</div></div>').join('')+
 '<p>Coach once per night for up to 6 skill. Staff also learn by completing tasks.</p><small>Applicants</small><p>One extra cook and one runner. Hiring replaces the current extra in that role.</p>'+
 roster.filter(r=>r.id>1&&!active.some(a=>a.id===r.id)).map(r=>'<button class="check" onclick="recruit('+r.id+')"><span>'+r.name+' · '+r.role+'<em>Skill '+Math.min(r.cap,r.base+(career.skills?.[r.id]||0))+' / '+r.cap+'</em></span>Hire $'+r.wage+'</button>').join('');
}
function endStreet(s){
 career.skills??={};
 const progress=s.staff.map(r=>{
   const gain=Math.min(r.cap-r.skill,Math.floor(r.completed/5));
   career.skills[r.id]=(career.skills[r.id]||0)+gain;
   return row(r.name+' · '+r.completed+' tasks',gain?'+'+gain+' skill':'—');
 }).join('');
 career.street=block(career).map((r,i)=>({
   wins:r.wins+s.diverted[i],rep:Math.max(30,Math.min(80,r.rep+(s.diverted[i]>=4?2:s.diverted[i]?1:-1)))
 }));
 return row('Discounts already applied',cash(s.discounts))+'<hr><small>Across the street</small>'+rivals.map((r,i)=>row(r.name,s.diverted[i]+' guests')).join('')+'<hr><small>Team development</small>'+progress;
}
function switchMode(){
 lockRoom();
 draft=null;
 office='';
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
   career=target.career&&JSON.parse(JSON.stringify(target.career));prices=target.prices.slice();previous=target.previous;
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
   const streetReport=endStreet(s);
   career.rep=Math.max(0,Math.min(100,before+Math.round(3*(mean-3.2)-(s.lost-s.diverted.reduce((a,b)=>a+b,0))/6)));
   career.funds=Math.round((career.funds+profit)*100)/100;
   const milestones=trackAmbitions(s,profit);
   career.day++;career.offer=null;
   summary=row('Available cash',cash(remaining(map)))+row('Reputation',before+' → '+career.rep)+'<p>'+saveNight()+'</p>'+milestones+featureReport(s)+streetReport;
 }
 return summary+row('Passed on price',s.declined)+row('Left the queue',s.lost-s.declined-s.diverted.reduce((a,b)=>a+b,0))+'<hr><small>Guest reviews · '+(ratings.length?mean.toFixed(1)+'/5':'No meals')+'</small>'+detail;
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
 if(sim.inspectPanel)return sim.inspectPanel();
 showChecks();
}
function showChecks(){
 const p=inspected;
 const checks=sim.parties.map((a,i)=>['left','exit','gone'].includes(a.state)?'':
   '<button class="check '+(a===p?'on':'')+'" onclick="inspect('+i+')"><span>'+(a.familyLabel||a.name)+'</span>'+stages[a.state]+'</button>').join('');
 const html=(p?'<div class="quote"><button style="float:right" onclick="inspect(-1)">×</button><b>'+(p.familyLabel||p.name)+'</b><p>'+p.profile.label+' · '+stages[p.state]+'</p>'+p.dish.name+' × 2 · '+cash(p.bill)+
    '<p>'+(p.review?p.review.score+'/5 · '+p.review.text:p.state==='left'?'Couldn’t get a table.':p.profile.tip+'<br>Wait '+Math.floor(sim.minute-p.arrival)+' / '+p.profile.goal+' min to eat')+'</p>'+(p.familyLabel&&p.table!=null&&!['gone','left','exit'].includes(p.state)?'<button onclick="visitFamily()">Visit table</button>':'')+'</div>':'<p>Select a guest or table to inspect the order.</p>')+checks;
 const node=$('checks');
 if(node.lastChecks!==html){node.innerHTML=html;node.lastChecks=html}
}
