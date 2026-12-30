let map={...initial},prices=menu.map(d=>d.price),selected=null,tool='',sim,speed=1,last='',previous=null;
const names={Pass:'Pickup counter',Prep:'Prep counter',Cold:'Fridge',Range:'Range & oven',Table:'Table for two',Plant:'Planter'};
const cash=n=>'$'+n.toFixed(2),row=(label,value)=>'<div class="row"><span>'+label+'</span><b>'+value+'</b></div>';
function drawRoom(){
 furniture.clear();
 for(const [k,v] of Object.entries(map)){
 const g=group(furniture,...point(+k));g.userData.i=+k;g.rotation.y=(facing[k]||0)*Math.PI/2;piece(g,v);
 if(+k===selected)g.position.y=.18;
 }
}
function edit(){
 doorLeaf.rotation.y=0;
 sim=null;people.clear();lockRoom();refresh();
 $('start').textContent='Open for dinner →';$('start').onclick=openDoors;
 stats();
}
function price(i,d){prices[i]=Math.max(1,prices[i]+d);$('p'+i).textContent='$'+prices[i]}
bindBuilder();
function stats(){
 const t=(sim?.minute||0)+1020;
 $('clock').textContent=(Math.floor(t/60)%12||12)+':'+String(Math.floor(t%60)).padStart(2,'0')+(t%1440>=720?' PM':' AM');
 $('sales').textContent='$'+(sim?.sales||0);$('lost').textContent=sim?.lost||0;$('covers').textContent=sim?.served||0;
}
function setSpeed(n){speed=n;for(const b of $('tools').children)b.classList.toggle('on',+b.value===n)}
function openDoors(){
 if(building||sim)return;
 if(missing(map).length||!valid(map)){$('hint').textContent='Place a table first.';return}
 if(remaining(map)<0)return;
 office="";draft=null;showBlock(false);inspected=null;elapsed=0;clearSelection();drawRoom();sim=dinner(map,prices,career);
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
function pose(g,a,dx=0){
 // Interpolate visual transforms independently of fixed simulation steps.
 const old=g.position.clone(),yaw=g.rotation.y;
 const blend=g.placed?motionBlend:1;
 g.placed=true;
 const seated=a.table!=null&&['read','order','cook','ready','eat'].includes(a.state);
 const [x,z]=seated?point(a.table):a.xy;
 const rot=(facing[a.table]||0)*Math.PI/2;
 const sx=dx*.38*Math.cos(rot),sz=-dx*.38*Math.sin(rot);
 const settling=a.state==='read'?Math.min(1,(sim.minute-a.since)/1.25):1;
 const leaving=a.state==='exit'?Math.max(0,1-(sim.minute-a.since)/.75):0;
 const walking=!!a.path.length,phase=(sim.minute+elapsed/400)*5+dx;
 const reading=a.state==='read'||a.state==='order';
 const serving=a.job&&a.job.state==='ready'&&isDining(a.task);
 const chopping=a.cooking>0&&!walking;
 const working=a.clearing&&!walking;
 const through=a.state==='queue'?Math.max(0,1-(sim.minute-a.arrival))*.86:0;
 g.position.set(x+(seated?sx:dx*.18),seated?-.112:walking?.027*Math.abs(Math.sin(phase)):0,z+through+(seated?sz:0));
 if(settling<1){
   g.position.lerp(new T.Vector3(a.xy[0]+dx*.18,0,a.xy[1]),1-settling);
 }else if(leaving){
   const [tx,tz]=point(a.table);
   g.position.lerp(new T.Vector3(tx+sx,-.112,tz+sz),leaving);
 }
 if(seated)g.rotation.y=rot-dx*Math.PI/2;
 else if(walking||a.target!=null){
   const [u,v]=point(walking?a.path[0]:a.target);g.rotation.y=Math.atan2(u-x,v-z)
 }else if(a.state==='queue')g.rotation.y=Math.PI;
 g.position.lerp(old,1-blend);
 const delta=g.rotation.y-yaw;
 g.rotation.y=yaw+Math.atan2(Math.sin(delta),Math.cos(delta))*blend;
 if(g.book)g.book.visible=reading;
 if(g.tray)g.tray.visible=!!serving||!!(a.job&&['Chef','Sous chef'].includes(a.role)&&a.task==='Pass');
 g.head.rotation.x=reading?.42:seated?.12+.09*Math.cos(phase*.16):chopping?.36:0;
 g.head.rotation.y=.12*Math.sin(phase*.16+dx);
 g.legs.forEach((l,j)=>{
   const swing=Math.sin(phase+j*Math.PI);
   l.rotation.x=seated?-1.54:walking?swing*.48:0;
   l.knee.rotation.x=seated?1.52:walking?.52*Math.max(0,-Math.cos(phase+j*Math.PI)):0;
   const arm=g.arms[j],bite=a.state==='eat'&&!j;
   arm.rotation.x=reading?-.83:g.tray?.visible?-1.17:chopping||working?-.67+.25*swing:seated?-.46:walking?-swing*.38:0;
   arm.elbow.rotation.x=reading?-1.6:g.tray?.visible?-.68:chopping||working?-.64:bite?-1.58-.86*Math.sin(phase*.41):seated?-.89:-.17;
 });
}
function paint(motionOnly=false){
 const traffic=sim.parties.some(p=>p.state==='queue'||p.state==='exit'&&p.path.length<2);
 doorLeaf.rotation.y=traffic?-1.48:0;
 for(const [i,a] of sim.staff.entries()){a.avatar??=person(a.role==='Runner'?0xa74631:[0xffffff,green,0x91abc5][i],['Chef','Sous chef'].includes(a.role));pose(a.avatar,a)}
 for(const [i,p] of sim.parties.entries()){
 if(p.state==='left'||p.state==='gone'){
   if(p.guests)for(const g of p.guests)people.remove(g);
   if(p.food&&!p.dirty)people.remove(p.food);
   continue;
 }
 p.guests??=[person([red,green,0x4b74a0][i%3],false,1+i*2),person(i%2?brass:0xab6688,false,2+i*2)];
 if(p.state==='eat'&&!p.food){
   p.food=group(people,...point(p.table));p.food.rotation.y=(facing[p.table]||0)*Math.PI/2;
   for(const x of [-.16,.16])box(p.food,p.dish.color??(p.dish.station==='garde-manger'?green:red),x,.567,0,.14,.035,.14,round);
 }
 if(p.food){
   p.food.visible=p.state==='eat'||!!p.dirty;
   if(p.dirty)for(const plate of p.food.children){
     plate.scale.set(.09,.012,.09);plate.position.y=.566;
     plate.material=materials[wood];
   }
 }
 p.guests.forEach((g,j)=>{g.userData.party=p;g.visible=p.state!=='gone';pose(g,p,j?1:-1)});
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
edit();requestAnimationFrame(frame);
