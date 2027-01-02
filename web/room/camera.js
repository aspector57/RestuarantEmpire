/* A camera that can be told where to go. Lengths are tiles: x runs -4 to 4 across, z from -3 at the kitchen wall
   to the street door, y is height (a table is about .55, a standing person's eyes about 1.1).
     CAMERA.play([{ from, to, look, lookTo, fov, seconds, hold }], { loop, stay })   -> a promise: 'done' or 'stopped'
                                                   (stay: rest on the last shot until stop)
     CAMERA.stop()      CAMERA.playing()      CAMERA.place(name)
   A place is [x, y, z], or 'door' 'room' 'pass' 'kitchen', or { table:id } { person:id } { machine:id } { tile:[c,r] },
   the last four with an optional `off:[x,y,z]`. Each shot cuts from the last; `to` and `lookTo` make it move.
   Somebody who asked their computer for less movement gets each shot standing still. */
const CAMERA=(()=>{
 let run=null,was=null;
 const still=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const MARKS={door:()=>{const [x,z]=point(entrance);return [x,1.05,z-.35]},room:()=>[0,.75,.6+middle()],
  pass:()=>{const [x,z]=point(tileOf(plan.pass));return [x,.8,z]},kitchen:()=>[0,.8,-2.2]};
 const at=(t,y=.7)=>{if(t==null)return null;const [x,z]=point(t);return [x,y,z]};
 function place(p){
  if(Array.isArray(p))return p;
  if(typeof p==='string')return MARKS[p]?.()||null;
  if(!p)return null;
  const who=p.person&&[...(sim?.staff||[]),...(stand?.staff||[])].find(a=>a.id===p.person);
  const spot=p.tile?at(tileOf(p.tile)):p.table?at(tableTiles.get(p.table)):p.machine?at(machineTiles.get(p.machine)):who?.xy?[who.xy[0],1.02,who.xy[1]]:null;
  return spot&&spot.map((n,i)=>n+(p.off?.[i]||0));
 }
 const keep=([x,y,z])=>[Math.max(-4.3,Math.min(4.3,x)),Math.max(.25,Math.min(2.2,y)),Math.max(-3.3,Math.min(roomDepth-3.7,z))];
 const ease=t=>t*t*(3-2*t),mix=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);
 function end(how){
  if(!run)return;
  const r=run;run=null;
  if(was){shot=was.shot;lens=was.lens;setInside(was.inside);was=null}
  r.tell(how);
 }
 function play(shots,o={}){
  const list=(shots||[]).filter(s=>place(s.from)&&place(s.look));
  const before=was;was=null;if(run){const r=run;run=null;r.tell('stopped')}
  was=before||{inside,shot,lens};
  if(!list.length){if(before){run={tell(){}};end()}else was=null;return Promise.resolve('done')}
  return new Promise(tell=>{run={list,i:0,began:null,loop:!!o.loop,stay:!!o.stay,tell};if(!inside)setInside(true)});
 }
 function frame(now){
  if(!run)return;
  const s=run.list[run.i],long=Math.max(.01,s.seconds??4)*1000;
  run.began??=now;
  const t=Math.min(1,(now-run.began)/long),k=still?0:ease(t),from=place(s.from),look=place(s.look);
  if(from&&look){
   const a=keep(mix(from,place(s.to)||from,k)),b=mix(look,place(s.lookTo)||look,k);
   eye.position.set(...a);eye.lookAt(...b);
   eye.aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);eye.fov=Math.min(83,(s.fov||45)/Math.min(1,eye.aspect));
   eye.updateProjectionMatrix();eye.updateMatrixWorld();
  }
  if(run.rests||now-run.began<long+(s.hold||0)*1000)return;
  if(run.stay&&run.i===run.list.length-1){run.rests=true;run.tell('done');run.tell=()=>{};return}
  run.began=null;
  if(++run.i>=run.list.length){if(run.loop)run.i=0;else end('done')}
 }
 return Object.freeze({play,stop:()=>end('stopped'),playing:()=>!!run,place,frame});
})();
/* People to look at behind a menu: they sit and eat, nobody pays, and no rule knows they are there. */
let stand=null,sceneAlive=false;
const besides=t=>t==null?staffEntry:route(map,staffEntry,t)?.at(-2)??staffEntry;
function standIns(n){
 clearStandIns();
 if(sim&&!sim.done)return;                                // a real dinner is waiting: those are the people
 const cards=restaurant.menu.filter(d=>d.course!=='drink'),kinds=['RomanticCouple','Family','Local','BusinessLuncher'];
 // One cook to a spot: two machines side by side are often worked from the same tile.
 const taken=new Set(),posts=restaurant.machines.map(m=>machineTiles.get(m.id)).filter(t=>{const spot=String(besides(t));return t!=null&&!taken.has(spot)&&taken.add(spot)});
 if(!posts.length)posts.push(undefined);
 stand={minute:95,log:'',staff:[...restaurant.cooks.map((p,i)=>({...actor(besides(posts[i%posts.length])),...p,role:'Chef',cooking:1,target:posts[i%posts.length]})),...restaurant.servers.map(p=>({...actor(serviceAisle),...p,role:'Server'}))],
  parties:linkedTiles.slice(0,Math.max(0,n)).map((table,i)=>{const d=cards[i%cards.length],e=cards[(i+1)%cards.length];return {...actor(table),table,count:2,row:i,lead:true,name:'Guest',kind:kinds[i%4],look:null,profile:null,avatarSeed:31+i*7,arrival:0,since:60,state:['eat','eat','read','eat','cook'][i%5],dish:d,dishes:[d,e],portions:[d,e]}})};
}
function clearStandIns(){if(stand){stand=null;people.clear()}}
/* While the scene is alive behind a menu the clock stands still, but people breathe, eat and work. */
function sceneFrame(now,dt){
 CAMERA.frame(now);
 if(!sceneAlive||!(stand||sim&&!sim.done))return renderWorld(now);
 const real=sim;if(stand)sim=stand;
 lifeClock+=dt/1000;motionBlend=1-Math.exp(-dt/45);
 try{paint(true);renderWorld(now)}finally{sim=real}
}
