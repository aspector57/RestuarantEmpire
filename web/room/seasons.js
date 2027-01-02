/* THE TIME OF YEAR, seen through the windows and from above. Only a look: nothing here changes the rules. The rooms, the camera
   and the people are the ones there already; a season is their light, the trees, the ground outside and what is on the glass.
   SEASONS.set(name, day) when the day changes, .built() after the building is redrawn, .frame(now) for what moves.
   Whether it rains or snows on a day comes from the day alone, so a reloaded evening has the same weather. */
const SEASONS=(()=>{
 const LOOK={  // day and night: what lies beyond the glass. early: minutes by which the light goes sooner. leaf: null for bare trees.
  spring:{day:[1.55,1.85,2.05],night:[.95,1.05,1.3],early:0,sun:[1,.93,.86],power:.9,sky:[.66,.8,1],leaf:[.95,1.5,.6],ground:0xc4ccd2,wet:.42},
  summer:{day:[2.5,1.95,1.3],night:[1.25,1.05,1.05],early:-45,sun:[1,.76,.46],power:1.3,sky:[.8,.8,.92],leaf:[.9,1.15,.5],ground:0xffffff,wet:1},
  fall:{day:[2.1,1.5,.98],night:[1.2,1.,1.],early:26,sun:[1,.78,.56],power:1,sky:[.76,.74,.9],leaf:[6,1.1,.25],ground:0xe6dccf,wet:.85},
  winter:{day:[1.15,1.5,2.3],night:[.85,1.05,1.65],early:60,sun:[.8,.88,1],power:.8,sky:[.6,.76,1],leaf:null,ground:0xdfe6ee,wet:.8}
 };
 const still=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 let name='',day=-1,falling='',made=null,drops=null,panes=null,leafCoat=null,painted3='';
 const sheets={};
 let roll=1;const chance=()=>{roll=Math.imul(roll^roll>>>15,0x2c1b3c6d)+0x9e3779b9>>>0;return (roll>>>8)/16777216};
 /* Small pictures drawn once: trails, flakes, frost in the corners, uneven snow. */
 function sheet(kind){
  if(sheets[kind])return sheets[kind];
  const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');roll=visualSeed(kind);
  if(kind==='trails'){for(let i=0;i<46;i++){const a=chance()*256,b=chance()*256,l=14+chance()*90,g=x.createLinearGradient(0,b,0,b+l);g.addColorStop(0,'rgba(205,225,240,0)');g.addColorStop(1,'rgba(215,232,245,.5)');x.fillStyle=g;x.fillRect(a,b,.6+chance()*.5,l);x.fillStyle='rgba(225,240,250,.5)';x.beginPath();x.ellipse(a+.5,b+l,.8+chance()*.5,1.5,0,0,7);x.fill()}}
  else if(kind==='flakes'){for(let i=0;i<70;i++){x.fillStyle='rgba(255,255,255,'+(.35+chance()*.6)+')';x.beginPath();x.arc(6+chance()*244,6+chance()*244,.9+chance()*2.3,0,7);x.fill()}}
  else if(kind==='frost'){for(const [a,b,r] of [[0,256,120],[256,256,130],[128,270,96],[256,0,54]]){const g=x.createRadialGradient(a,b,0,a,b,r);g.addColorStop(0,'rgba(232,242,250,.42)');g.addColorStop(1,'rgba(232,242,250,0)');x.fillStyle=g;x.fillRect(0,0,256,256)}}
  else if(kind==='drift'){for(let i=0;i<74;i++){const a=chance()*256,b=56+chance()*chance()*150,r=9+chance()*26,g=x.createRadialGradient(a,b,0,a,b,r);g.addColorStop(0,'rgba(226,236,246,.42)');g.addColorStop(1,'rgba(240,246,252,0)');for(const s of [-256,0,256]){x.setTransform(1,0,0,1,s,0);x.fillStyle=g;x.fillRect(a-r,b-r,r*2,r*2)}x.setTransform(1,0,0,1,0,0)}}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;if(kind==='frost')t.wrapS=t.wrapT=T.ClampToEdgeWrapping;
  return sheets[kind]=t;
 }
 const see=(map,opacity)=>new T.MeshBasicMaterial({map,transparent:true,opacity,depthWrite:false,toneMapped:false});
 function onGlass(kind,opacity,tiles){
  const t=kind==='frost'?sheet(kind):sheet(kind).clone();if(kind!=='frost')t.repeat.set(tiles,tiles*.74);
  const m=see(t,opacity);
  for(const [wall,spots] of [[1,walls[1].userData.panes||[]],[2,walls[2].userData.panes||[]],[3,[[-2.5,1.28,4,1.75,-.12],[2.5,1.28,4,1.75,-.12]]]])for(const [x,y,w,h,z=.016] of spots){
   const p=new T.Mesh(new T.PlaneGeometry(w,h),m);p.position.set(x,y,z);p.renderOrder=3;p.name='season';walls[wall].add(p);made.glass.push(p);
  }
  return m;
 }
 function clearUp(){if(!made)return;for(const g of [made.out,...made.glass]){g.removeFromParent();g.traverse(o=>o.geometry?.dispose())}made=drops=panes=null}
 function dress(){
  if(!props||!structure.children.length)return;
  clearUp();const look=LOOK[name],F=roomDepth-3.5,c=(roomDepth-7)/2,back=-5.3;
  made={out:group(structure),glass:[]};made.out.name='season';made.out.userData.outside=true;
  /* trees and planters */
  leafCoat??=baked(Object.assign(finish('leaf').clone(),{side:T.DoubleSide}));finishes.set('leaf-outside',leafCoat);
  leafCoat.color.setRGB(...(look.leaf||[.6,.85,.75]));      // what is in the planters stays green
  street.traverse(o=>{if(o.material===finish('leaf')||o.userData.leaf){o.userData.leaf=true;o.material=leafCoat;if(look.leaf)o.visible=true;if(o.parent?.name==='tree')o.visible=!!look.leaf}});
  structure.traverse(o=>{if(o.name==='tree')o.traverse(m=>{if(m.material===finish('leaf')||m.userData.leaf){m.userData.leaf=true;m.material=leafCoat;m.visible=!!look.leaf}})});
  for(const k of ['pavement','asphalt']){const m=finish(k);m.color.setHex(look.ground);if(falling==='rain')m.color.multiplyScalar(.72);m.roughness=falling==='rain'?look.wet:Math.max(look.wet,.8)}
  /* on the ground */
  if(name==='winter')for(const [x,z,w,d,turn] of [[0,F+2.15,13,.8,0],[0,-5.1,13,.8,0],[-6.5,c,roomDepth+4,.8,1],[6.5,c,roomDepth+4,.8,1],[-14,F+2.15,22,.9,0],[14,F+2.15,22,.9,0],[0,F+7.3,50,1,0]]){
   const t=sheet('drift').clone();t.repeat.set(w/3,1);const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({map:t,transparent:true,roughness:1,depthWrite:false}));
   m.rotation.set(-Math.PI/2,0,turn?Math.PI/2:0);m.position.set(x,-.018,z);m.receiveShadow=true;made.out.add(m);
  }
  if(name==='fall'){
   const n=quality.level?260:120,o=new T.Object3D(),m=new T.InstancedMesh(new T.CircleGeometry(.05,6).scale(1.25,.72,1),new T.MeshStandardMaterial({roughness:.9,side:T.DoubleSide}),n),tint=new T.Color();roll=99;
   for(let i=0;i<n;i++){const side=i%4,a=chance(),b=chance()*chance();
    o.position.set(side<2?(a-.5)*(i%8<4?13:34):(side===2?-1:1)*(4.9+b*1.7),-.02+chance()*.01,side===0?F+.5+(1-b)*1.7:side===1?F+6.7+b*.9:back+a*(F-back));
    o.rotation.set(-Math.PI/2+(chance()-.5)*.5,chance()*.4,chance()*6.3);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,tint.setHex([0xc8641b,0xe09a2a,0x9e3a18,0xb98432][i>>2&3]))}
   m.receiveShadow=true;made.out.add(m);
  }
  /* on the glass, and in the air */
  panes=null;
  if(falling==='rain')panes={m:onGlass('trails',.6,1.6),fall:.05};
  else if(name==='winter'){onGlass('frost',.8,1);if(falling==='snow')panes={m:onGlass('flakes',.8,1.3),fall:.16}}
  if(falling){
   const n=(falling==='rain'?420:falling==='snow'?520:46)>>(quality.level?0:1),p=new Float32Array(n*3);roll=7;
   for(let i=0;i<n;i++){const front=i%3,x=front?(chance()-.5)*24:(chance()<.5?-1:1)*(5+chance()*7);p.set([x,chance()*3.4,front===1?F+.5+chance()*7:front===2?-5-chance()*5:back+chance()*(F-back)],i*3)}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));
   const rain=falling==='rain',snow=falling==='snow';
   drops={speed:rain?5.2:snow?.55:.4,sway:rain?0:snow?.1:.3,p,g};
   const o=rain?streaks(p,n):new T.Points(g,new T.PointsMaterial({color:snow?0xf6fbff:0xd8832a,size:snow?.055:.085,transparent:true,opacity:snow?.9:1,depthWrite:false}));
   o.frustumCulled=false;made.out.add(o);
  }
  hideFromMirror();scene.userData.night=null;
 }
 function streaks(p,n){
  const g=new T.BufferGeometry(),v=new Float32Array(n*6);for(let i=0;i<n;i++)for(let k=0;k<2;k++)v.set([p[i*3],p[i*3+1]+k*.2,p[i*3+2]],i*6+k*3);
  g.setAttribute('position',new T.BufferAttribute(v,3));drops.g=g;drops.p=v;drops.two=true;
  return new T.LineSegments(g,new T.LineBasicMaterial({color:0xbcd3e6,transparent:true,opacity:.34,depthWrite:false}));
 }
 return {
  get name(){return name},get falling(){return falling},get look(){return LOOK[name]||LOOK.summer},
  set(season,on){
   season=LOOK[season]?season:'summer';if(season===name&&on===day)return;
   const was=name+falling,r=visualSeed('sky over day '+on)%100;
   falling=season==='spring'&&r<45?'rain':season==='winter'&&r<45?'snow':season==='fall'&&r<60?'leaves':'';
   name=season;day=on;if(was!==name+falling)dress();
  },
  built(){made=null;if(name)dress()},
  frame(since){
   if(still||!made)return;const s=since/1000;
   if(panes)panes.m.map.offset.y=(panes.m.map.offset.y+panes.fall*s)%1;
   if(!drops)return;const {p,two}=drops,step=two?6:3;
   for(let i=0;i<p.length;i+=step){let d=drops.speed*s*(1+(i%5)*.08);if(p[i+1]<-.05)d=-3.5;p[i+1]-=d;if(two)p[i+4]-=d;if(drops.sway)p[i]+=Math.sin(p[i+1]*3+i)*drops.sway*s}
   drops.g.attributes.position.needsUpdate=true;
  }
 };
})();
