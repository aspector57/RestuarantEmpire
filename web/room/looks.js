/* LOOKS -- what somebody wears beyond the body they were given: the owner the player made, and a restaurant's aprons.
   Only ids and numbers come in (see core/brand.js); the pictures are made here. Load after people.js.

     ownerPerson(owner, job)     the figure, in the room
     portrait({ guest | owner | staff })   a square picture of a face, or null without the character file
     wearApron(figure, color, mark)        cloth cut from the front of whatever they are wearing, so it bends with them */
const TONES=['#f0c9ae','#e0ad8c','#cf9a6c','#b97f57','#9a6340','#83502f','#694029','#523122'];
const APRONS=['#1f4a37','#8e2f2a','#24344d','#2a2b2e','#a8741c','#e9dfc8','#5a4636','#6c7f5a'];
const SHIRTS=['#d9cdb4','#8a969f','#33475f','#74382f','#515f45','#2f3136','#8d6470','#94743d'];
const HAIRS=[['#8c5a32','Light brown'],['#4a3020','Brown'],['#5a2c18','Auburn'],['#2a1b12','Dark brown'],['#15110f','Black']];
let ownerPerson=()=>null,portrait=()=>null,wearApron=()=>{},bodyFits=()=>true,dressStaff=(a,make)=>make();
if(cast){
 /* ---- an apron: the same mesh again, a little further out, cut to an apron's outline where the body stands still ---- */
 /* ---- aprons: a sheet of cloth hung in front of whatever somebody wears, with the straps and the tie drawn onto their own clothes ---- */
 const ARM=joints.map(n=>/UpperArm|Forearm|Hand|Finger/.test(n)),UP=joints.map(n=>/Head|Eye|Lid|Lip|Jaw|Brow|Mouth|Cheek|Tongue|Nose/i.test(n));
 const sheets=new Map(),cloths=new Map();
 const measures=(body,cut)=>{const at=j=>new T.Vector3().setFromMatrixPosition(body.inverse[J[j]].clone().invert()),neck=at('Neck').y,hips=at('Pelvis').y;return {top:cut==='waist'?hips+.11:neck-.13,tie:hips+.1,low:hips-.33,wide:Math.abs(at('L UpperArm').x-at('R UpperArm').x)/2}};
 const mostly=(g,i,which)=>{let w=0;for(let k=0;k<4;k++)if(which[g.attributes.skinIndex.array[i*4+k]])w+=g.attributes.skinWeight.getComponent(i,k);return w};
 function sheet(body,cut){
  const key=body.name+cut;if(sheets.has(key))return sheets.get(key);
  const {top,tie,low,wide}=measures(body,cut),g=body.levels[0].g,pos=g.attributes.position,pts=[];
  for(let i=0;i<pos.count;i++){const y=pos.getY(i);if(y>low-.06&&y<top+.06&&pos.getZ(i)>-.09&&mostly(g,i,ARM)<.3&&mostly(g,i,UP)<.3)pts.push(i)}
  const C=18,R=30,z=[],xs=[],ys=[],bones=[];
  for(let r=0;r<=R;r++){
   const y=top+(low-top)*r/R,up=Math.max(0,Math.min(1,(y-tie)/(top-tie||1))),half=y>tie?wide*(.96-.42*Math.pow(up,.55)):wide*(1.0+.1*(tie-y)/(tie-low)),row=[];
   for(let c=0;c<=C;c++){
    const x=(c/C*2-1)*half;let best=-1,near=9,who=pts[0];
    for(const i of pts){const dx=pos.getX(i)-x,dy=pos.getY(i)-y,d=dx*dx+dy*dy;if(d<.0009&&pos.getZ(i)>best)best=pos.getZ(i);const e=d+(pos.getZ(i)<0?.02:0);if(e<near){near=e;who=i}}
    xs.push(x);ys.push(y);row.push(best>-1?best:null);
    const w=new Map();for(let k=0;k<4;k++){const j=g.attributes.skinIndex.array[who*4+k],v=g.attributes.skinWeight.getComponent(who,k);if(v&&!ARM[j])w.set(j,(w.get(j)||0)+v)}bones.push(w);
   }
   for(let c=0;c<=C;c++)if(row[c]==null)row[c]=(row[c<C/2?row.findIndex(v=>v!=null):row.findLastIndex(v=>v!=null)]??0)-.02;
   // pulled taut from side to side: no cloth falls into the gap of an open jacket or between two legs
   for(let a=0;a<=C;a++)for(let b=a+2;b<=C;b++)for(let c=a+1;c<b;c++){const t=(c-a)/(b-a),v=row[a]*(1-t)+row[b]*t;if(v>row[c])row[c]=v}
   z.push(...row);
  }
  const W=C+1,soft=z.slice();                                 // and hangs straight down, without following every fold
  for(let pass=0;pass<3;pass++){const was=soft.slice();for(let r=0;r<=R;r++)for(let c=0;c<=C;c++){const at=k=>was[Math.max(0,Math.min(R,k))*W+c];soft[r*W+c]=Math.max(z[r*W+c],(at(r-2)+at(r-1)+at(r)*2+at(r+1)+at(r+2))/6)}}
  const P3=new Float32Array(W*(R+1)*3),uv=new Float32Array(W*(R+1)*2),si=new Uint16Array(W*(R+1)*4),sw=new Float32Array(W*(R+1)*4),index=[];
  for(let r=0;r<=R;r++)for(let c=0;c<=C;c++){
   const i=r*W+c,sum=new Map();P3.set([xs[i],ys[i],soft[i]+.021],i*3);uv.set([c/C,1-r/R],i*2);
   for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const o=bones[Math.max(0,Math.min(R,r+a))*W+Math.max(0,Math.min(C,c+b))];for(const [j,v] of o)sum.set(j,(sum.get(j)||0)+v)}
   // below the hips it goes with the thighs, whatever the hem of a jacket does
   const legs=Math.min(1,Math.max(0,(tie-.02-ys[i])/.14));if(legs){
    let all=0;for(const v of sum.values())all+=v;for(const [j,v] of sum)sum.set(j,v/all*(1-legs));
    const left=body.inverse[J['L Thigh']].clone().invert().elements[12]>0?1:-1,side=Math.min(1,Math.max(0,.5+left*xs[i]/(wide*.9)));
    for(const [n,v] of [['L Thigh',side],['R Thigh',1-side]])sum.set(J[n],(sum.get(J[n])||0)+v*legs);
   }
   const four=[...sum].sort((p,q)=>q[1]-p[1]).slice(0,4),all=four.reduce((n,p)=>n+p[1],0);four.forEach(([j,v],k)=>{si[i*4+k]=j;sw[i*4+k]=v/all});
   if(r<R&&c<C)index.push(i,i+W,i+1,i+1,i+W,i+W+1);
  }
  const out=new T.BufferGeometry();out.setAttribute('position',new T.BufferAttribute(P3,3));out.setAttribute('uv',new T.BufferAttribute(uv,2));out.setAttribute('skinIndex',new T.BufferAttribute(si,4));out.setAttribute('skinWeight',new T.BufferAttribute(sw,4));out.setIndex(index);out.computeVertexNormals();
  sheets.set(key,out);return out;
 }
 function apronCloth(color,mark,cut){
  const key='sheet'+color+cut+(mark?.uuid||'');if(cloths.has(key))return cloths.get(key);
  const c=document.createElement('canvas');c.width=512;c.height=768;const x=c.getContext('2d'),waist=cut==='waist';
  x.fillStyle=color;x.fillRect(0,0,512,768);for(let i=0;i<768;i+=3){x.fillStyle=i%2?'#00000012':'#ffffff0d';x.fillRect(0,i,512,1.4)}for(let i=0;i<512;i+=3){x.fillStyle=i%2?'#0000000c':'#ffffff0a';x.fillRect(i,0,1.4,768)}
  x.strokeStyle='#0000003a';x.lineWidth=2.5;x.strokeRect(12,12,488,744);
  const y0=waist?60:410;x.strokeStyle='#00000045';x.lineWidth=3;x.strokeRect(150,y0+40,212,190);x.beginPath();x.moveTo(256,y0+40);x.lineTo(256,y0+230);x.moveTo(150,y0+58);x.lineTo(362,y0+58);x.stroke();
  if(mark)waist?x.drawImage(mark.image,372,110,110,140):x.drawImage(mark.image,104,64,304,138);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const m=new T.MeshStandardMaterial({map,color:0xd2d2d2,roughness:.92,side:T.DoubleSide});
  // it is always in front of the clothes it hangs on, however they move: as deep as if it were eight centimeters nearer
  m.customProgramCacheKey=()=>'apron-sheet';m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n{vec4 near=projectionMatrix*(mvPosition+vec4(0.,0.,.085,0.));gl_Position.z=near.z/near.w*gl_Position.w;}')};
  plainCoats.add(m);cloths.set(key,m);return m;
 }
 function straps(body,color,cut){
  const key='tie'+body.name+color+cut;if(cloths.has(key))return cloths.get(key);
  const {top,tie,wide}=measures(body,cut),m=new T.MeshStandardMaterial({color:0xffffff,roughness:.9,side:T.DoubleSide});
  m.customProgramCacheKey=()=>'apron-tie';
  m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{cutAt:{value:new T.Vector4(top,tie,wide,cut==='waist'?0:1)},dyeTo:{value:new T.Color(color)}});
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRest=position;transformed+=normal*.009;');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRest;uniform vec4 cutAt;uniform vec3 dyeTo;').replace('#include <map_fragment>',`#include <map_fragment>
     float y=vRest.y;bool strap=cutAt.w>.5&&y>=(vRest.z<0.?cutAt.y:cutAt.x-.03)&&abs(abs(vRest.x)-cutAt.z*.46)<.014,band=abs(y-cutAt.y)<.017;
     if(!(strap||band))discard;diffuseColor.rgb=strap?vec3(.11,.045,.02):dyeTo*.62;`);
  };
  plainCoats.add(m);cloths.set(key,m);return m;
 }
 wearApron=(g,color,mark,cut='bib')=>{
  for(const a of g.aprons||[])a.removeFromParent();
  g.aprons=[];if(!color)return;
  const hang=(l,geometry,material)=>{const m=new T.SkinnedMesh(geometry,material);m.bindMode='detached';m.bind(g.rig,new T.Matrix4());m.frustumCulled=false;m.castShadow=m.receiveShadow=true;l.add(m);g.aprons.push(m)};
  g.levels.forEach((l,n)=>{
   const coat=g.body.levels[n],group0=coat.g.groups[coat.coat];if(!group0)return;
   coat.torso??=(()=>{                                         // the clothes without their sleeves
    const a=new T.BufferGeometry(),from=coat.g.index.array.slice(group0.start,group0.start+group0.count),keep=[];for(const k of ['position','normal','uv','skinIndex','skinWeight'])a.setAttribute(k,coat.g.attributes[k]);
    for(let i=0;i<from.length;i+=3)if([0,1,2].every(k=>mostly(coat.g,from[i+k],ARM)<.5))keep.push(from[i],from[i+1],from[i+2]);a.setIndex(keep);return a})();
   hang(l,coat.torso,straps(g.body,color,cut));hang(l,sheet(g.body,cut),apronCloth(color,mark,cut));
  });
 };
 /* ---- skin: how far the tone asked for is from the tone the picture was taken with ---- */
 const toned=new Map();
 function toneOf(body,was,tone,part){
  const key=was.uuid+tone;if(toned.has(key))return toned.get(key);
  const from=new T.Vector3(...body.cloth[2]),c=new T.Color(TONES[tone]),to=new T.Vector3(c.r/from.x,c.g/from.y,c.b/from.z);
  const m=new T.MeshStandardMaterial({map:was.map,normalMap:was.normalMap,roughness:was.roughness,metalness:0,side:was.side,alphaTest:was.alphaTest,alphaToCoverage:was.alphaToCoverage});
  for(const k of ['short','scalp','hairTint','dye'])if(was[k])m[k]=was[k];
  plainCoats.add(steady(m));lifelike(m,part==='head'?'skin':'cloth');
  const plain=m.onBeforeCompile,name=m.customProgramCacheKey();m.customProgramCacheKey=()=>name+'-toned';
  m.onBeforeCompile=s=>{
   plain(s);Object.assign(s.uniforms,{skinWas:{value:from},skinBy:{value:to}});
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 skinWas,skinBy;').replace('#include <map_fragment>',`#include <map_fragment>
    {vec3 k=diffuseColor.rgb;float a=k.r+k.g+k.b+.02,b=skinWas.r+skinWas.g+skinWas.b+.02,off=abs(k.r/a-skinWas.r/b)+abs(k.g/a-skinWas.g/b)+abs(k.b/a-skinWas.b/b);
     float like=(1.-smoothstep(${part==='head'?'.26,.46':'.1,.2'},off))*smoothstep(.004,.03,a/b*.1);${part==='head'?'if(vMapUv.x<.35&&vMapUv.y<.16||vMapUv.x<.14&&vMapUv.y<.4){like=0.;if(vMapUv.y<.16)diffuseColor.rgb*=mix(1.,.62,clamp(1.-skinBy.g*1.3,0.,1.));}':''}
     diffuseColor.rgb*=mix(vec3(1.),skinBy,like);}`);
  };
  toned.set(key,m);return m;
 }
 const BUILDS=[.93,1,1.075];
 const known=new Set(cast.index.guests);
 bodyFits=o=>known.has(o?.person);
 ownerPerson=(o,job='cook',mark=null)=>{
  const name=known.has(o.person)?o.person:cast.index.guests[0],g=realPerson(name,job,null),b=g.body;
  // the same two dyes everybody else can wear, chosen instead of drawn by lot
  const coat=o.shirt==null?null:shirted(b,SHIRTS[o.shirt]),dye=o.hair==null?null:haired(b,o.hair<<14);
  g.levels.forEach((l,i)=>{
   const list=b.levels[i].mats.map((m,k)=>k===b.levels[i].coat?coat||m:dye&&m===b.looks.head?dye.head||m:dye&&m===b.looks.opacity?dye.opacity||m:m);
   l.material=o.skin==null?list:list.map((m,k)=>{const was=b.levels[i].mats[k],part=was===b.looks.head?'head':k===b.levels[i].coat?'body':null;return part?toneOf(b,m,o.skin,part):m});
  });
  const w=BUILDS[(o.build??0)+1]||1;g.form.scale.set(TALL*w,TALL*(1+(w-1)*.12),TALL*w);
  if(o.apron!=null)wearApron(g,APRONS[o.apron],mark);
  g.owner=true;return g;
 };
 const shirts=new Map();
 function shirted(b,color){
  const key=b.name+color;if(shirts.has(key))return shirts.get(key);
  const [top,legs,skin]=b.cloth,plain=b.levels[0].mats[b.levels[0].coat],vec3=a=>new T.Vector3(...a),c=new T.Color(color);
  const coat=new T.MeshStandardMaterial({map:plain.map,normalMap:plain.normalMap,roughness:.82,metalness:0,side:T.DoubleSide});
  coat.dye={was:[vec3(top),vec3(legs),vec3(skin)],now:[new T.Vector3(c.r,c.g,c.b),vec3(legs)]};
  plainCoats.add(steady(coat));lifelike(coat,'cloth');shirts.set(key,coat);return coat;
 }
 /* Whoever works here, dressed: the owner as the player made them, everybody else in the restaurant's aprons. */
 dressStaff=(a,make)=>{
  const c=engine.company(),r=c&&engine.restaurant(),b=r?.brand;
  if(a.you&&c.owner)return ownerPerson(c.owner,'cook',c.owner.apron!=null&&b?SIGN.apronMark(b,APRONS[c.owner.apron],r.name):null);
  const g=make(),d=b&&(a.role==='Chef'?b.cook:b.server);
  if(g.real&&d&&d.cut!=='none')wearApron(g,b.colors[d.color],SIGN.apronMark(b,b.colors[d.color],r.name),d.cut);
  return g;
 };
 /* ---- a picture of a face ---- */
 const pictures3=new Map();
 portrait=({guest,owner,size=168})=>{
  const key=JSON.stringify([guest,owner,size]);if(pictures3.has(key))return pictures3.get(key);
  if(sim&&!sim.done&&speed&&!titleUp)return null;                       // never in the middle of dinner: it takes a moment
  const g=owner?ownerPerson(owner):guestPerson(guest);if(!g)return null;
  people.remove(g);const was=[inside,motionBlend,lifeClock];
  g.offset=3.1;g.mood='content';
  const pose=(()=>{inside=true;motionBlend=1;lifeClock=2.2;livePose(g,{id:'x',mood:owner?'content':'delighted'},{seated:false,moved:0});livePose(g,{id:'x',mood:'delighted'},{seated:false,moved:0});return g.P[J.Head].clone().multiplyScalar(TALL)})();
  [inside,motionBlend,lifeClock]=was;
  if(g.tray)g.tray.visible=false;if(g.tool)g.tool.visible=false;if(g.book)g.book.visible=false;if(g.fork)g.fork.visible=false;
  if(picturesLeft.size){g.dispatchEvent({type:'removed'});return null}      // its clothes are still being unpacked; ask again
  g.levels.forEach((l,i)=>l.visible=!i);g.position.set(0,0,0);g.rotation.y=-.05;
  const src=snapshot(g,[0,pose.y+.02,0],size);g.dispatchEvent({type:'removed'});
  pictures3.set(key,src);return src;
 };
}
