let map={...initial},prices=menu.map(d=>d.price),selected=null,tool='',sim,speed=1,last='',previous=null;
const names={Pass:'Pickup counter',Prep:'Prep counter',Cold:'Fridge',Range:'Range & oven',Table:'Table for two',Plant:'Planter'};
const cash=n=>'$'+n.toFixed(2),row=(label,value)=>'<div class="row"><span>'+label+'</span><b>'+value+'</b></div>';
function drawRoom(){
 furniture.clear();
 for(const [k,v] of Object.entries(map)){
 const g=group(furniture,...point(+k));g.userData.i=+k;piece(g,v);
 if(+k===selected)g.position.y=.18;
 }
}
function edit(){
 doorLeaf.rotation.y=0;
 sim=null;people.clear();selected=null;tool='';drawRoom();
 $('phase').textContent='Before service';$('title').textContent='Set the room';
 $('hint').textContent='Tap furniture to move it. Keep the green entrance clear.';
 $('panel').innerHTML='<div id="tools">'+['Table','Plant','Remove','Reset'].map(n=>'<button onclick="choose(this)">'+n+'</button>').join('')+'</div><p>Each table seats two and costs $12 per night. Keep a path from the door to every station.</p><hr><small>Tonight’s menu</small>'+menu.map((d,i)=>'<div class="row"><span>'+d.name+'</span><button onclick="price('+i+',-1)">−</button><b id="p'+i+'">$'+prices[i]+'</b><button onclick="price('+i+',1)">+</button></div>').join('')+'<hr>17 couples · Same arrivals each night. Higher prices can send guests elsewhere. Staff and rent cost $180.';
 $('start').textContent='Open for dinner →';$('start').onclick=openDoors;
 stats();
}
function price(i,d){prices[i]=Math.max(1,prices[i]+d);$('p'+i).textContent='$'+prices[i]}
function choose(b){
 if(b.textContent==='Reset'){map={...initial};prices=menu.map(d=>d.price);edit();return}
 tool=tool===b.textContent?'':b.textContent;selected=null;drawRoom();
 for(const a of $('tools').children)a.classList.toggle('on',a.textContent===tool);
 $('hint').textContent=tool==='Remove'?'Choose a table or plant.':tool?'Tap an empty tile to place a '+tool.toLowerCase()+'.':'Select furniture to move it.';
}
canvas.onclick=e=>{
 if(sim)return;
 const i=pick(e);if(i==null)return;
 const next={...map},hint=$('hint');
 if(tool==='Remove'){
 if(!['Plant','Table'].includes(map[i])){hint.textContent='Keep all four kitchen stations.';return}
 delete next[i];
 }else if(map[i]){
 if(tool){hint.textContent='That tile is occupied.';return}
 selected=i===selected?null:i;drawRoom();hint.textContent=selected===null?'Selection cleared':names[map[i]]+' · Pick an empty tile';return;
 }else if(tool)next[i]=tool;
 else if(selected!==null){next[i]=map[selected];delete next[selected]}
 else return;
 if(!valid(next)){hint.textContent='Blocked route. Leave an aisle from the entrance.';return}
 map=next;selected=null;drawRoom();hint.textContent='Layout updated · '+Object.values(map).filter(x=>x==='Table').length*2+' seats';
};
function stats(){
 const t=(sim?.minute||0)+1020;
 $('clock').textContent=(Math.floor(t/60)%12||12)+':'+String(Math.floor(t%60)).padStart(2,'0')+(t%1440>=720?' PM':' AM');
 $('sales').textContent='$'+(sim?.sales||0);$('lost').textContent=sim?.lost||0;$('covers').textContent=sim?.served||0;
}
function setSpeed(n){speed=n;for(const b of $('tools').children)b.classList.toggle('on',+b.value===n)}
function openDoors(){
 if(!Object.values(map).includes('Table')){$('hint').textContent='Place a table first.';return}
 selected=null;drawRoom();sim=dinner(map,prices);
 $('phase').textContent='Dinner service';$('title').textContent='On the floor';
 $('panel').innerHTML='<div id="tools">'+[0,1,3,8].map(n=>'<button value="'+n+'" onclick="setSpeed('+n+')">'+(n?n+'×':'Pause')+'</button>').join('')+'</div><div id="live"></div>';
 setSpeed(1);$('start').textContent='Skip to close';$('start').onclick=()=>{while(!sim.done)sim.tick();finish()};
}
function finish(){
 doorLeaf.rotation.y=0;const s=sim;people.clear();stats();
 const rent=180+12*Object.values(map).filter(x=>x==='Table').length,profit=s.sales-rent-s.cost;
 $('phase').textContent='After hours';$('title').textContent='Dinner report';
 $('panel').innerHTML=row('Sales',cash(s.sales))+row('Ingredients',cash(s.cost))+row('Staff, rent & tables',cash(rent))+'<hr>'+row('Net profit',cash(profit))+row('Staff tiles walked',s.steps)+row('Avg. wait to eat',s.served?(2*s.wait/s.served).toFixed(1)+' min':'—')+row('Guests lost',s.lost)+(previous?'<hr><small>Previous night</small>'+row('Net profit',cash(previous.profit))+row('Staff tiles walked',previous.steps):'')+'<p>Try moving the pickup counter closer to the tables and replay the same rush.</p>';
 previous={profit,steps:s.steps};$('hint').textContent='Closed · '+s.served+' guests paid';$('start').textContent='Rearrange & replay →';$('start').onclick=edit;
}
function pose(g,a,dx=0){
 const seated=a.table!=null&&['read','order','cook','ready','eat'].includes(a.state);
 const [x,z]=seated?point(a.table):a.xy;
 const settling=a.state==='read'?Math.min(1,(sim.minute-a.since)/1.25):1;
 const leaving=a.state==='exit'?Math.max(0,1-(sim.minute-a.since)/.75):0;
 const walking=!!a.path.length,phase=sim.minute*5+dx;
 const reading=a.state==='read'||a.state==='order';
 const serving=a.job&&a.job.state==='ready'&&a.task==='Table';
 const chopping=a.cooking>0&&!walking;
 const working=a.clearing&&!walking;
 const through=a.state==='queue'?Math.max(0,1-(sim.minute-a.arrival))*.86:0;
 g.position.set(x+dx*(seated?.38:.18),seated?-.035:walking?.027*Math.abs(Math.sin(phase)):0,z+through);
 if(settling<1){
   g.position.lerp(new T.Vector3(a.xy[0]+dx*.18,0,a.xy[1]),1-settling);
 }else if(leaving){
   const [tx,tz]=point(a.table);
   g.position.lerp(new T.Vector3(tx+dx*.38,-.035,tz),leaving);
 }
 if(seated)g.rotation.y=-dx*Math.PI/2;
 else if(walking||a.target!=null){
   const [u,v]=point(walking?a.path[0]:a.target);g.rotation.y=Math.atan2(u-x,v-z)
 }else if(a.state==='queue')g.rotation.y=Math.PI;
 if(g.book)g.book.visible=reading;
 if(g.tray)g.tray.visible=!!serving||!!(a.job&&a.role==='Chef'&&a.task==='Pass');
 g.legs.forEach((l,j)=>{
   const swing=Math.sin(phase+j*Math.PI);
   l.rotation.x=seated?-1.35:walking?swing*.55:0;
   g.arms[j].rotation.x=reading||g.tray?.visible?-1.6:
     chopping||working?-1.35+.45*swing:
     a.state==='eat'&&!j?-1.8+.68*Math.sin(phase*.43):
     seated?-1.1:walking?-swing*.46:0;
 });
}
function paint(){
 const traffic=sim.parties.some(p=>p.state==='queue'||p.state==='exit'&&p.path.length<2);
 doorLeaf.rotation.y=traffic?-1.48:0;
 for(const [i,a] of sim.staff.entries()){a.avatar??=person(i?green:0xffffff,!i);pose(a.avatar,a)}
 for(const [i,p] of sim.parties.entries()){
 if(p.state==='left'||p.state==='gone'){
   if(p.guests)for(const g of p.guests)people.remove(g);
   if(p.food&&!p.dirty)people.remove(p.food);
   continue;
 }
 p.guests??=[person([red,green,0x4b74a0][i%3],false,1+i*2),person(i%2?brass:0xab6688,false,2+i*2)];
 if(p.state==='eat'&&!p.food){
   p.food=group(people,...point(p.table));
   for(const x of [-.16,.16])box(p.food,p.dish.station==='garde-manger'?green:red,x,.567,0,.14,.035,.14,round);
 }
 if(p.food){
   p.food.visible=p.state==='eat'||!!p.dirty;
   if(p.dirty)for(const plate of p.food.children){
     plate.scale.set(.09,.012,.09);plate.position.y=.566;
     plate.material=materials[wood];
   }
 }
 p.guests.forEach((g,j)=>{g.visible=p.state!=='gone';pose(g,p,j?1:-1)});
 }
 $('hint').textContent=sim.log;
 $('live').innerHTML='<hr>'+sim.staff.map(a=>row(a.role,a.clearing?'Clearing':a.cooking&&!a.path.length?'Cooking':a.job?.state==='ready'&&a.task==='Table'?'Serving':a.task?names[a.task]:'Available')).join('')+'<hr><small>Open checks</small>'+sim.parties.filter(p=>!['exit','gone','left'].includes(p.state)).map(p=>row(p.dish.name,({queue:'Waiting',read:'Reading menu',walk:'Arriving',order:'Ordering',cook:'Kitchen',ready:'Pickup',eat:'Dining'})[p.state])).join('');
 stats();
}
let elapsed=0;
function frame(now){
 if(sim&&!sim.done){
 elapsed+=Math.min(100,now-last)*speed;
 while(elapsed>=100&&!sim.done){sim.tick();elapsed-=100}
 if(sim.done)finish();else if(sim.minute!==sim.painted){paint();sim.painted=sim.minute}
 }
 last=now;renderer.render(scene,cam);requestAnimationFrame(frame)
}
edit();requestAnimationFrame(frame);
