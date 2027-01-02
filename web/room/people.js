/* People: Microsoft Rocketbox characters (MIT) with recorded motion. tools/art/people.py makes web/room/people.bin.
   Without that file (tests, the layout sandbox, software graphics) everybody is drawn by person() in view.js instead. */
const cast=artFile('people-art');
let guestPerson=()=>null;
const MENU={cover:null};                     // the front of the menus, when the restaurant has a design of its own
const TALL=.665;                       // room units in a meter
const joints=cast?.index.joints||[],J=Object.fromEntries(joints.map((n,i)=>[n,i])),bodies=new Map(),moves={};
/* Light spreads a little through skin and hair, red furthest, so shade arrives softly. Eyes are wet. Hair fades out at the ends
   of its strands by covering part of a pixel, which needs the 4-sample picture real.js draws into. */
function lifelike(m,kind){
 const plain=m.onBeforeCompile,chunk=T.ShaderChunk,hair=kind==='hair';
 m.customProgramCacheKey=()=>'people-'+kind+(m.dye?'-dyed':'')+(m.short?'-short':'')+(m.scalp?'-scalp':'');
 m.onBeforeCompile=s=>{
  plain(s);
  const put=(a,b)=>{s.fragmentShader=s.fragmentShader.replace(a,b)};
  if(kind==='cloth'&&m.dye){
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 zone;varying vec2 vZone;').replace('#include <begin_vertex>','#include <begin_vertex>\nvZone=zone;');
   Object.assign(s.uniforms,{was:{value:m.dye.was},now:{value:m.dye.now}});
   put('#include <common>',`#include <common>
    varying vec2 vZone;uniform vec3 was[3],now[2];
    vec3 tint(vec3 c){return c/(c.r+c.g+c.b+.03);}
    float apart(vec3 a,vec3 b){a=abs(tint(a)-tint(b));return a.r+a.g+a.b;}
    float light(vec3 c){return dot(c,vec3(.25,.6,.15));}
    vec3 dyed(vec3 c,vec3 from,vec3 to,float here,float loose){
     float like=step(apart(from,was[2]),.16);loose=mix(loose,min(loose,.75),like);          // cloth near the color of skin: be strict
     float k=light(c)/light(from),same=(1.-smoothstep(.1*loose,.17*loose,apart(c,from)))*(1.-smoothstep(4.*loose*loose,7.*loose*loose,k));
     same*=mix(1.,smoothstep(.05,.1,apart(c,was[2])),step(.16,apart(from,was[2])));          // not their arms and knees
     same=max(same,loose>1.2?0.:smoothstep(.2,.28,apart(c,was[2]))*smoothstep(.07,.14,apart(c,vec3(1.)))*(1.-smoothstep(.3,.42,apart(c,from))));   // a print in another shade goes with the cloth
     same=max(same,1.-smoothstep(.012,.03,light(c)));                                       // deep folds have no color of their own
     return mix(c,to*clamp(pow(k,.75),.12,2.),same*smoothstep(.35,.6,here));
    }`);
   put('#include <map_fragment>',`#include <map_fragment>
    {vec3 c=diffuseColor.rgb;float on=vZone.x+vZone.y;
     bool hem=vZone.x>vZone.y||apart(c,was[0])<(apart(c,was[1])>.35?.3:.1)&&apart(c,was[1])>.14&&vZone.x>.02&&light(c)>.02;      // a top comes down over the hips
     diffuseColor.rgb=hem?dyed(c,was[0],now[0],on,1.):dyed(c,was[1],now[1],on,1.7);}`);
  }
  if(kind==='cloth'){put('#include <opaque_fragment>','if(!gl_FrontFacing)outgoingLight=max(outgoingLight,diffuseColor.rgb*.16);\n#include <opaque_fragment>');return}  // inside a collar is shade, not a hole
  if(m.scalp){                                                  // hair painted on the head takes the color of the rest
   Object.assign(s.uniforms,{scalp:{value:m.scalp},hairTint:{value:m.hairTint}});
   put('#include <common>','#include <common>\nuniform sampler2D scalp;uniform vec3 hairTint;');
   put('#include <roughnessmap_fragment>','diffuseColor.rgb*=mix(vec3(1.),hairTint,texture2D(scalp,vMapUv).g);\n#include <roughnessmap_fragment>');
  }
  put('#include <lights_physical_pars_fragment>',(hair?'vec3 strand;vec2 along;\n':'')+chunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
   (hair?`if(along.x>0.){                                              // the band of shine across combed hair, broken from strand to strand
     vec3 h=normalize(directLight.direction+geometryViewDir);float t=dot(normalize(strand+geometryNormal*along.y),h);
     float face=clamp(dot(geometryNormal,directLight.direction)*1.5+.2,0.,1.);
     reflectedLight.directSpecular+=directLight.color*face*along.x*(pow(max(0.,1.-t*t),60.)*.02+pow(max(0.,1.-t*t),12.)*material.diffuseColor*.2)*${m.short?'0.':'1.'};}
    `:'')+`vec3 through=${hair&&!m.short?'vec3(.4,.34,.3)':'vec3(.32,.12,.06)'};
    reflectedLight.directDiffuse+=clamp((dot(geometryNormal,directLight.direction)+through)/(1.+through),0.,1.)*directLight.color*BRDF_Lambert(material.diffuseColor);`));
  // Dark hair does not shine like wet skin: most of the gray veil comes off.
  put('#include <lights_physical_fragment>',(hair?`{vec3 down=(viewMatrix*vec4(0.,-1.,0.,0.)).xyz;strand=down-normal*dot(down,normal);float l=length(strand);strand/=max(l,.01);      // hair lies downhill; on the crown there is no downhill
    float lum=dot(diffuseColor.rgb,vec3(.3,.6,.1));along=vec2(smoothstep(.15,.6,l),(lum/(lum+.05)-.5)*.35);}
`:'')+'#include <lights_physical_fragment>\n{float dull='+(hair&&!m.short?'.3':'mix(.35,1.,smoothstep(.01,.06,dot(diffuseColor.rgb,vec3(.3,.6,.1))))')+';if(roughnessFactor>.2){material.specularColor*=dull;material.specularF90*=dull;}}');
  if(!hair){
   put('#include <map_fragment>',`#include <map_fragment>
    if(vMapUv.x<.14&&vMapUv.y<.4){float tooth=smoothstep(.09,.2,diffuseColor.g);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.77,.68)*min(1.,diffuseColor.g*3.2),tooth);}`);
   put('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nif(vMapUv.x>.205&&vMapUv.x<.35&&vMapUv.y<.155)roughnessFactor=.1;');return}
  put('#include <normal_fragment_begin>',chunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0'));       // both sides of a strip are the outside of the hair
  put('#include <alphatest_fragment>',`float blur=max(0.,log2(max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*1024.));
   diffuseColor.a*=1.+.22*blur;
   float cover=clamp((diffuseColor.a-.4)/max(fwidth(diffuseColor.a),.001)+.5,0.,1.);if(cover<.14)discard;`);
  put('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a=cover;');
 };
 return m;
}
/* A few bodies, many people: the same person's clothes in other colors. What somebody wears hangs on who they are, so a guest
   who comes back is the same guest. Small numbers are linear light. */
const ZONE_TOP=joints.map(n=>+/Spine|Clavicle|UpperArm|Forearm/.test(n)),ZONE_LEGS=joints.map(n=>+/Pelvis|Thigh|Calf/.test(n));
const TOPS=[0x74382f,0x33475f,0x515f45,0x94743d,0xbdb5a5,0x523a4a,0x45605f,0x85583f,0x7b848d,0x2f3136,0x8d6470,0x64708a],LEGS=[0x27334a,0x2c2c2f,0x665a45,0x475361,0x3b332c,0x515558];
/* Jackets worn with a shirt and tie come in the colors jackets come in. */
const SUITS=[0x26314a,0x3a3b40,0x4a3c30,0x4f5a66,0x3f4636,0x4c2b30];
/* The bones say where the hips are, but a jacket hangs below them. Every garment is cut as patches of its own, so a patch that is
   mostly on the chest is a top down to its hem, and one that never reaches the chest is trousers. */
function wholeGarments(zone,xyz,uv,index){
 const same=new Map(),own=[],top=[],legs=[],of=new Int32Array(zone.length/2).fill(-1),root=i=>{while(own[i]!==i)i=own[i]=own[own[i]];return i};
 for(const i of index)if(of[i]<0){
  const key=xyz[i*3]+','+xyz[i*3+1]+','+xyz[i*3+2]+','+uv[i*2]+','+uv[i*2+1];
  if(!same.has(key)){same.set(key,own.length);own.push(own.length)}
  of[i]=same.get(key);
 }
 for(let t=0;t<index.length;t+=3){own[root(of[index[t]])]=root(of[index[t+1]]);own[root(of[index[t+1]])]=root(of[index[t+2]])}
 for(let t=0;t<index.length;t+=3){
  const [a,b,c]=[index[t],index[t+1],index[t+2]],e=k=>[xyz[k*3]-xyz[a*3],xyz[k*3+1]-xyz[a*3+1],xyz[k*3+2]-xyz[a*3+2]],[x,y,z]=e(b),[u,v,w]=e(c);
  const size=Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u),r=root(of[a]);
  for(const k of [a,b,c]){top[r]=(top[r]||0)+size*zone[k*2];legs[r]=(legs[r]||0)+size*zone[k*2+1]}
 }
 for(let i=0;i<of.length;i++)if(of[i]>=0){
  const r=root(of[i]),share=top[r]/(top[r]+legs[r]||1),all=zone[i*2]+zone[i*2+1];
  if(share>.3){zone[i*2]=all;zone[i*2+1]=0}else if(share<.02){zone[i*2]=0;zone[i*2+1]=all}
 }
}
function dressed(body,look){
 if(look==null||!body.cloth)return null;
 const [top,legs,skin]=body.cloth,sum=c=>c[0]+c[1]+c[2],share=c=>c.map(v=>v/(sum(c)+.03)),a=share(top),b=share(legs),ratio=sum(top)/sum(legs);
 const suit=body.name.startsWith('Business_Male')||Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2])<.06&&ratio>.5&&ratio<2,pick=look%(TOPS.length+2);
 if(pick>=TOPS.length)return null;                 // some wear it as it came
 const bottom=(look>>>8)%LEGS.length,key=pick+'/'+(suit?'':bottom);
 if(body.coats.has(key))return body.coats.get(key);
 const plain=body.levels[0].mats[body.levels[0].coat],color=h=>new T.Color(h),vec3=a=>new T.Vector3(...a),as=c=>new T.Vector3(c.r,c.g,c.b);
 const coat=new T.MeshStandardMaterial({map:plain.map,normalMap:plain.normalMap,roughness:.82,metalness:0,side:T.DoubleSide});
 const bare=legs[1]/legs[0]<.5&&sum(legs)>.3;           // those are legs, not trousers: look for a blue nobody wears
 const upper=color(suit?SUITS[pick%SUITS.length]:TOPS[pick]);
 coat.dye={was:[vec3(top),vec3(bare?[0,0,9]:legs),vec3(skin)],now:[as(upper),as(suit?upper:color(LEGS[bottom]))]};
 plainCoats.add(steady(coat));lifelike(coat,'cloth');
 body.coats.set(key,coat);return coat;
}
/* Their hair too, as far as dye goes: about as light as it came, or darker. */
const HAIR=[[.3,.17,.08],[.11,.062,.032],[.13,.042,.017],[.04,.021,.011],[.014,.009,.007]];
const streaked=body=>body.name==='Business_Female_02';     // her light streaks would show in dark hair
function haired(body,look){
 if(look==null||!body.hair)return null;
 const pick=(look>>>14)%(HAIR.length+2),light=c=>c[0]*.3+c[1]*.6+c[2]*.1;
 if(pick>=HAIR.length||streaked(body)&&pick>2||light(HAIR[pick])>light(body.hair)*1.5||light(HAIR[pick])<light(body.hair)*.14)return null;      // fair hair is too near skin to go black
 if(body.dyes.has(pick))return body.dyes.get(pick);
 const tint=new T.Color(...HAIR[pick].map((v,i)=>Math.min(2,v/body.hair[i]))),out={};
 for(const part of ['head','opacity']){
  const was=body.looks[part];if(!was)continue;
  const m=out[part]=new T.MeshStandardMaterial({map:was.map,normalMap:was.normalMap,roughness:was.roughness,metalness:0,side:was.side,alphaTest:was.alphaTest,alphaToCoverage:was.alphaToCoverage});
  plainCoats.add(steady(m));m.short=was.short;
  if(part==='head'){m.scalp=body.scalp;m.hairTint=tint}else m.color.copy(tint);
  lifelike(m,part==='head'?'skin':'hair');
 }
 body.dyes.set(pick,out);return out;
}
function bodyOf(name){
 if(bodies.has(name))return bodies.get(name);
 const who=cast.index.people[name],get=cast.get,n=joints.length;
 const map=k=>who.art[k]&&picture(get(who.art[k]),!k.endsWith('-n'));
 const looks={};
 for(const part of Object.keys(who.levels[0].parts)){
  const hair=part==='opacity',cut=hair||part==='glasses';
  looks[part]=new T.MeshStandardMaterial({map:map(part),normalMap:map(part+'-n')||null,roughness:part==='head'?.5:hair&&who.short?.5:cut?.62:.82,metalness:0,
   ...(cut?{side:T.DoubleSide,alphaTest:.42,alphaToCoverage:hair}:part==='body'||part==='shirt'?{side:T.DoubleSide}:{})});      // a collar has an inside
  plainCoats.add(steady(looks[part]));
  looks[part].short=hair&&!!who.short;                 // short hair lies on the scalp and is lit like it
  if(part!=='glasses')lifelike(looks[part],hair?'hair':part==='head'?'skin':'cloth');
 }
 const levels=who.levels.map(l=>{
  const g=new T.BufferGeometry(),f=(a,by)=>Float32Array.from(a,v=>v/by);
  g.setAttribute('position',new T.BufferAttribute(f(get(l.xyz,Int16Array),10000),3));
  g.setAttribute('normal',new T.BufferAttribute(f(get(l.nrm,Int8Array),127),3));
  g.setAttribute('uv',new T.BufferAttribute(f(get(l.uv,Int16Array),16384),2));
  g.setAttribute('skinIndex',new T.BufferAttribute(new Uint16Array(get(l.joint)),4));
  const joint=get(l.joint),weight=get(l.weight),zone=new Float32Array(l.n*2);
  for(let i=0;i<l.n*4;i++){zone[(i>>2)*2]+=ZONE_TOP[joint[i]]*weight[i]/255;zone[(i>>2)*2+1]+=ZONE_LEGS[joint[i]]*weight[i]/255}
  if(l.parts.body)wholeGarments(zone,get(l.xyz,Int16Array),get(l.uv,Int16Array),get(l.parts.body,Uint16Array));
  g.setAttribute('zone',new T.BufferAttribute(zone,2));
  g.setAttribute('skinWeight',new T.BufferAttribute(get(l.weight),4,true));
  const parts=Object.entries(l.parts).map(([k,at])=>[k,get(at,Uint16Array)]);
  const all=new Uint16Array(parts.reduce((s,[,a])=>s+a.length,0));let at=0;
  parts.forEach(([,a],i)=>{all.set(a,at);g.addGroup(at,a.length,i);at+=a.length});
  g.setIndex(new T.BufferAttribute(all,1));
  return {g,mats:parts.map(([k])=>looks[k]),coat:parts.findIndex(([k])=>k==='body')};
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
 const body={name,cloth:who.cloth,coats:new Map(),looks,hair:who.hair,scalp:who.art.scalp&&picture(get(who.art.scalp),false),dyes:new Map(),level:new T.Quaternion().fromArray(rot,J.Head*4).invert(),up:who.up,levels,offset,own,inverse,hips:pos[1],female:/Female/.test(name)};
 bodies.set(name,body);return body;
}
function move(body,name){
 const key=(body.female?'f_':'m_')+name;
 return moves[key]??=(m=>({frames:m.frames,rot:cast.get(m.rot,Int16Array),hip:cast.get(m.hip,Float32Array)}))(cast.index.moves[key]);
}
function sample(body,name,time,rot,hip){
 const m=move(body,name),n=m.rot.length/4/m.frames,x=((time*cast.index.rate)%m.frames+m.frames)%m.frames,a=Math.floor(x),b=(a+1)%m.frames,t=x-a;
 for(let j=0;j<joints.length;j++){
  let i=j*4;
  if(j>=n||j===J.MJaw||j===J.LEyeBlinkTop||j===J.REyeBlinkTop){for(let k=0;k<4;k++)rot[i+k]=body.own[i+k];continue}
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
function realPerson(name,job,look){
 const g=group(people),body=bodyOf(name),n=joints.length;
 g.real=true;g.regular=name.startsWith('Regular');g.closed=cast.index.closed?.includes(name);g.offset=visualSeed(name)%97+g.id*1.7;g.userData.lift=0;
 g.shadow=new T.Object3D();
 const form=g.form=group(g);form.scale.setScalar(TALL);
 g.rig=new T.Skeleton(body.inverse.map(()=>new T.Bone()),body.inverse);
 g.rig.update=()=>{if(g.rig.boneTexture&&g.dirty){g.rig.boneTexture.needsUpdate=true;g.dirty=false}};
 const coat=dressed(body,look),dye=haired(body,look);
 g.levels=body.levels.map(l=>{
  const m=new T.SkinnedMesh(l.g,coat||dye?l.mats.map((x,i)=>i===l.coat?coat||x:dye&&(x===body.looks.head?dye.head:x===body.looks.opacity?dye.opacity:x)||x):l.mats);m.bindMode='detached';m.bind(g.rig,new T.Matrix4());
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
  if(MENU.cover)for(const j of [-1,1]){const c=new T.Mesh(new T.PlaneGeometry(.196,.286),new T.MeshStandardMaterial({map:MENU.cover,roughness:.7}));c.position.set(j*.1,0,.0062);c.rotation.y=j*.22;g.book.add(c)}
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
/* A face: how somebody feels, whether they are talking or chewing, where they look, and blinks. Distances are meters from rest. */
const FEELING={delighted:{joy:.95,lift:.3},content:{joy:.5},angry:{cross:1},upset:{cross:.6,sad:.35},impatient:{cross:.5},disappointed:{sad:.9}};
const swing=x=>{const v=Math.sin(x*12.9898)*43758.5453;return v-Math.floor(v)};          // a steady random number for each whole x
function express(g,mood,{t,talk,chew,bite,down,ease}){
 const {P,Q}=g,face=g.face??={joy:.2,cross:0,sad:0,lift:0,open:0,wide:0,yaw:0,pitch:0};
 const tilt=_fq.copy(Q[J.Head]).multiply(g.body.level),back=_fq2.copy(tilt).invert();       // the head's turn from looking straight ahead
 const shift=(name,x,y,z=0)=>P[J[name]].add(_fv.set(x,y,z).applyQuaternion(tilt));
 const both=(name,x,y,z=0)=>{shift('L'+name,x,y,z);shift('R'+name,-x,y,z)};
 const turn=(name,x,y)=>{_fe.set(x,y,0,'YXZ');Q[J[name]].premultiply(back).premultiply(_fq3.setFromEuler(_fe)).premultiply(tilt)};
 const to=(k,v,e=ease)=>face[k]+=(v-face[k])*e,now=FEELING[mood]||{};
 const passing=Math.max(0,Math.sin(t*.43)*Math.sin(t*.171+g.offset))*(now.cross||now.sad?0:.45);      // a smile that comes and goes
 to('joy',g.closed&&!now.cross&&!now.sad?.72:(g.regular&&now.joy?1.05:now.joy??(now.cross||now.sad?0:g.regular?.8:.24))+passing,ease*.5);to('cross',now.cross||0,ease*.5);to('sad',now.sad||0,ease*.5);
 const beat=Math.floor(t*7.5),mid=t*7.5-beat;                                              // talking: a new mouth shape about seven times a second
 const shape=k=>T.MathUtils.lerp(swing(beat+k),swing(beat+1+k),mid*mid*(3-2*mid)),phrase=Math.sin(t*1.1+g.offset)>-.75?1:0;
 to('open',talk?phrase*Math.max(0,shape(0)*1.25-.2):bite,.6);to('wide',talk?phrase*(shape(40)*2-1):0,.5);
 to('lift',(now.lift||0)+(talk?phrase*.7*Math.max(0,Math.sin(t*1.7+g.offset)):0));
 const spot=Math.floor(t*.8),drift=down?.4:1;                                              // eyes jump from place to place, they do not slide
 to('yaw',(swing(spot+g.offset)-.5)*.34*drift,.55);to('pitch',down+(swing(spot+g.offset+9)-.5)*.1*drift,.45);
 const grind=chew?Math.sin(t*8.4):0,{joy,cross,sad,lift,open,wide}=face;
 const grin=talk||bite||chew?0:Math.min(1,Math.max(0,joy-.72)*3);                   // a broad smile parts the lips
 const jaw=open*.17+grin*.034+(chew?.028*(1+grind):0);
 if(jaw>.001){turn('MJaw',jaw,chew?grind*.02:0);below(g,J.MJaw)}
 if(chew){const close=.0016*(1+grind);shift('MBottomLip',0,close);both('MouthBottom',0,close)}   // lips stay together over the food
 both('MouthCorner',.0055*joy+.003*wide-.002*cross+.0012*grind*chew,.0068*joy-.0035*cross-.0055*sad-.003*open,-.0035*joy);
 both('Upperlip',.001*joy,.0012*joy+.0012*open+.0026*grin,-.0012*joy);both('Caninus',.0015*joy,.0028*joy,0);
 if(grin)both('MouthCorner',.0042*grin,.0036*grin,-.002*grin);
 both('Cheek',.001*joy,.0045*joy,.0022*joy);
 both('InnerEyebrow',-.0028*cross-.001*sad,-.0048*cross+.005*sad+.005*lift,.001*cross);
 both('OuterEyebrow',0,.0015*cross-.002*sad+.0045*lift);shift('MMiddleEyebrow',0,-.0035*cross+.002*sad+.003*lift);
 for(const s of 'LR')turn(s+'Eye',face.pitch,face.yaw);
 const a=(t%4.3)/.17,b=(t%7.9)/.16,wink=Math.max(a<1?Math.sin(Math.PI*a):0,b<1?Math.sin(Math.PI*b):0);
 const lid=Math.max(wink,Math.min(.55,Math.max(0,face.pitch)*1.1+.06+.14*cross+.1*sad)-.12*lift);
 both('EyeBlinkTop',0,-.0125*lid,.0022*Math.sin(Math.PI*Math.min(1,lid)));both('EyeBlinkBottom',0,.0018*joy+.0018*wink);
}
const _fq=qt(),_fq2=qt(),_fq3=qt(),_fv=vec(),_fe=new T.Euler();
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
 const cycle=(t*.23)%1;
 if(near){
  express(g,reacting==='celebrate'?'delighted':reacting?'impatient':a.mood||(serving||!seated&&g.book==null&&!chopping&&!working?'content':''),
   {t,talk:!reacting&&(speaking||want==='talk'),chew:eating&&cycle>.25&&cycle<.94?1:0,bite:eating?Math.max(0,1-Math.abs(cycle-.19)/.06):0,
    down:reading?.34:chopping?.3:eating&&(cycle<.1||cycle>.32&&cycle<.6)?.3:0,ease});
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
   const bite=Math.sin(Math.PI*Math.min(1,cycle/.42))**2*(cycle<.42?1:0);
   const mouth=_v3.set(0,.022,.14).applyQuaternion(_fq.copy(Q[J.Head]).multiply(g.body.level)).add(P[J.Head]).clone();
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
 const away=inside?Math.hypot(g.position.x-eye.position.x,g.position.z-eye.position.z):0;
 g.distant=away>(g.distant?6.5:7.5);                        // across a big room the simpler body does
 const far=(!near||g.distant)&&g.levels.length>1;g.levels[0].visible=!far;if(g.levels[1])g.levels[1].visible=far;      // the three couples are always drawn in full
}
if(cast){
 const drawn=person,{staff,guests}=cast.index,cooks=staff.slice(0,3),servers=staff.slice(3);
 const free=(list,n)=>{
  const seen=new Set(people.children.map(g=>g.body?.name));
  for(let i=0;i<list.length;i++){const name=list[(n+i)%list.length];if(!seen.has(name))return name}
  return list[n%list.length];
 };
 /* The three couples in the guest book (FAMILY in web/core/guests.js) always look like themselves. */
 const pairs=cast.index.pairs||{};
 /* Everybody else is one of a few bodies in clothes of their own color, chosen by who they are (`look` in the rules), so a guest
    who comes back looks the same. Whoever gave the name is a man or a woman as the name says. */
 const women=guests.filter(n=>n.includes('Female')),men=guests.filter(n=>!n.includes('Female'));
 const seat=seatGuests;
 seatGuests=(p,i)=>{
  const two=p.count===2&&pairs[p.knownId];
  if(two)return two.map(n=>realPerson(n,'guest'));
  if(!p.look)return seat(p,i);
  const here=new Set();
  return Array.from({length:p.count},(_,n)=>guestAs(p.look,p.row*2+n,p.kind,here));
 };
 guestPerson=look=>guestAs(look,0,null,new Set());
 function guestAs(look,k,kind,here){
  const mix=x=>{x=Math.imul(x^x>>>15,0x2c1b3c6d);x=Math.imul(x^x>>>12,0x297a2d39);return (x^x>>>15)>>>0},base=mix(visualSeed(look.key)),body=look.body;
   const from=!k&&body?body==='woman'?women:men:k===1&&body&&kind==='RomanticCouple'?body==='woman'?men:women:guests;
   let i=base+k*5,name;do name=from[i++%from.length];while(here.has(name));      // never twins at one table
   here.add(name);return realPerson(name,'guest',mix(base+k*977)>>>4);
 }
 const sexOf=n=>n.includes('Female')?'woman':'man';
 /* body: 'man' or 'woman' when it is known. others: those still to be drawn, so somebody nobody has described does not take the only one who fits. */
 person=(c,chef=false,id=0,staffIndex=0,look=null,body=null,others=[])=>{if(look||office==='Street')return drawn(c,chef,id,staffIndex,look);
  if(id){return realPerson(free(guests,id-1),'guest')}
  const job=chef?'cook':'server',list=chef?cooks:servers,seen=new Set(people.children.map(g=>g.body?.name));
  const fits=list.filter(n=>body?sexOf(n)===body:!others.includes(sexOf(n))),spare=fits.filter(n=>!seen.has(n));
  if(spare.length)return realPerson(spare[staffIndex%spare.length],job);
  if(body){                                                // nobody in uniform is left: somebody else, in a pale shirt, and never a twin
   const more=(body==='woman'?women:men).filter(n=>!n.startsWith('Business')&&!seen.has(n));
   if(more.length)return realPerson(more[staffIndex%more.length],job,4);
  }
  return realPerson(free(list,staffIndex),job)};
}
