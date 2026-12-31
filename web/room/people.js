/* People: Microsoft Rocketbox characters (MIT) with recorded motion. tools/art/people.py makes web/room/people.bin.
   Without that file (tests, the layout sandbox, software graphics) everybody is drawn by person() in view.js instead. */
const cast=artFile('people-art');
const TALL=.665;                       // room units in a meter
const joints=cast?.index.joints||[],J=Object.fromEntries(joints.map((n,i)=>[n,i])),bodies=new Map(),moves={};
function bodyOf(name){
 if(bodies.has(name))return bodies.get(name);
 const who=cast.index.people[name],get=cast.get,n=joints.length;
 const map=k=>who.art[k]&&picture(get(who.art[k]),!k.endsWith('-n'));
 const looks={};
 for(const part of Object.keys(who.levels[0].parts)){
  const hair=part==='opacity'||part==='glasses';
  looks[part]=new T.MeshStandardMaterial({map:map(part),normalMap:map(part+'-n')||null,roughness:part==='head'?.58:hair?.62:.82,metalness:0,
   ...(hair?{side:T.DoubleSide,alphaTest:.42}:{})});
  plainCoats.add(steady(looks[part]));
 }
 const levels=who.levels.map(l=>{
  const g=new T.BufferGeometry(),f=(a,by)=>Float32Array.from(a,v=>v/by);
  g.setAttribute('position',new T.BufferAttribute(f(get(l.xyz,Int16Array),10000),3));
  g.setAttribute('normal',new T.BufferAttribute(f(get(l.nrm,Int8Array),127),3));
  g.setAttribute('uv',new T.BufferAttribute(f(get(l.uv,Int16Array),16384),2));
  g.setAttribute('skinIndex',new T.BufferAttribute(new Uint16Array(get(l.joint)),4));
  g.setAttribute('skinWeight',new T.BufferAttribute(get(l.weight),4,true));
  const parts=Object.entries(l.parts).map(([k,at])=>[k,get(at,Uint16Array)]);
  const all=new Uint16Array(parts.reduce((s,[,a])=>s+a.length,0));let at=0;
  parts.forEach(([,a],i)=>{all.set(a,at);g.addGroup(at,a.length,i);at+=a.length});
  g.setIndex(new T.BufferAttribute(all,1));
  return {g,mats:parts.map(([k])=>looks[k])};
 });
 const rot=get(who.rot,Float32Array),pos=get(who.at,Float32Array),offset=new Float32Array(n*3),own=new Float32Array(n*4),inverse=[];
 const q=new T.Quaternion(),p=new T.Vector3(),up=new T.Quaternion(),o=new T.Vector3(),one=new T.Vector3(1,1,1);
 for(let j=0;j<n;j++){
  q.fromArray(rot,j*4);p.fromArray(pos,j*3);
  inverse.push(new T.Matrix4().compose(p,q,one).invert());
  const u=who.up[j];
  if(u>=0){up.fromArray(rot,u*4).invert();o.fromArray(pos,u*3);p.sub(o).applyQuaternion(up);q.premultiply(up)}
  p.toArray(offset,j*3);q.toArray(own,j*4);
 }
 const body={name,up:who.up,levels,offset,own,inverse,hips:pos[1],female:/Female/.test(name)};
 bodies.set(name,body);return body;
}
function move(body,name){
 const key=(body.female?'f_':'m_')+name;
 return moves[key]??=(m=>({frames:m.frames,rot:cast.get(m.rot,Int16Array),hip:cast.get(m.hip,Float32Array)}))(cast.index.moves[key]);
}
const FACE=new Set([J.MJaw,J.LEyeBlinkTop,J.REyeBlinkTop]);
function sample(body,name,time,rot,hip){
 const m=move(body,name),n=joints.length,x=((time*cast.index.rate)%m.frames+m.frames)%m.frames,a=Math.floor(x),b=(a+1)%m.frames,t=x-a;
 for(let j=0;j<n;j++){
  let i=j*4;
  if(FACE.has(j)){for(let k=0;k<4;k++)rot[i+k]=body.own[i+k];continue}
  let p=(a*n+j)*4,q=(b*n+j)*4,dot=0,len=0;
  for(let k=0;k<4;k++)dot+=m.rot[p+k]*m.rot[q+k];
  const s=dot<0?-t:t;
  for(let k=0;k<4;k++){const v=m.rot[p+k]*(1-t)+m.rot[q+k]*s;rot[i+k]=v;len+=v*v}
  len=1/Math.sqrt(len);for(let k=0;k<4;k++)rot[i+k]*=len;
 }
 const scale=body.hips/(body.female?.92:.9);
 for(let k=0;k<3;k++)hip[k]=(m.hip[a*3+k]*(1-t)+m.hip[b*3+k]*t)*(k===1||name!=='walk'?scale:0);
}
const vec=()=>new T.Vector3(),qt=()=>new T.Quaternion();
const _q=qt(),_q2=qt(),_v=vec(),_v2=vec(),_v3=vec(),_one=new T.Vector3(1,1,1),_m=new T.Matrix4();
function realPerson(name,job){
 const g=group(people),body=bodyOf(name),n=joints.length;
 g.real=true;g.offset=visualSeed(name)%97+g.id*1.7;g.userData.lift=0;
 g.shadow=new T.Object3D();
 const form=g.form=group(g);form.scale.setScalar(TALL);
 g.rig=new T.Skeleton(body.inverse.map(()=>new T.Bone()),body.inverse);
 g.rig.update=()=>{if(g.rig.boneTexture&&g.dirty){g.rig.boneTexture.needsUpdate=true;g.dirty=false}};
 g.levels=body.levels.map(l=>{
  const m=new T.SkinnedMesh(l.g,l.mats);m.bindMode='detached';m.bind(g.rig,new T.Matrix4());
  m.frustumCulled=false;m.castShadow=m.receiveShadow=true;form.add(m);return m;
 });
 g.addEventListener('removed',()=>g.rig.dispose());
 Object.assign(g,{body,rot:new Float32Array(n*4),old:new Float32Array(n*4),hip:[0,0,0],oldHip:[0,0,0],Q:body.inverse.map(qt),P:body.inverse.map(vec),
  mix:1,move:'',moveAt:0,travel:0,head:new T.Object3D(),gaze:0,nod:0});
 if(job==='guest'){
  g.fork=group(form);g.fork.visible=false;
  const steel=finishMaterial(0xd7d3c9);
  for(const [x,z,w,h,d] of [[0,.03,.012,.004,.13],[0,.1,.024,.004,.03],[-.009,.13,.004,.003,.045],[0,.13,.004,.003,.045],[.009,.13,.004,.003,.045]]){
   const o=new T.Mesh(cube,steel);o.position.set(x,0,z);o.scale.set(w,h,d);g.fork.add(o);
  }
  g.morsel=box(g.fork,0xa8622c,0,.01,.14,.028,.02,.028,ball);
  g.book=group(form);
  for(const j of [-1,1]){
   box(g.book,0x4a1a17,j*.1,0,0,.2,.29,.008).rotation.y=j*.22;
   box(g.book,0xf6eedc,j*.1,0,-.007,.19,.275,.003).rotation.y=j*.22;
   for(let i=0;i<7;i++)box(g.book,0x50453c,j*.1,.095-i*.03,-.01,i%3?.1:.13,.005,.001).rotation.y=j*.22;
  }
 }else{
  g.tray=group(form);g.tray.food=group(g.tray);g.tray.food.scale.setScalar(1/TALL);
  box(g.tray,0x2b2320,0,0,0,.42,.014,.42,round);box(g.tray,0x51463e,0,.008,0,.39,.004,.39,round);
  if(job==='cook'){
   g.tool=group(form);
   box(g.tool,0xd7d3c9,0,0,.13,.003,.042,.17);box(g.tool,0x1d1a19,0,.006,0,.018,.028,.1);
  }
 }
 return g;
}
/* World rotations and places of every joint, within the figure. */
function settle3(g){
 const {body,rot,Q,P}=g;
 for(let j=0;j<Q.length;j++){
  const u=body.up[j];Q[j].fromArray(rot,j*4);
  if(u<0)P[j].fromArray(g.hip);
  else{P[j].fromArray(body.offset,j*3).applyQuaternion(Q[u]).add(P[u]);Q[j].premultiply(Q[u])}
 }
}
function below(g,root){                          // the joints hanging from one that has just been turned
 const {body,rot,Q,P}=g,moved=new Set([root]);
 for(let j=root+1;j<Q.length;j++){
  const u=body.up[j];if(!moved.has(u))continue;
  moved.add(j);P[j].fromArray(body.offset,j*3).applyQuaternion(Q[u]).add(P[u]);
  Q[j].fromArray(rot,j*4).premultiply(Q[u]);
 }
}
function turnBy(g,j,x,y,z){                      // around the figure's own axes
 _q.setFromEuler(new T.Euler(x,y,z,'YXZ'));g.Q[j].premultiply(_q);
 const q=g.Q[j].clone();below(g,j);g.Q[j].copy(q);
}
/* Put a wrist somewhere. `amount` blends from the recorded pose. */
/* Close the fingers of one hand around something. */
function grip(g,side,amount){
 const {Q,P}=g,wrist=J[side+' Hand'];
 for(let k=wrist+1;k<Q.length;k++){
  if(!joints[k].startsWith(side+' Finger'))continue;
  const u=g.body.up[k],thumb=joints[k].startsWith(side+' Finger0');
  P[k].fromArray(g.body.offset,k*3).applyQuaternion(Q[u]).add(P[u]);
  Q[k].fromArray(g.rot,k*4).multiply(_q.setFromAxisAngle(_v.set(0,0,1),amount*(thumb?.35:1.05))).premultiply(Q[u]);
 }
}
function reachTo(g,side,x,y,z,amount=1,palm=null){
 const {Q,P}=g,a=J[side+' UpperArm'],b=J[side+' Forearm'],c=J[side+' Hand'],s=side==='L'?1:-1;
 const goal=_v.set(x,y,z).lerp(P[c],1-amount).clone(),l1=P[a].distanceTo(P[b]),l2=P[b].distanceTo(P[c]);
 const line=goal.clone().sub(P[a]),d=Math.min(l1+l2-.004,Math.max(.12,line.length()));line.normalize();
 const pole=_v2.set(s*.55,-1,-.35);pole.addScaledVector(line,-pole.dot(line)).normalize();
 const along=(l1*l1-l2*l2+d*d)/(2*d),out=Math.sqrt(Math.max(0,l1*l1-along*along));
 const elbow=P[a].clone().addScaledVector(line,along).addScaledVector(pole,out),wrist=P[a].clone().addScaledVector(line,d);
 _q.setFromUnitVectors(P[b].clone().sub(P[a]).normalize(),elbow.clone().sub(P[a]).normalize());Q[a].premultiply(_q);
 const fore=P[c].clone().sub(P[b]).normalize();
 _q2.setFromUnitVectors(fore,wrist.clone().sub(elbow).normalize());Q[b].premultiply(_q2);P[b].copy(elbow);
 Q[c].premultiply(_q2);P[c].copy(wrist);
 if(palm)Q[c].slerp(palm,amount);
 for(let k=c+1;k<Q.length;k++){                  // fingers follow the hand
  if(!joints[k].startsWith(side+' Finger'))continue;
  const u=g.body.up[k];P[k].fromArray(g.body.offset,k*3).applyQuaternion(Q[u]).add(P[u]);Q[k].fromArray(g.rot,k*4).premultiply(Q[u]);
 }
}
function finishPose(g){
 const out=g.rig.boneMatrices;
 for(let j=0;j<g.Q.length;j++){_m.compose(g.P[j],g.Q[j],_one).multiply(g.body.inverse[j]);_m.toArray(out,j*16)}
 g.dirty=true;
}
let lifeClock=0;                                   // seconds of movement, never more than twice real speed
function livePose(g,a,s){
 const t=lifeClock+g.offset,{seated,walking,reading,serving,carrying,chopping,working,moved}=s;
 const reacting=seated&&a.reactUntil>(sim?.minute??0)?a.reaction:null,upset=['angry','upset','impatient'].includes(a.mood);
 const turn=Math.sin(lifeClock*.37+(a.id?visualSeed(String(a.id))%7:0)),speaking=seated&&!reading&&!reacting&&turn*(g.seatSide||1)>.25;
 const eating=a.state==='eat'&&!reacting,near=inside||scale>1.5;
 const want=walking?'walk':seated?(reading?'sit2':speaking?'shrug':upset?'look':['sit','think','sit2','look'][Math.floor(t/11)%4==1&&!eating?1:g.id%2?0:2])
  :a.reactUntil>0&&a.reaction==='celebrate'?'clap':a.task!=null&&!chopping&&!working?'talk':['stand','wait'][Math.floor(t/17)%2];
 if(want!==g.move){
  g.old.set(g.rot);g.oldHip=g.hip.slice();g.mix=g.move?0:1;g.move=want;g.moveAt=lifeClock;
 }
 g.travel+=moved/TALL;
 const at=want==='walk'?g.travel/(g.body.female?1.51:1.41)*move(g.body,'walk').frames/cast.index.rate:want==='shrug'?t*.6:t;
 sample(g.body,want,at,g.rot,g.hip);
 if(g.mix<1){
  g.mix=Math.min(1,(lifeClock-g.moveAt)/.38);
  const k=g.mix*g.mix*(3-2*g.mix);
  for(let i=0;i<g.rot.length;i+=4){
   let dot=0,len=0;for(let c=0;c<4;c++)dot+=g.rot[i+c]*g.old[i+c];
   const o=dot<0?k-1:1-k;
   for(let c=0;c<4;c++){const v=g.rot[i+c]*k+g.old[i+c]*o;g.rot[i+c]=v;len+=v*v}
   len=1/Math.sqrt(len);for(let c=0;c<4;c++)g.rot[i+c]*=len;
  }
  for(let c=0;c<3;c++)g.hip[c]=g.hip[c]*k+g.oldHip[c]*(1-k);
 }
 settle3(g);
 const {P,Q}=g,ease=Math.min(1,.12+motionBlend*.3);
 // Look at whoever is at the table, or down at the menu, the plate or the board.
 g.gaze+=((g.head.rotation.y||0)-g.gaze)*ease;
 g.nod+=((reading?.34:chopping?.42:eating?.2:0)-g.nod)*ease;
 turnBy(g,J.Neck,g.nod*.4,g.gaze*.35,0);turnBy(g,J.Head,g.nod*.6,g.gaze*.5,0);
 g.head.rotation.y=0;
 if(near){
  const blink=(t%4.3)<.13||(t%7.9)<.12;
  if(speaking){Q[J.MJaw].premultiply(_q.setFromAxisAngle(_v.set(1,0,0).applyQuaternion(Q[J.Head]),0));}
  g.jaw=speaking?.07*Math.max(0,Math.sin(t*9)*Math.sin(t*5.3+1)):0;
  if(g.jaw)P[J.MJaw].y-=g.jaw*.16;
  if(blink){P[J.LEyeBlinkTop].y-=.0105;P[J.REyeBlinkTop].y-=.0105}
 }
 g.grip??=1;
 if(g.book){
  g.book.visible=reading;
  if(reading){
   g.book.position.set(0,1.02,.34);g.book.rotation.x=-.5;
   for(const [side,s] of [['L',1],['R',-1]])reachTo(g,side,s*.215,.98,.29,g.mix);
  }
 }
 if(g.tray){
  g.tray.visible=carrying;
  if(carrying){g.tray.position.set(0,1.06,.37);reachTo(g,'L',.2,1.0,.31,1);reachTo(g,'R',-.2,1.0,.31,1);grip(g,'L',.5);grip(g,'R',.5)}
 }
 if(g.tool)g.tool.visible=false;
 if(chopping){
  const beat=Math.max(0,Math.sin(t*8));
  reachTo(g,'L',.13,.97,.33,g.mix);reachTo(g,'R',-.1,1.0+.05*beat,.31,g.mix);
  grip(g,'R',1);g.tool.visible=true;g.tool.position.copy(P[J['R Hand']]).add(_v.set(.03,-.03,.06));g.tool.rotation.set(-.12+.3*beat,.25,0);
 }else if(working){
  const wipe=Math.sin(t*4);reachTo(g,'R',-.12+.12*wipe,.92,.42+.05*Math.cos(t*4),g.mix);
 }
 if(g.fork){
  g.fork.visible=eating;
  if(eating){
   const cycle=(t*.23)%1,bite=Math.sin(Math.PI*Math.min(1,cycle/.42))**2*(cycle<.42?1:0);
   const mouth=_v3.set(0,-.02,.135).applyQuaternion(Q[J.Head]).add(P[J.Head]).clone();
   const plate=new T.Vector3(-.06,.845,.4),tip=plate.lerp(mouth,bite),hand=tip.clone().add(_v.set(-.11-.02*bite,.03-.13*bite,-.13+.21*bite));     // beside the plate, then in front of the mouth
   reachTo(g,'R',hand.x,hand.y,hand.z,g.mix);
   grip(g,'R',1);
   const palm=P[J['R Hand']].clone().lerp(P[J['R Finger1']],1.05);
   g.fork.position.copy(palm);g.fork.quaternion.setFromUnitVectors(_v.set(0,0,1),tip.sub(palm).normalize());
   g.morsel.visible=cycle>.04&&cycle<.21;
  }
 }
 if(reacting==='celebrate'){const c=.03+.07*(1+Math.cos(t*9));reachTo(g,'L',c,1.12,.33);reachTo(g,'R',-c,1.12,.33)}
 else if(reacting==='check_watch'){reachTo(g,'L',.02,1.06,.3);turnBy(g,J.Head,.3,.1,0)}
 finishPose(g);
 const far=!near;g.levels[0].visible=!far;g.levels[1].visible=far;
}
if(cast){
 const drawn=person,{staff,guests}=cast.index,cooks=staff.slice(0,3),servers=staff.slice(3);
 const free=(list,n)=>{
  const seen=new Set(people.children.map(g=>g.body?.name));
  for(let i=0;i<list.length;i++){const name=list[(n+i)%list.length];if(!seen.has(name))return name}
  return list[n%list.length];
 };
 person=(c,chef=false,id=0,staffIndex=0,look=null)=>look||office==='Street'?drawn(c,chef,id,staffIndex,look):
  id?realPerson(free(guests,id-1),'guest'):realPerson(free(chef?cooks:servers,staffIndex),chef?'cook':'server');
}
