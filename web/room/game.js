let familyNight=false; // private-edition-default
const partyLabels=['Holiday pair','Party ribbons','Baseball cap duo'];
function inviteFamily(on){
 if(sim)return;
 familyNight=on;
 $('familyButton').textContent=on?'Family Night · 6 invited':'Family Night';
}
function openAlbum(){
 if(!sim)$('familyAlbum').showModal();
}
function visitFamily(){
 const p=inspected;
 if(!p?.familyLabel||p.table==null||['gone','left','exit'].includes(p.state))return;
 const [x,z]=point(p.table),vertical=(facing[p.table]||0)%2;
 const side=(vertical?x:z)>0?-1:1;
 setInside(true);
 eye.position.set(x+(vertical?side*1.23:.15),1.09,z+(vertical?.15:side*1.23));
 eye.lookAt(x,.72,z);eye.updateMatrixWorld();
}
function seatGuests(p,i){
 // Linked campaign guest identity is stable across visits; reuse the CC0 MakeHuman face/hand rig.
 if(p.avatarSeed!=null)return Array.from({length:p.count},(_,j)=>person([0x496b86,0x7d4a42,0x516842,0x9c704a][(p.avatarSeed+j)%4],false,1+(p.avatarSeed+j)%48));
 const family=sim.familyNight&&i<3;
 if(family)p.familyLabel=partyLabels[i];
 return (p.count===1?[0]:[0,1]).map(j=>person(j?(i%2?brass:0xab6688):[red,green,0x4b74a0][i%3],false,1+i*2+j,0,
   family?regulars[2*i+j]:null));
}
let map={...initial},prices=menu.map(d=>d.price),selected=null,tool='',sim,speed=1,last='',previous=null;
const names={Pass:'Pickup counter',Prep:'Prep counter',Cold:'Fridge',Range:'Range & oven',Table:'Table for two',Plant:'Planter'};
const cash=n=>(n<0?'−$':'$')+Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),row=(label,value)=>'<div class="row"><span>'+label+'</span><b>'+value+'</b></div>';
let skin={};                          // tile → the exact machine standing there, for a renderer that has a model of each
function drawRoom(){
 furniture.clear();
 for(const [k,v] of Object.entries(map)){
 const g=group(furniture,...point(+k));g.userData.i=+k;g.rotation.y=(facing[k]||0)*Math.PI/2;piece(g,v,skin[k]);
 if(+k===selected)g.position.y=.18;
 }
}
function edit(){
 doorLeaf.rotation.y=0;
 sim=null;$('familyButton').hidden=false;inviteFamily(familyNight);people.clear();lockRoom();refresh();
 $('start').textContent='Open for dinner →';$('start').onclick=openDoors;
 stats();
}
function price(i,d){prices[i]=Math.max(1,prices[i]+d);$('p'+i).textContent='$'+prices[i]}
bindBuilder();
function stats(){
 const t=(sim?.minute||0)+1020;
 $('clock').textContent=(Math.floor(t/60)%12||12)+':'+String(Math.floor(t%60)).padStart(2,'0')+(t%1440>=720?' PM':' AM');
 $('sales').textContent='$'+Math.round(sim?.sales||0).toLocaleString('en-US');if(typeof bankNow==='function')$('bank').textContent=bankNow();$('lost').textContent=sim?.lost||0;$('covers').textContent=sim?.served||0;
}
function setSpeed(n){speed=n;for(const b of $('tools').children)b.classList.toggle('on',+b.value===n)}
function openDoors(){
 if(building||sim)return;
 if(missing(map).length||!valid(map)){$('hint').textContent='Place a table first.';return}
 if(remaining(map)<0)return;
 office="";draft=null;showBlock(false);inspected=null;elapsed=0;clearSelection();drawRoom();sim=dinner(map,prices,career,fabric);
 sim.familyNight=familyNight;$('familyButton').hidden=true;
 if(career)saveNight();
 $('phase').textContent=career?'Night '+career.day+' · Rep '+career.rep:'Dinner service';$('title').textContent='On the floor';
 $('panel').innerHTML='<div id="tools">'+[0,1,3,8].map(n=>'<button value="'+n+'" onclick="setSpeed('+n+')">'+(n?n+'×':'Pause')+'</button>').join('')+'</div><div id="live"></div><div id="checks"></div>';
 setSpeed(1);$('start').textContent='Skip to close';$('start').onclick=()=>{while(!sim.done)sim.tick();finish()};
}
function finish(){
 doorLeaf.rotation.y=0;const s=sim;people.clear();stats();
 const rent=180+helperCost()+12*Object.values(map).filter(isDining).length,profit=s.sales-rent-s.cost;
 $('phase').textContent='After hours';$('title').textContent='Dinner report';
 $('panel').innerHTML=row('Sales',cash(s.sales))+row('Ingredients',cash(s.cost))+row('Staff, rent & tables',cash(rent))+'<hr>'+row('Net profit',cash(profit))+row('Staff tiles walked',s.steps)+row('Avg. wait to eat',s.served?(2*s.wait/s.served).toFixed(1)+' min':'—')+row('Guests lost',s.lost)+(previous?'<hr><small>Previous night</small>'+row('Net profit',cash(previous.profit))+row('Staff tiles walked',previous.steps):'');
 previous={profit,steps:s.steps};$('panel').innerHTML+=settle(s,profit);$('hint').textContent='Closed · '+s.served+' guests paid';$('start').textContent=career?'Plan night '+career.day+' →':'Rearrange & replay →';$('start').onclick=edit;
}
// Two-link arm with a down-and-out elbow pole, in the actor's local frame.
function reach(arm,side,hand){
 const down=new T.Vector3(0,-1,0),axis=hand.clone().sub(arm.position);
 const d=Math.max(.045,Math.min(.359,axis.length()));
 axis.normalize();
 const along=(.171**2-.189**2+d*d)/(2*d);
 const pole=new T.Vector3(side*.43,-1,-.23);
 pole.addScaledVector(axis,-pole.dot(axis)).normalize();
 const upper=axis.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,.171**2-along**2)));
 const lower=axis.multiplyScalar(d).sub(upper);
 arm.quaternion.setFromUnitVectors(down,upper.normalize());
 arm.elbow.quaternion.copy(arm.quaternion).invert().multiply(new T.Quaternion().setFromUnitVectors(down,lower.normalize()));
}
function gestures(g,a,time,seated,reading,walking){
 const t=time+g.offset,turn=Math.sin(time*.74+(a.id||0)),speaking=seated&&!reading&&turn*(g.seatSide||1)>.3;
 const bite=a.state==='eat'?Math.max(0,Math.sin(t*.94))**3:0;
 const blink=(t%8.7)<.24;
 const reacting=seated&&a.reactUntil>(sim?.minute??0);
 const annoyed=a.mood==='angry'||a.mood==='upset'||a.mood==='impatient';
 const glance=.0018*Math.sin(Math.floor(t*.55)*2.47);
 for(const {iris,pupil,glint,x} of g.gaze){
   iris.position.x=pupil.position.x=x+glance;glint.position.x=-.003+glance;
 }
 g.face.morphTargetInfluences[0]=seated&&!reading&&bite<.1?.63+.24*Math.sin(t*.72):.12;
 g.blink.forEach((o,i)=>o.scale.y=blink?.001:[.015,.015,.005,.012][i%4]);
 if(annoyed)g.face.morphTargetInfluences[0]=0;
 if(reacting&&a.reaction==='celebrate')g.face.morphTargetInfluences[0]=1;
 g.teeth.visible=speaking&&bite<.1&&!annoyed;
 g.mouth.scale.y=g.teeth.visible?.011+.004*Math.sin(6*t):.002;
 if(seated){
   g.head.rotation.x=reading?.36:!speaking&&a.state==='eat'?.22-.14*bite:.04+.08*Math.sin(t*1.9);
   g.head.rotation.y=.08*Math.sin(.8*t);
   g.head.rotation.z=.054*Math.cos(.61*t);
 }else g.head.rotation.z=0;
 if(g.fork)g.fork.visible=a.state==='eat'&&!reacting;
 for(let i=0;i<2;i++){
   const arm=g.arms[i],side=i?1:-1;
   arm.hand.morphTargetInfluences[0]=!i&&a.state==='eat'&&!reacting?.94:reading?.58:g.tray?.visible?.32:seated?.38:.2;
   arm.rotation.y=arm.elbow.rotation.y=arm.elbow.rotation.z=0;
   arm.rotation.z=side*.085;
   if(g.tray?.visible)reach(arm,side,new T.Vector3(side*.121,.64,.275));
   else if(reacting&&a.reaction==='celebrate'){
     const clap=.025+.075*(1+Math.cos(t*7));
     reach(arm,side,new T.Vector3(side*clap,.849,.224));
   }else if(reacting&&a.reaction==='check_watch'){
     g.head.rotation.x=.42;g.head.rotation.y=-.26;
     reach(arm,side,new T.Vector3(side*.048-.03,.748,.192));
   }else if(reacting&&a.reaction==='take_notes'){
     g.head.rotation.x=.35;
     reach(arm,side,new T.Vector3(side*.05,.65,.24+.018*Math.sin(t*9)));
   }else if(reading)reach(arm,side,new T.Vector3(side*.132,.72,.259));
   else if(!i&&a.state==='eat'){
     const hand=new T.Vector3(-.125+.095*bite,.722+.142*bite,.171+.047*bite);
     reach(arm,side,hand);
     // Offset to the center of the palm after solving the arm.
     const grip=new T.Vector3(.012,-.202,.006).applyQuaternion(arm.elbow.quaternion)
       .add(arm.elbow.position).applyQuaternion(arm.quaternion).add(arm.position);
     g.fork.position.copy(grip);
     const tip=new T.Vector3(-.01,.68+.252*bite,.218-.127*bite);
     g.fork.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),tip.sub(grip).normalize());
     g.morsel.visible=bite<.83&&Math.cos(t*.94)>0;
   }else if(seated){
     const wave=speaking&&i?.044*(1+Math.sin(t*2)):0;
     reach(arm,side,new T.Vector3(side*.13,.661+wave,.227));
   }else if(!walking&&a.cooking>0){
     reach(arm,side,new T.Vector3(side*.072,.73+(i?.08*Math.sin(t*5):0),.303));
   }
 }
}

function pose(g,a,dx=0){
 // Interpolate visual transforms independently of fixed simulation steps.
 const old=g.position.clone(),yaw=g.rotation.y;
 const blend=g.placed?motionBlend:1;
 g.placed=true;
 const seated=a.table!=null&&['read','order','cook','ready','eat'].includes(a.state);
 const [x,z]=seated?point(a.table):a.xy;
 const rot=(facing[a.table]||0)*Math.PI/2;
 const sx=dx*.38*Math.cos(rot),sz=-dx*.38*Math.sin(rot);
 g.shadow.visible=!seated;
 const settling=a.state==='read'?Math.min(1,(sim.minute-a.since)/1.25):1;
 const leaving=a.state==='exit'?Math.max(0,1-(sim.minute-a.since)/.75):0;
 const walking=!!a.path.length,phase=(a.stride??(sim.minute+elapsed/400)*5)+dx;
 const reading=a.state==='read'||a.state==='order';
 const serving=a.job&&a.job.state==='ready'&&isDining(a.task);
 const chopping=a.cooking>0&&!walking;
 const working=a.clearing&&!walking;
 const through=a.state==='queue'?Math.max(0,1-(sim.minute-a.arrival))*.86:0;
 const stand=g.real?0:standingLift,sit=g.real?0:-.112;
 g.position.set(x+(seated?sx:dx*.18),seated?sit:stand+(walking&&!g.real?.014*Math.abs(Math.sin(phase)):0),z+through+(seated?sz:0));
 if(settling<1){
   g.position.lerp(new T.Vector3(a.xy[0]+dx*.18,stand,a.xy[1]),1-settling);
 }else if(leaving){
   const [tx,tz]=point(a.table);
   g.position.lerp(new T.Vector3(tx+sx,sit,tz+sz),leaving);
 }
 if(seated)g.rotation.y=rot-dx*Math.PI/2;
 else if(walking||a.target!=null){
   const [u,v]=point(walking?a.path[0]:a.target);g.rotation.y=Math.atan2(u-x,v-z)
 }else if(a.state==='queue')g.rotation.y=Math.PI;
 if(g.real&&(chopping||working)&&!seated)g.position.add(new T.Vector3(Math.sin(g.rotation.y),0,Math.cos(g.rotation.y)).multiplyScalar(.24));     // up to the counter
 g.position.lerp(old,1-blend);
 const delta=g.rotation.y-yaw;
 g.rotation.y=yaw+Math.atan2(Math.sin(delta),Math.cos(delta))*blend;
 const carrying=!!serving||!!(a.job&&['Chef','Sous chef'].includes(a.role)&&a.task==='Pass');
 if(g.real){
   if(carrying)fillTray(g.tray,a.job.dish,a.job.sideDish);
   return livePose(g,a,{seated,walking,reading,serving,carrying,chopping,working,moved:walking?Math.hypot(g.position.x-old.x,g.position.z-old.z):0});
 }
 if(g.book)g.book.visible=reading;
 if(g.tray)g.tray.visible=carrying;
 g.head.rotation.x=reading?.42:seated?.12+.09*Math.cos(phase*.16):chopping?.36:0;
 g.head.rotation.y=.12*Math.sin(phase*.16+dx);
 if(g.tray?.visible)fillTray(g.tray,a.job.dish,a.job.sideDish);
 g.legs.forEach((l,j)=>{
   const swing=Math.sin(phase+j*Math.PI);
   l.rotation.x=seated?-1.45:walking?swing*.42:0;
   l.knee.rotation.x=seated?1.66:walking?.52*Math.max(0,-Math.cos(phase+j*Math.PI)):0;
   // Both seated and standing poses retain the same shin length.
   l.knee.shoe.rotation.x=seated?-.21:0;
   l.knee.shoe.position.z=seated?-.062:0;
   l.knee.shoe.position.y=seated?.006:0;
   l.rotation.y=seated?(j?1:-1)*.11:0;
   const arm=g.arms[j],bite=a.state==='eat'&&!j;
   arm.rotation.x=reading?-.83:g.tray?.visible?-1.17:chopping||working?-.67+.25*swing:seated?-.46:walking?-swing*.38:0;
   arm.elbow.rotation.x=reading?-1.6:g.tray?.visible?-.68:chopping||working?-.64:bite?-1.58-.86*Math.sin(phase*.41):seated?-.89:-.17;
 });
 gestures(g,a,sim.minute+elapsed/400,seated,reading,walking);
}
function paint(motionOnly=false){
 const traffic=sim.parties.some(p=>p.state==='queue'||p.state==='exit'&&p.path.length<2);
 doorLeaf.rotation.y=traffic?-1.48:0;
 for(const [i,a] of sim.staff.entries()){a.avatar??=(typeof dressStaff==='function'?dressStaff:(a,make)=>make())(a,()=>person(a.role==='Runner'?0xa74631:[0xffffff,green,0x91abc5,0x385f75,0x713b42][i%5],['Chef','Sous chef'].includes(a.role),0,a.id!=null?Array.from(String(a.id)).reduce((n,c)=>(n*31+c.charCodeAt(0))%24,0):i,null,a.body,sim.staff.filter(b=>b!==a&&!b.avatar&&b.role===a.role).map(b=>b.body)));const same=sim.staff.filter(b=>b.pos===a.pos&&b.pos!=null);pose(a.avatar,a,a.avatar.real&&same.length>1?(same.indexOf(a)-(same.length-1)/2)*2.6:0)}
 for(const [i,p] of sim.parties.entries()){
 if(p.state==='left'||p.state==='gone'){
   if(p.guests)for(const g of p.guests)people.remove(g);
   if(p.food&&!p.dirty)people.remove(p.food);
   continue;
 }
 p.guests??=seatGuests(p,i);
 if(p.state==='eat'&&!p.food){
   p.food=group(people,...point(p.table));p.food.rotation.y=(facing[p.table]||0)*Math.PI/2;
   (p.portions||[p.dish,p.dish]).forEach((d,j)=>portion(p.food,d,j?.155:-.155,.55));
 }
 if(p.food&&p.dirty&&!p.food.cleared){
   p.food.cleared=true;p.food.clear();
   for(const x of [-.155,.155])for(let j=0;j<5;j++)
     box(p.food,wood,x+.045*Math.sin(2*j),.552,.044*Math.cos(j),.013,.006,.014,ball);
 }
 p.guests.forEach((g,j)=>{
   g.userData.party=p;g.seatSide=j?1:-1;g.visible=p.state!=='gone';pose(g,p,j?1:-1);
   if(!['order','cook','ready'].includes(p.state))return;
   // Diners follow a server approaching their own table, then turn back to each other.
   for(const staff of sim.staff){
     if(staff.job!==p||!staff.avatar)continue;
     const delta=staff.avatar.position.clone().sub(g.position);
     const focus=1-T.MathUtils.smoothstep(delta.length(),.85,1.8);
     const yaw=Math.atan2(delta.x,delta.z)-g.rotation.y;
     const target=T.MathUtils.clamp(Math.atan2(Math.sin(yaw),Math.cos(yaw)),-1.12,1.12);
     g.head.rotation.y=T.MathUtils.lerp(g.head.rotation.y,target,focus);
     g.head.rotation.x=T.MathUtils.lerp(g.head.rotation.x,-.19,focus);
   }
 });
 }
 if(motionOnly)return;
 $('hint').textContent=sim.log;
 $('live').innerHTML='<hr>'+sim.staff.map(a=>row(career?a.name+' · '+a.role:a.role,a.clearing?'Clearing':a.cooking&&!a.path.length?'Cooking':a.job?.state==='ready'&&isDining(a.task)?'Serving':a.task?catalog[a.task][0]:'Available')).join('')+'<hr><small>Open checks</small>';
 showChecks();
 stats();
}
let elapsed=0,motionBlend=1;
function frame(now){
 if(sim&&!sim.done){
 const dt=Math.min(100,now-last)*speed;
 motionBlend=1-Math.exp(-dt/65);
 elapsed+=dt;
 while(elapsed>=100&&!sim.done){sim.tick();elapsed-=100}
 if(sim.done)finish();else if(sim.minute!==sim.painted){paint();sim.painted=sim.minute}
 else if(speed&&renderer.shadowMap)paint(true);
 }
 last=now;renderWorld(now);requestAnimationFrame(frame)
}
buildRoom();new ResizeObserver(()=>resize()).observe(canvas);
edit();requestAnimationFrame(frame);
