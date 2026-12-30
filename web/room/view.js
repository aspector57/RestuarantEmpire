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
let angle=.61,scale=1;
function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight,r=w/h;
 renderer.setSize(w,h,false);
 const a=Math.max(5.65,6.65/r)/scale;
 Object.assign(cam,{left:-a*r,right:a*r,top:a,bottom:-a});
 cam.position.set(Math.sin(angle)*13,13,Math.cos(angle)*13);cam.lookAt(0,.35,0);cam.updateProjectionMatrix();
 walls[0].visible=cam.position.z>0;walls[1].visible=cam.position.x>0;
}
function turn(n){angle+=n*Math.PI/2;resize()}
function zoom(n){scale=Math.max(.7,Math.min(2,scale*n));resize()}
const sun=new T.DirectionalLight(0xffe3c0,1.95);sun.position.set(4,9,5);scene.add(sun,new T.HemisphereLight(0xfff6ed,0xa88776,1.65));
const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(.5,.5,1,16),ball=new T.SphereGeometry(.5,12,8),materials={};
function group(parent,x=0,z=0){const g=new T.Group();parent.add(g);g.position.set(x,0,z);return g}
function box(g,c,x,y,z,w,h,d,shape=cube){
 const obj=new T.Mesh(shape,materials[c]??=new T.MeshStandardMaterial({color:c}));
 obj.position.set(x,y,z);obj.scale.set(w,h,d);g.add(obj);return obj;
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
for(let row=0;row<20;row++){
 const z=-1.375+row*.25;
 for(let x=-4.5;x<4.5;){
   const width=Math.min(4.5-x,x===-4.5?1+row%3:3);
   box(scene,[0xb97144,0xc77b4d,0xd38d5a,0xb76c44][(row*3+Math.round(x+4.5))%4],
       x+width/2,0,z,width-.012,.005,.242);
   x+=width;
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
 box(g,green,0,.4,.08,w,.8,.09);box(g,wood,0,.82,.1,w,.07,.15);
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
 for(let k=-3;k<=3;k++)box(g,k%2?red:cream,x+k*.23,1.85,.26,.23,.18,.37)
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
const furniture=group(scene),people=group(scene);
function piece(g,name){
 box(g,0x85573e,0,.006,0,.93,.012,.79,round);
 if(name==='Table'){
 box(g,wood,0,.24,0,.11,.48,.11);box(g,cream,0,.49,0,.55,.07,.68);
 for(let u=-2;u<=2;u++)for(let v=-3;v<=3;v++)
   box(g,u%2&&v%2?0xb62925:u%2||v%2?0xed8a76:0xfff4d5,u*.11,.526,v*.098,.11,.009,.098);
 for(const j of [-1,1]){
 box(g,green,j*.38,.16,0,.22,.3,.4);box(g,green,j*.48,.35,0,.05,.42,.4);
 box(g,0xfff9ea,j*.16,.545,0,.18,.025,.18,round)}
 box(g,cream,0,.62,.22,.065,.18,.065,round);
 box(g,0xffecad,0,.746,.22,.045,.078,.045,ball);
 box(g,green,0,.64,-.2,.085,.21,.085,round);
 box(g,green,0,.76,-.2,.045,.12,.045,round);
 }else if(name==='Plant'){
 box(g,red,0,.23,0,.45,.46,.45,round);
 for(let i=0;i<7;i++)box(g,i%2?green:0x669848,.18*Math.sin(i),.64+i*.044,.18*Math.cos(i),.27,.6,.26,ball).rotation.z=Math.sin(i);
 }else{
 const h=name==='Cold'?1.24:.61;
 box(g,name==='Pass'?green:0x758786,0,h/2,0,.88,h,.79);
 box(g,name==='Prep'||name==='Pass'?wood:0xcbd2c9,0,h,0,.92,.07,.82);
 box(g,dark,0,h*.52,.401,.72,h*.66,.03);
 box(g,brass,0,h*.73,.435,.5,.04,.04);
 if(name==='Range')for(let x of [-.2,.2])for(let z of [-.2,.2])box(g,dark,x,.66,z,.28,.04,.28,round);
 if(name==='Prep')for(let x of [-.17,0,.17])box(g,red,x,.71,0,.16,.16,.16,ball);
 if(name==='Pass')box(g,cream,0,.75,0,.38,.22,.38,round);
 }
}
function person(c,chef=false,id=0){
 const g=group(people),skin=[0xd49669,0x915634,0xe6aa81,0xb2734e][id%4];
 box(g,c,0,.45,0,.32,.38,.23);box(g,skin,0,.77,0,.32,.36,.31,ball);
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
const ray=new T.Raycaster();
function pick(e){
 const r=canvas.getBoundingClientRect();
 ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},cam);
 const hit=ray.intersectObjects([...furniture.children,...tiles],true)[0];
 if(!hit)return;
 let o=hit.object;while(o&&o.userData.i==null)o=o.parent;
 return o?.userData.i;
}
