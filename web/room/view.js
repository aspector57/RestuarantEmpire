const $=id=>document.getElementById(id),canvas=document.querySelector('canvas'),T=THREE;
function createRenderer(){
 if(typeof location==='undefined'||location.hash!=='#software'){
   try{return new T.WebGLRenderer({canvas,antialias:true,alpha:true})}
   catch(error){console.warn('Using software graphics',error)}
 }
 return softwareRenderer(canvas,T);
}
const renderer=createRenderer();
renderer.setPixelRatio(Math.min(2,devicePixelRatio));
const scene=new T.Scene(),cam=new T.OrthographicCamera(-7,7,6,-6,.1,100);
let angle=.61,scale=1,centerX=0,centerZ=.2;
function homeView(){angle=.61;scale=1;centerX=0;centerZ=.2;resize()}
function panView(dx,dz){
 const clamp=n=>Math.min(3,Math.max(-3,n));
 centerX=clamp(centerX+(dx*Math.cos(angle)+dz*Math.sin(angle))*.65);
 centerZ=clamp(centerZ+(-dx*Math.sin(angle)+dz*Math.cos(angle))*.65);
 resize();
}
function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight,r=w/h;
 renderer.setSize(w,h,false);
 const a=Math.max(6.35,7.5/r)/scale;
 Object.assign(cam,{left:-a*r,right:a*r,top:a,bottom:-a});
 cam.position.set(centerX+Math.sin(angle)*13,11.6,centerZ+Math.cos(angle)*13);cam.lookAt(centerX,.32,centerZ);cam.updateProjectionMatrix();cam.updateMatrixWorld();
 walls[0].visible=cam.position.z>0;walls[1].visible=cam.position.x>0;
}
function turn(n){angle+=n*Math.PI/2;resize()}
function zoom(n){scale=Math.max(.7,Math.min(2.8,scale*n));resize()}
const sun=new T.DirectionalLight(0xffe3c0,1.95);sun.position.set(4,9,5);scene.add(sun,new T.HemisphereLight(0xfff6ed,0xa88776,1.65));
if(renderer.shadowMap){
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
 Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.1,far:28});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.012;
}
const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(.5,.5,1,16),ball=new T.SphereGeometry(.5,12,8),materials={};
function group(parent,x=0,z=0){const g=new T.Group();parent.add(g);g.position.set(x,0,z);return g}
function box(g,c,x,y,z,w,h,d,shape=cube){
 const obj=new T.Mesh(shape,materials[c]??=new T.MeshStandardMaterial({color:c}));
 obj.castShadow=y>.08;obj.receiveShadow=true;obj.position.set(x,y,z);obj.scale.set(w,h,d);g.add(obj);return obj;
}
const green=0x195347,wood=0x914626,cream=0xffe1ad,brass=0xf2ac49,dark=0x273234,red=0xb53d25;
box(scene,0x644132,0,-.21,0,9.25,.32,7.25);
const tiles=[];
for(let i=0;i<63;i++){
 const [x,z]=point(i);
 const o=box(scene,i===58?green:i<18?(i%2?0x899f91:0xe8dfc3):[0xc98151,0xd89460,0xcf8956][(i*7+Math.floor(i/9))%3],x,-.032,z,.992,.06,.992);
 o.userData.i=i;tiles.push(o)
}
// Narrow walnut boards follow the long axis of the dining room.
const boards=group(scene);
for(let row=0;row<20;row++){
 const z=-1.375+row*.25;
 for(let x=-4.5;x<4.5;){
   const width=Math.min(4.5-x,x===-4.5?1+row%3:3);
   box(boards,[0xb97144,0xc77b4d,0xd38d5a,0xb76c44][(row*3+Math.round(x+4.5))%4],
       x+width/2,0,z,width-.012,.005,.242);
   boards.children.at(-1).userData.wood=boards.children.at(-1).material.color.getHex();x+=width;
 }
}
const door=group(scene,0,3.56);
for(const j of [-1,1]){
 box(door,green,.53*j,.59,0,.085,1.2,.11);
 box(door,brass,.53*j,1.19,0,.12,.08,.14);
}
const doorLeaf=group(door,-.48);
box(doorLeaf,green,.48,.23,0,.96,.46,.07);
for(const x of [.03,.93])box(doorLeaf,green,x,.83,0,.06,.77,.07);
box(doorLeaf,green,.48,1.17,0,.96,.08,.07);
box(doorLeaf,brass,.82,.44,.065,.075,.075,.075,ball);
box(door,wood,0,1.28,0,1.2,.14,.15);
box(door,green,0,.009,-.52,.99,.014,.95);
for(const k of [-1,1])box(door,brass,0,.02,-.52+k*.39,.88,.01,.025);
const walls=[group(scene,0,-3.56),group(scene,-4.56,0)];walls[1].rotation.y=Math.PI/2;
walls.forEach((g,i)=>{
 const w=i?7:9;
 box(g,0xd09c77,0,1.08,0,w,2.16,.12);
 for(let row=0;row<7;row++){
   for(let x=-w/2;x<w/2-.01;){
     const width=Math.min(w/2-x,row%2&&x===-w/2?.25:.5);
     box(g,[0x9e4934,0xae5138,0xc66a48,0x924331][(row+Math.round(x*2)+12)%4],x+width/2,.94+.183*row,.072,width-.016,.167,.04);
     x+=width;
   }
 }
 box(g,0x553328,0,2.16,0,w,.12,.22);
 box(g,green,0,.4,.08,w,.8,.09).userData.paint=true;box(g,wood,0,.82,.1,w,.07,.15);
 for(let j=0;j<w;j++)box(g,0x337460,j-w/2+.5,.39,.14,.045,.78,.04);
 for(let x=-(w-3)/2;x<=(w-3)/2;x+=2){
 if(!i&&Math.abs(x)<2){
   for(const y of [1.19,1.72]){
     box(g,wood,x,y,.22,1.94,.065,.32);
     for(let j=-3;j<=3;j++){
       const c=[green,0x6b2726,0x3c4928][(j+3)%3];
       box(g,c,x+j*.22,y+.16,.23,.13,.25,.13,round);
       box(g,c,x+j*.22,y+.32,.23,.055,.12,.055,round);
       box(g,cream,x+j*.22,y+.16,.23,.134,.086,.134,round);
     }
   }
   continue;
 }
 
 box(g,wood,x,1.35,.1,1.6,.94,.1);box(g,0x437080,x,1.35,.17,1.46,.8,.05);
 box(g,cream,x,1.35,.21,.06,.82,.05);box(g,cream,x,1.35,.21,1.46,.06,.05);
 for(let k=-3;k<=3;k++)box(g,k%2?red:cream,x+k*.23,1.85,.26,.23,.18,.37).userData.stripe=!!(k%2)
 }
});
for(const [x,z] of [[-3.35,-.85],[.2,-.85],[3.35,-.85]]){
 const lamp=group(walls[0],x,z+3.56);
 box(lamp,dark,0,2.29,-1.33,.035,.04,2.7);
 box(lamp,dark,0,2.04,0,.025,.53,.025);
 box(lamp,brass,0,1.84,0,.26,.17,.26,round);
 box(lamp,green,0,1.75,0,.51,.095,.51,round);
 box(lamp,0xffecad,0,1.66,0,.24,.22,.24,ball).material.emissive.setHex(0xffae42);
 const light=new T.PointLight(0xffb55a,2.8,3.8);light.position.y=1.55;lamp.add(light);
}
resize();new ResizeObserver(resize).observe(canvas);
// Soft contact shadows keep objects grounded even in indirect light.
function shadowTexture(){
 const n=64,data=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const q=((x-31.5)**2+(y-31.5)**2)/1024;
   data.set([50,22,10,Math.round(150*Math.max(0,1-q)**2)],4*(y*n+x));
 }
 const tex=new T.DataTexture(data,n,n);tex.needsUpdate=true;tex.magFilter=T.LinearFilter;
 return new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false});
}
const shadeMaterial=renderer.shadowMap?shadowTexture():null,shadowPlane=new T.PlaneGeometry(1,1);
function contact(g,size){
 if(!shadeMaterial)return;
 const m=new T.Mesh(shadowPlane,shadeMaterial);m.rotation.x=-Math.PI/2;m.position.y=.012;
 m.scale.set(size,size*.86,1);m.raycast=()=>{};g.add(m);
}
const furniture=group(scene),people=group(scene);
function decor(g,name){
 if(['Wall','Window','Door'].includes(name)){
   for(const x of [-.45,.45])box(g,wood,x,.73,0,.1,1.46,.18);
   box(g,wood,0,1.46,0,1,.09,.22);
   if(name==='Door'){
     for(let i=0;i<9;i++){
       const a=i*Math.PI/8;
       box(g,brass,.41*Math.cos(a),1.04+.36*Math.sin(a),0,.16,.08,.16).rotation.z=a-Math.PI/2;
     }
   }else{
     box(g,palette[wallId],0,.33,0,.9,.66,.15);
     box(g,brass,0,.65,0,1,.04,.21);
     if(name==='Window'){
       for(const x of [-.23,0,.23])box(g,wood,x,1,0,.033,.78,.08);
       box(g,wood,0,1,0,.9,.04,.08);
     }else{
       box(g,0xe7bf8f,0,1.03,0,.83,.74,.14);
       for(const j of [-1,1]){
         box(g,wood,0,1.05,j*.08,.51,.45,.035);
         box(g,cream,0,1.05,j*.104,.45,.39,.02);
         box(g,red,0,1.05,j*.126,.26,.25,.02,ball);
       }
     }
   }
 }else if(name==='Lamp'){
   box(g,dark,0,.06,0,.44,.12,.44,round);
   box(g,brass,0,.66,0,.05,1.25,.05,round);
   box(g,0xffecad,0,1.22,0,.44,.44,.44,ball);
   box(g,green,0,1.42,0,.54,.08,.54,round);
 }else if(name==='Fountain'){
   for(const [y,w] of [[.12,.91],[.56,.6],[.91,.29]]){
     box(g,0xbbab91,0,y,0,w,.17,w,round);
     box(g,0x50caca,0,y+.09,0,w*.86,.025,w*.86,round);
     box(g,0xe0ceaa,0,y+.2,0,.11,.34,.11,round);
   }
   box(g,brass,0,1.14,0,.16,.16,.16,ball);
 }else if(name==='Flowers'||name==='Plant'){
   box(g,0xc05c38,0,.19,0,.43,.35,.43,round);
   box(g,0xe19065,0,.36,0,.51,.09,.51,round);
   const h=name==='Flowers'?.55:1.08;
   box(g,wood,0,h/2,0,.084,h,.084);
   for(let i=0;i<13;i++){
     const x=.22*Math.cos(i*2.4),z=.22*Math.sin(i*2.4),y=h+.12*Math.sin(i*4);
     box(g,[0x28563c,0x668447,0x8eac57][i%3],x,y,z,.32,.36,.32,ball);
     if(i%2===0)box(g,name==='Plant'?brass:i%4?red:cream,x*1.32,y+.12,z*1.32,.13,.13,.13,ball);
   }
 }else if(name==='Jukebox'){
   for(const [c,w,z] of [[wood,.71,0],[brass,.63,.035],[red,.55,.065],[dark,.45,.09]]){
     box(g,c,0,.4,z,w,.8,.4);
     box(g,c,0,.8,z,w,w,.4,ball);
   }
   for(let j=-2;j<=2;j++)box(g,brass,j*.072,.3,.302,.024,.41,.025);
   box(g,0xffecad,0,.69,.304,.37,.15,.03);
 }else if(name==='Wine'){
   box(g,0x572e24,0,.59,0,.9,1.18,.38);
   for(let j=0;j<3;j++){
     box(g,wood,0,.11+j*.37,.2,.95,.055,.36);
     for(let i=-2;i<=2;i++){
       box(g,i%2?green:0x702436,i*.16,.24+j*.37,.25,.12,.22,.12,round);
       box(g,brass,i*.16,.38+j*.37,.25,.05,.088,.05,round);
     }
   }
 }else return false;
 return true;
}
// Street edge, cast-iron lights and planted boxes frame the cutaway.
const palette=[green,0x772f37,0x234071],street=group(scene);
box(street,0x433b37,0,-.36,.2,10.5,.38,8.8);
for(let i=0;i<14;i++){
 const x=(i-6.5)*.74;
 box(street,i%2?0xad9c86:0xbaa996,x,-.098,4.03,.73,.16,1.05);
 box(street,0x857767,x,-.094,-3.85,.73,.16,.56);
}
for(const sign of [-1,1]){
 for(let i=0;i<10;i++)box(street,i%2?0xb5a28c:0xaea08b,4.93*sign,-.1,(i-4.5)*.71,.61,.16,.7);
 for(const x of [1.53,3.78]){
   const planter=group(street,x*sign,3.82);
   box(planter,0x733f2b,0,.17,0,1.2,.36,.42);
   box(planter,wood,0,.33,0,1.25,.08,.49);
   for(let j=-3;j<=3;j++){
     box(planter,j%2?0x527239:0x294e38,j*.157,.43,0,.34,.33,.38,ball);
     box(planter,j%2?0xee8060:cream,j*.157,.58,.08,.12,.12,.12,ball);
   }
 }
 const post=group(street,4.87*sign,3.72);
 box(post,dark,0,.16,0,.27,.36,.27,round);
 box(post,dark,0,.92,0,.085,1.72,.085,round);
 box(post,0xffecad,0,1.84,0,.35,.4,.35,ball);
 box(post,dark,0,2.03,0,.42,.09,.42,round);
 box(post,brass,0,2.12,0,.11,.14,.11,ball);
 const tree=group(street,4.88*sign,-3.6);
 decor(tree,'Plant');tree.scale.setScalar(1.64);
}
const marble=group(scene);
for(let i=18;i<63;i++){
 const [x,z]=point(i);
 box(marble,i%2?0xe4d9bf:0x435450,x,0,z,.99,.006,.99);
}
function styleRoom(){
 const accent=fabrics[fabric][0];
 for(const wall of walls)for(const o of wall.children)if(o.userData.stripe)o.material=materials[accent]??=new T.MeshStandardMaterial({color:accent});
 boards.visible=finishId!==1;marble.visible=!boards.visible;
 boards.children.forEach((o,i)=>{
   const color=finishId===2?[0xdab282,0xe5c79d,0xe8bb89][i%3]:o.userData.wood;
   o.material=materials[color]??=new T.MeshStandardMaterial({color});
 });
 for(const w of walls)w.children.filter(o=>o.userData.paint).forEach(o=>{
   o.material=materials[palette[wallId]]??=new T.MeshStandardMaterial({color:palette[wallId]});
 });
}

function piece(g,name){
 contact(g,1.7);
 if(decor(g,name))return;

 if(!shadeMaterial)box(g,0x85573e,0,.006,0,.93,.012,.79,round);
 if(isDining(name)){
 const booth=name==='Booth',cafe=name==='Cafe';
 box(g,wood,0,.24,0,.11,.48,.11);box(g,cafe?wood:cream,0,.49,0,.55,.07,.68,cafe?round:cube);
 if(!booth&&!cafe)
 for(let u=-2;u<=2;u++)for(let v=-3;v<=3;v++)
   box(g,fabrics[fabric][u%2&&v%2?0:u%2||v%2?1:2],u*.11,.526,v*.098,.11,.009,.098);
 for(const j of [-1,1]){
 if(booth){
 box(g,0x6c2630,j*.38,.17,0,.23,.32,.84);
 for(let n=-2;n<=2;n++)box(g,fabrics[fabric][3],j*.46,.47,n*.164,.09,.55,.154);
 box(g,brass,j*.46,.76,0,.09,.033,.84);
 }else{
 for(const side of [-1,1])for(const k of [-1,1])box(g,wood,j*.38+side*.08,.144,k*.15,.038,.28,.038);
 box(g,cafe?brass:green,j*.38,.29,0,.24,.065,.39);
 box(g,cafe?wood:green,j*.48,.47,0,.052,.32,.395);
 }
 box(g,0xd7d3c9,j*.16,.546,.136,.023,.018,.147);

 box(g,0xfff9ea,j*.16,.545,0,.18,.025,.18,round)}
 box(g,cream,0,.62,.22,.065,.18,.065,round);
 box(g,0xffecad,0,.746,.22,.045,.078,.045,ball);
 box(g,green,0,.64,-.2,.085,.21,.085,round);
 box(g,green,0,.76,-.2,.045,.12,.045,round);
 }else{
 const h=name==='Cold'?1.24:.61;
 box(g,name==='Pass'?green:0x758786,0,h/2,0,.88,h,.79);
 box(g,name==='Prep'||name==='Pass'?wood:0xcbd2c9,0,h,0,.92,.07,.82);
 box(g,dark,0,h*.52,.401,.72,h*.66,.03);
 box(g,brass,0,h*.73,.435,.5,.04,.04);
 if(name==='Range'){
 box(g,0xc37842,-.2,.77,.2,.32,.2,.32,round);
 box(g,0xecc183,-.2,.88,.2,.34,.035,.34,round);
 box(g,dark,-.2,.93,.2,.08,.07,.08,round);
 for(const x of [-.26,0,.26])box(g,brass,x,.535,.45,.09,.09,.06,ball);
 }
 if(name==='Range')for(let x of [-.2,.2])for(let z of [-.2,.2])box(g,dark,x,.66,z,.28,.04,.28,round);
 if(name==='Prep')for(let x of [-.17,0,.17])box(g,red,x,.71,0,.16,.16,.16,ball);
 if(name==='Pass')box(g,cream,0,.75,0,.38,.22,.38,round);
 }
}
function person(c,chef=false,id=0){
 const g=group(people),skin=[0xd49669,0x915634,0xe6aa81,0xb2734e][id%4];
 contact(g,.76);
 box(g,c,0,.45,0,.36,.43,.27,ball);
 box(g,c,0,.39,0,.31,.22,.22);
 box(g,skin,0,.65,0,.115,.13,.115,round);
 for(const j of [-1,1]){
   box(g,skin,j*.153,.772,0,.062,.094,.066,ball);
   box(g,cream,j*.052,.606,.083,.094,.054,.064,ball).rotation.z=j*.5;
 }
 if(id%4===2){
   for(const j of [-1,1])box(g,dark,j*.069,.781,.141,.119,.076,.023,ball);
   box(g,dark,0,.79,.14,.08,.014,.02);
 }
 if(!id){
   box(g,chef?red:brass,0,.592,.123,.091,.047,.05,ball);
   box(g,chef?dark:cream,0,.404,0,.33,.045,.25);
 }
 box(g,skin,0,.77,0,.32,.36,.31,ball);
 const hair=[dark,0x613020,0xbb6534,0x452923,0xd8a35c][id%5];
 box(g,hair,0,.87,-.025,.35,.2,.34,ball);
 if(id%2)box(g,hair,0,.76,-.13,.35,.39,.17,ball);
 if(id%3===1)box(g,hair,0,.968,-.1,.19,.18,.18,ball);
 if(!id)box(g,chef?dark:cream,0,.405,.123,.27,.26,.028);
 
 for(let x of [-.07,.07])box(g,dark,x,.78,.144,.032,.04,.03);
 if(chef)box(g,0xffffff,0,1,0,.4,.24,.4,round);
 g.arms=[];g.legs=[];
 for(const j of [-1,1]){
   const arm=group(g,j*.185);arm.position.y=.59;
   box(arm,c,0,-.11,0,.09,.23,.115);box(arm,skin,0,-.25,0,.095,.1,.11,ball);g.arms.push(arm);
   const leg=group(g,j*.083);leg.position.y=.31;g.legs.push(leg);
   box(leg,dark,0,-.14,0,.115,.28,.14);box(leg,0x332823,0,-.275,.025,.12,.07,.18);
 }
 if(id){
   g.book=group(g,0,.24);g.book.position.y=.62;
   for(const j of [-1,1])box(g.book,0x803321,j*.071,0,0,.144,.2,.018).rotation.y=j*.32;
 }else{
   g.tray=group(g,0,.29);g.tray.position.y=.605;
   box(g.tray,wood,0,0,0,.44,.035,.44,round);
   for(const j of [-1,1]){
     box(g.tray,cream,.1*j,.035,0,.19,.025,.19,round);
     box(g.tray,red,.1*j,.063,0,.135,.04,.135,round);
   }
 }
 
 return g;
}
const grid=group(scene);
for(let i=0;i<=9;i++)box(grid,0xffdfad,i-4.5,.012,0,.016,.008,7);
for(let i=0;i<=7;i++)box(grid,0xffdfad,0,.012,i-3.5,9,.008,.016);
grid.visible=false;
const ray=new T.Raycaster();
function pick(e){
 const r=canvas.getBoundingClientRect();
 ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},cam);
 furniture.updateMatrixWorld();
 const hit=ray.intersectObjects([...furniture.children,...tiles],true)[0];
 if(!hit)return;
 let o=hit.object;while(o&&o.userData.i==null)o=o.parent;
 return o?.userData.i;
}

// A second scene keeps the editor and its picking coordinates intact.
const district=new T.Scene(),streetCam=cam.clone(),promos=[],walkers=[];
const daylight=new T.DirectionalLight(0xffefcf,2.2);
daylight.position.set(4,7,6);district.add(daylight,new T.HemisphereLight(0xfffae9,0x9a8882,1.85));
box(district,0x423e40,0,-.32,0,12,.52,7);
box(district,0x555c66,0,-.03,2.26,12,.08,2.48);
for(let i=-5;i<=5;i++)box(district,cream,i,.022,2.33,.5,.02,.055);
for(let j=0;j<24;j++)box(district,j%2?0xcabcad:0xbfae9d,j*.5-5.75,0,.22,.485,.18,1.62);
rivals.forEach((r,i)=>{
 const house=group(district,(i-1)*3.78,-1.95),h=[3.3,4.55,3.65][i];
 const brick=[0xc46d49,0xe2b472,0x994c3d][i];
 box(house,brick,0,h/2,0,3.72,h,2.96);
 box(house,dark,0,h,0,3.8,.16,3.1);
 box(house,cream,0,h-.14,0,3.78,.14,3.05);
 box(house,brick,1.2,h+.22,-.7,.46,.54,.47);
 box(house,dark,1.2,h+.5,-.7,.52,.1,.53);
 for(let y=2.55;y<h-.28;y+=1.11)for(let j=-1;j<=1;j++){
   const x=j*1.1;
   box(house,cream,x,y,1.5,.77,.97,.13);
   box(house,0x355362,x,y,1.59,.65,.84,.05);
   box(house,cream,x,y,1.63,.04,.85,.04);
   box(house,cream,x,y,1.63,.69,.04,.04);
   box(house,wood,x,y-.46,1.64,.85,.11,.22);
 }
 box(house,r.color,0,.99,1.53,3.7,1.97,.14);
 for(const x of [-1.1,0,1.1]){
   box(house,brass,x,.84,1.615,.94,1.38,.08);
   box(house,x?0xffd792:0x263f46,x,.84,1.67,.86,1.29,.035);
   if(x)for(const n of [-1,1])box(house,r.color,x+n*.17,.84,1.7,.035,1.29,.04);
 }
 for(let j=-7;j<=7;j++){
   box(house,j%2?r.color:cream,j*.24,1.79,1.91,.239,.08,.79).rotation.x=.29;
   box(house,j%2?r.color:cream,j*.24,1.59,2.28,.239,.21,.06);
 }
 const promo=group(house,.76,2.6);
 box(promo,wood,0,.42,0,.56,.76,.1);
 box(promo,green,0,.42,.07,.48,.66,.05);
 for(const y of [.26,.38,.5])box(promo,cream,0,y,.106,.32,.028,.015);
 box(promo,brass,0,.64,.11,.11,.11,.03,ball);
 promos.push(promo);
});
for(const x of [-5.5,-1.9,1.9,5.5]){
 const tree=group(district,x,.5);decor(tree,'Plant');tree.scale.setScalar(1.22);
}
for(let i=0;i<4;i++){
 const g=person([red,green,brass,0x5974a1][i],false,i+1);
 district.add(g);g.book.visible=false;walkers.push(g);
}
function showBlock(active){
 district.visible=active;
 if(active)block(career).forEach((r,i)=>promos[i].visible=r.special);
}
function renderWorld(now){
 if(office==='Special')return renderPlate();
 if(!district.visible){renderer.render(scene,cam);return}
 const a=Math.max(5.2,7.6*canvas.clientHeight/canvas.clientWidth)/scale;
 const r=canvas.clientWidth/canvas.clientHeight;
 Object.assign(streetCam,{left:-a*r,right:a*r,top:a,bottom:-a});
 const yaw=angle-.32;
 streetCam.position.set(Math.sin(yaw)*13,9,Math.cos(yaw)*13);
 streetCam.lookAt(0,1.4,0);streetCam.updateProjectionMatrix();
 walkers.forEach((g,i)=>{
   const dir=i%2?1:-1;
   g.position.set(dir*((now*.00073+i*2.85)%11.4-5.7),.1,i%2?.76:.38);
   g.rotation.y=dir*Math.PI/2;
   g.legs.forEach((leg,j)=>leg.rotation.x=.47*Math.sin(now*.006+i+j*Math.PI));
 });
 renderer.render(district,streetCam);
}

const tasting=new T.Scene(),dishCam=cam.clone(),plate=group(tasting);
const keyLight=new T.DirectionalLight(0xffe2b4,2.3);
keyLight.position.set(-4,8,5);tasting.add(keyLight,new T.HemisphereLight(0xfff5df,0xbda485,1.7));
function platePreview(d){
 plate.clear();
 const disc=(c,y,w,h,depth=w)=>box(plate,c,0,y,0,w,h,depth,round);
 disc(0x643621,-.29,6,.3);
 disc(wood,-.12,5.94,.04);
 disc(0x234d48,.01,4.82,.21);
 disc(brass,.13,4.72,.06);
 disc(0xfff4dd,.17,4.56,.08);
 disc(0xefd6b2,.21,3.84,.05);
 disc(0xfff4dd,.24,3.78,.04);
 if(d.base===0){
   disc(0xd68a3d,.34,3.23,.18,2.45);disc(red,.44,3,.08,2.22);
   for(let j=0;j<9;j++)box(plate,cream,Math.cos(j*2.4)*(j+2)*.134,.49,Math.sin(j*2.4)*(j+2)*.085,.54,.12,.4,ball);
 }else if(d.base===1){
   disc(0xe1b665,.43,2.63,.38);
   for(let j=0;j<105;j++){
     const r=Math.sqrt(j/105)*1.25;
     box(plate,j%3?0xffdd91:cream,r*Math.cos(j*2.4),.71-r*.07,r*Math.sin(j*2.4),.22,.15,.11,ball).rotation.y=j;
   }
 }else if(d.base===2){
   for(const z of [-.54,.54]){
     box(plate,0xf4c583,0,.46,z,2.63,.44,.94,ball);
     for(let j=-3;j<=3;j++)box(plate,0x9d512a,j*.26,.68-j*j*.005,z,.05,.026,.61,ball).rotation.y=.43;
   }
 }else{
   for(let j=0;j<16;j++)box(plate,j%2?0xffeed1:red,Math.cos(j*.3927)*1.14,.39+j%2*.09,Math.sin(j*.3927)*1.14,.77,.17,.77,round);
 }
 for(let j=0;j<17;j++){
   const r=.16+Math.sqrt(j/17)*.84;
   const x=r*Math.cos(j*2.4),z=r*Math.sin(j*2.4);
   const y=[.55,.78,.695,.58][d.base];
   const garnish=box(plate,d.color,x,y,z,d.top===1?.48:.3,.085,d.top===3?.065:.21,ball);
   garnish.rotation.y=j*1.4;
 }
 for(let j=0;j<3;j++)box(plate,0x427037,Math.sin(j*2.1)*.17,[.64,.84,.72,.36][d.base],Math.cos(j*2.1)*.17,.24,.1,.51,ball).rotation.y=j*2.1;
}
function renderPlate(){
 const r=canvas.clientWidth/canvas.clientHeight,a=Math.max(3.2,3.6/r)/scale;
 Object.assign(dishCam,{left:-a*r,right:a*r,top:a,bottom:-a});
 dishCam.position.set(Math.sin(angle)*6,8,Math.cos(angle)*6);dishCam.lookAt(0,.2,0);dishCam.updateProjectionMatrix();
 renderer.render(tasting,dishCam);
}
