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
const sun=new T.DirectionalLight(0xffedd2,2.1);sun.position.set(4,9,5);scene.add(sun,new T.HemisphereLight(0xfff9ee,0xb7a792,1.85));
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
const walls=[group(scene,0,-3.56),group(scene,-4.56,0)];walls[1].rotation.y=Math.PI/2;
walls.forEach((g,i)=>{
 const w=i?7:9;
 box(g,0xf2c89c,0,.95,0,w,1.9,.12);box(g,green,0,.4,.08,w,.8,.09);box(g,wood,0,.82,.1,w,.07,.15);
 for(let j=0;j<w;j++)box(g,0x337460,j-w/2+.5,.39,.14,.045,.78,.04);
 for(let x=-w/2+1.5;x<w/2;x+=2){
 box(g,wood,x,1.35,.1,1.6,.94,.1);box(g,0x9dc5c2,x,1.35,.17,1.46,.8,.05);
 box(g,cream,x,1.35,.21,.06,.82,.05);box(g,cream,x,1.35,.21,1.46,.06,.05);
 for(let k=-3;k<=3;k++)box(g,k%2?red:cream,x+k*.23,1.85,.26,.23,.18,.37)
 }
});
resize();new ResizeObserver(resize).observe(canvas);
const furniture=group(scene),people=group(scene);
function piece(g,name){
 box(g,0x85573e,0,.006,0,.93,.012,.79,round);
 if(name==='Table'){
 box(g,wood,0,.24,0,.11,.48,.11);box(g,cream,0,.49,0,.55,.07,.68);
 for(const j of [-1,1]){
 box(g,green,j*.38,.16,0,.22,.3,.4);box(g,green,j*.48,.35,0,.05,.42,.4);
 box(g,0xfff9ea,j*.16,.54,0,.18,.025,.18,round)}
 box(g,brass,0,.6,.19,.07,.15,.07,round);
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
function person(c,chef=false){
 const g=group(people),skin=0xd49669;
 box(g,c,0,.45,0,.32,.38,.23);box(g,skin,0,.77,0,.32,.36,.31,ball);
 box(g,dark,0,.87,-.025,.34,.2,.33,ball);
 for(let x of [-.07,.07])box(g,dark,x,.78,.144,.032,.04,.03);
 if(chef)box(g,0xffffff,0,1,0,.4,.24,.4,round);
 g.legs=[-1,1].map(j=>{box(g,c,j*.19,.46,0,.075,.29,.13);return box(g,dark,j*.083,.16,0,.115,.32,.14)});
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
