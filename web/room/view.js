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
// Warm lit planes, plum shadow shapes and narrow amber accents. Keep the
// standard material's maps, morph targets, skinning and real shadow lighting.
function painted(options){
 const material=new T.MeshStandardMaterial(options);
 material.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     float facingLight = dot(normal,normalize(vec3(.48,.77,.42)));
     float key = smoothstep(-.72,1.,facingLight);
     vec3 wash = mix(vec3(.41,.35,.47),vec3(1.32,1.19,1.06),key);
     vec3 pigment = diffuseColor.rgb * wash;
     float edge = 1.0-abs(dot(normal,normalize(vViewPosition)));
     float glint = pow(max(edge,0.),3.)*smoothstep(-.3,.7,facingLight);
     outgoingLight = mix(pigment,totalDiffuse,.54) + totalSpecular*.68
        + totalEmissiveRadiance + vec3(.17,.105,.067)*glint;
     #include <opaque_fragment>
   `);
 };
 return material;
}

// Outline only the nearer side of a discontinuity. Using camera distance
// keeps the line width independent of mesh scale and the number of parts.
function inkPass(){
 if(!renderer.capabilities?.isWebGL2)return (world,camera)=>renderer.render(world,camera);
 const size=new T.Vector2();
 const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)});
 const uniforms={art:{value:target.texture},depthMap:{value:target.depthTexture},
   stepUV:{value:new T.Vector2()},range:{value:new T.Vector3()}};
 const screen=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,2);
 screen.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   uniforms,depthTest:false,depthWrite:false,
   vertexShader:`varying vec2 vUv;
     void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`uniform sampler2D art,depthMap;
     uniform vec2 stepUV;
     uniform vec3 range;
     varying vec2 vUv;
     float distanceAt(vec2 p){
       float z=texture2D(depthMap,p).r;
       return range.z>0.?range.x*range.y/(range.y-z*(range.y-range.x)):mix(range.x,range.y,z);
     }
     float crevice(vec2 delta,float d){
       float a=d-distanceAt(vUv+delta),b=d-distanceAt(vUv-delta);
       float edge=min(a+b,max(a,b));
       return smoothstep(.001,.021,edge)*(1.-smoothstep(.065,.23,max(a,b)));
     }
     void main(){
       vec4 col=texture2D(art,vUv);
       float d=distanceAt(vUv);
       float farthest=max(max(distanceAt(vUv+stepUV.xy*vec2(1.,0.)),distanceAt(vUv-stepUV.xy*vec2(1.,0.))),
         max(distanceAt(vUv+vec2(0.,stepUV.y)),distanceAt(vUv-vec2(0.,stepUV.y))));
       float width=range.z>0.?max(.024,d*.02):.32;
       if(range.z>0.){
         vec2 r=stepUV*clamp(9./max(d,.1),3.,14.);
         float ao=crevice(vec2(r.x,0.),d)+crevice(vec2(0.,r.y),d)
                 +crevice(r*.64,d)+crevice(r*vec2(.64,-.64),d);
         vec2 radial=vUv-.5;
         col.rgb*=exp(-.23*ao-.74*dot(radial,radial));
       }
       float ink=smoothstep(width,width*2.,farthest-d);
       gl_FragColor=vec4(mix(col.rgb,vec3(.025,.007,.016),ink*(range.z > 0.0 ? .24 : .21)),col.a);
       #include <colorspace_fragment>
     }`
 })));
 return (world,camera)=>{
   renderer.getDrawingBufferSize(size);
   if(!size.x||!size.y)return;
   // The offscreen ink pass bypasses canvas antialiasing. Resolve geometry
   // and the depth contour at higher density on low-DPI displays.
   const density=renderer.getPixelRatio()<1.5&&size.x*size.y<=1100000?2:1;
   size.multiplyScalar(density);
   target.setSize(size.x,size.y);
   const px=Math.max(1,renderer.getPixelRatio()*.8);
   uniforms.stepUV.value.set(px/size.x,px/size.y);
   uniforms.range.value.set(camera.near,camera.far,camera.isPerspectiveCamera?1:0);
   renderer.setRenderTarget(target);
   try{renderer.render(world,camera)}finally{renderer.setRenderTarget(null)}
   renderer.render(screen,flat);
 };
}
let illustrate=inkPass();

const scene=new T.Scene();
let cam=new T.OrthographicCamera(-7,7,6,-6,.1,100);
const eye=new T.PerspectiveCamera(50,1,.055,32);
let inside=false,shot=0,lens=1;
const viewpoints=[
 [2.69,1.04,2.64, 1.69,.66,.7],
 [-3.9,1.08,2.4, -2,.65,.82],
 [2.60,1.12,.72, 2.72,.71,-1.11],
 [-1.78,1.18,-1.66, .08,.765,-2.25],
 [-.94,1.38,3.29, -.68,.62,-.55],
 [-.88,1.04,-1.63, -1.85,.70,-2.98]
];
function aimEye(){
 const [x,y,z,a,b,c]=viewpoints[shot];
 eye.position.set(x,y,z);eye.lookAt(a,b,c);
 eye.aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);
 eye.fov=Math.min(83,(shot===3?43:shot===5?56:49)/Math.min(1,eye.aspect))/lens;
 eye.updateProjectionMatrix();eye.updateMatrixWorld();
}
function setInside(flag){
 inside=flag;shell.visible=flag;
 if(flag){aimEye();walls.forEach(w=>w.visible=true)}
 else resize();
 $('viewMode').textContent=inside?'Floor plan':'Dining view';
 $('viewMode').setAttribute?.('aria-pressed',String(inside));
 $('backCam').textContent=inside?'‹ Previous':'↶ Rotate';
 $('nextCam').textContent=inside?'Next ›':'Rotate ↷';
 $('roomCanvas').className=inside?'interior':'';
}
function changeView(){
 if(office==='Street'||office==='Special')openOffice(0);
 setInside(!inside);
}

let angle=.61,scale=1,centerX=0,centerZ=.2;
const middle=()=>(roomDepth-7)/2;
function homeView(){if(inside){shot=0;lens=1;aimEye();return}angle=.61;scale=1;centerX=0;centerZ=.2+middle();resize()}
function panView(dx,dz){
 const clamp=(n,m=0)=>Math.min(m+3+m,Math.max(m-3-m,n));
 centerX=clamp(centerX+(dx*Math.cos(angle)+dz*Math.sin(angle))*.65);
 centerZ=clamp(centerZ+(-dx*Math.sin(angle)+dz*Math.cos(angle))*.65,middle());
 resize();
}
function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight,r=w/h;
 renderer.setSize(w,h,false);if(inside){aimEye();return}
 const a=(Math.max(6.35,7.5/r)+.55*middle())/scale;
 Object.assign(cam,{left:-a*r,right:a*r,top:a,bottom:-a});
 cam.position.set(centerX+Math.sin(angle)*13,11.6,centerZ+Math.cos(angle)*13);cam.lookAt(centerX,.32,centerZ);cam.updateProjectionMatrix();cam.updateMatrixWorld();
 walls[0].visible=cam.position.z>0;walls[1].visible=cam.position.x>0;
}
function turn(n){if(inside){shot=(shot+n+viewpoints.length)%viewpoints.length;aimEye();return}angle+=n*Math.PI/2;resize()}
function zoom(n){if(inside){lens=Math.min(1.75,Math.max(.82,lens*n));aimEye();return}scale=Math.max(.7,Math.min(2.8,scale*n));resize()}
// The simulation clock drives the light, so pause, replay and fast-forward agree.
const pendants=[],skylight=new T.HemisphereLight(0xfff6ed,0xa88776,1.65);
const duskSky=new T.Color(0x364082),daySky=new T.Color(0x729ee1);
const windowTint=new T.Color(),glow=new T.Color(0xffae42);
function lightDinner(minutes){
 const t=Math.min(1,Math.max(0,(minutes-12)/135));
 const night=t*t*(3-2*t);
 if(scene.userData.night===night&&scene.userData.mood===lighting)return;
 scene.userData.mood=lighting;
 const boost=[1,1.22,.71][lighting];
 scene.userData.night=night;
 sun.intensity=(1.84-1.17*night)*boost;
 sun.color.setRGB(1,.82-.26*night,.64-.25*night);
 skylight.intensity=(1.62-.53*night)*boost;
 skylight.color.setRGB(.95-.35*night,.94-.28*night,1);
 for(const light of pendants){
   light.intensity=1.8+night*2.55;
   light.color.setHex([0xffb55a,0xffdfb8,0xff883a][lighting]);
 }
 windowTint.copy(daySky).lerp(duskSky,night);
 for(const key of [0x437080,0x244957]){
   materials[key].color.copy(windowTint);
   materials[key].emissive.copy(windowTint).multiplyScalar(.32);
 }
 materials[0xffecad].emissive.copy(glow).multiplyScalar(.55+night);
 materials[0xffc772].emissive.copy(glow).multiplyScalar(night);
}

const structure=group(scene),tiles=[],palette=[0x195347,0x772f37,0x234071];
let drawnAs='',boards,doorLeaf,walls,shell,street,marble,grid;
const sun=new T.DirectionalLight(0xffe3c0,1.95);sun.position.set(4,9,5);scene.add(sun,skylight);
if(renderer.shadowMap){
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
 Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.1,far:28});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.012;
}
const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(.5,.5,1,16),ball=new T.SphereGeometry(.5,12,8),materials={};
// Tileable, seeded material maps shared by both renderers.
const surfaces={},grainColors=new Set([0x914626,0x553328,0xb97144,0xc77b4d,0xd38d5a,0xb76c44,0xdab282,0xe5c79d,0xe8bb89,0x644132,0x57341f]);
function surface(kind){
 if(surfaces[kind])return surfaces[kind];
 const n=256,texels=new Uint8Array(n*n*4);
 let seed=7351;
 function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const u=2*Math.PI*x/n,v=2*Math.PI*y/n;
   const vein=24*v+1.5*Math.sin(2*u+v)+3*Math.sin(u-3*v)+.6*Math.sin(5*u+v*7);
   const t=kind==='oak'?211+16*Math.sin(vein)+12*Math.sin(vein*2)+9*Math.sin(vein*4)+19*rand():
     kind==='pinstripe'?219+16*rand()+(x%16<2?19:0):
     kind==='twill'?216+17*rand()+12*Math.sin(32*(u+v))+8*Math.cos(8*u):
     kind==='linen'?212+((x+y)%2)*21+17*rand():196+42*rand()+8*Math.sin(u*7+v*5);
   texels.set([t,t,t,255],(y*n+x)*4);
 }
 const mat=new T.DataTexture(texels,n,n);
 mat.generateMipmaps=true;mat.minFilter=T.LinearMipmapLinearFilter;mat.magFilter=T.LinearFilter;
 mat.wrapS=mat.wrapT=T.RepeatWrapping;mat.needsUpdate=true;
 return surfaces[kind]=mat;
}
function finishMaterial(c){
 if(materials[c])return materials[c];
 const kind=grainColors.has(c)?'oak':[0x9e4934,0xae5138,0xc66a48,0x924331,0xd09c77].includes(c)?'clay':
 [0xa33d41,0x23616b,0x486037,0x195347,0x772f37,0x234071].includes(c)?'linen':null;
 const metal=[0xf2ac49,0x758786,0xcbd2c9,0xd7d3c9].includes(c);
 return materials[c]=painted({color:c,roughness:metal?.28:.78,metalness:metal?.32:0,map:kind?surface(kind):null});
}

function group(parent,x=0,z=0){const g=new T.Group();parent.add(g);g.position.set(x,0,z);return g}
function box(g,c,x,y,z,w,h,d,shape=cube){
 const obj=new T.Mesh(shape,finishMaterial(c));
 obj.castShadow=y>.08;obj.receiveShadow=true;obj.position.set(x,y,z);obj.scale.set(w,h,d);g.add(obj);return obj;
}
const green=0x195347,wood=0x914626,cream=0xffe1ad,brass=0xf2ac49,dark=0x273234,red=0xb53d25;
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
const shadeMaterial=shadowTexture(),shadowPlane=new T.PlaneGeometry(1,1);
function contact(g,size){
 if(!shadeMaterial)return;
 const m=new T.Mesh(shadowPlane,shadeMaterial);m.rotation.x=-Math.PI/2;m.position.y=.012;
 m.scale.set(size,size*.86,1);m.raycast=()=>{};g.add(m);
}
const furniture=group(scene),people=group(scene);
// A leaf bends along the midrib from the stem to a tapered tip.
const frond=sculpt([[0,0,0],[.075,.012,.013,.019],[.135,.054,.031,.056],
 [.194,.081,.041,.118],[.24,.074,.034,.208],[.261,.041,.021,.274],[.253,0,0,.339]],8);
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
     box(g,palette[wallId%3],0,.33,0,.9,.66,.15);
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
   box(g,0x432c20,0,.403,0,.44,.012,.44,round);
   const tall=name==='Plant';
   const h=tall?1.11:.54;
   box(g,0x5b542a,0,(h+.4)/2,0,.035,h-.4,.035,round);
   for(let i=0;i<(tall?24:11);i++){
     const a=i*2.4,t=i/24;
     const leaf=box(g,[0x235340,0x467746,0x63934a,0x345d37][i%4],0,tall?.49+.61*t:.41,0,
       1.08-.3*t,tall?.85+.19*Math.sin(i):.53,tall?1.12-.41*t:.68,frond);
     leaf.rotation.order='YXZ';leaf.rotation.y=a;leaf.rotation.x=tall?.95-t*1.27:.45;
     if(!tall&&i%2===0){
       const x=.17*Math.cos(a),z=.17*Math.sin(a);
       box(g,i%4?red:cream,x,h+.04*Math.sin(i),z,.135,.116,.135,ball);
     }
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
// The wall is scenery, outside furniture picking and the room budget.
const partition=group(scene,0,-1.5),serviceDoors=[];
const panelWood=0x553328;
for(const side of [-1,1]){
 const wing=group(partition,side*2.49);
 // Fluted walnut dado with fine brass inlay.
 for(let i=-7;i<=7;i++){
   const x=i*.248;
   box(wing,0x214639,x,.393,.069,.229,.54,.021);
   for(const j of [-1,1])box(wing,0x325847,x+.109*j,.393,.084,.012,.546,.012);
 }
 for(const y of [.68,.746,.823])box(wing,y===.746?brass:0x8a5636,0,y,.084,4.015,.008,.022);
 for(const x of [-1.58,-.35,.35,1.58]){
   box(wing,0x9d6b43,x,1.513,.047,.02,1.37,.015);
   box(wing,brass,x,1.513,.056,.005,1.37,.004);
 }
 box(wing,0xc69a71,0,1.19,0,4.02,2.38,.078).material=painted({color:0xc69a71,map:surface('clay'),roughness:.98});
 box(wing,green,0,.392,.044,4.02,.784,.024).userData.paint=true;
 for(const y of [.065,.716,.795,2.25,2.36])box(wing,panelWood,0,y,.056,4.03,.049,.052);
 for(let i=-2;i<=2;i++)box(wing,panelWood,i*.96,.394,.06,.033,.66,.034);
 for(const u of [-1,1]){
   // Framed landscape prints on the dining side.
   const print=group(wing,u*.96,.06);
   print.position.y=1.26;
   box(print,panelWood,0,0,0,1.04,.72,.035);
   box(print,cream,0,0,.021,.976,.655,.012);
   box(print,0x588491,0,0,.031,.868,.55,.012);
   box(print,0xffce72,u*.21,.112,.041,.175,.175,.012,ball);
   for(const j of [-1,1])box(print,j===1?0x254e46:0x7c9147,j*.124,-.149,.05+j*.009,.604,.242,.014,ball);
   box(print,0x244555,0,-.219,.07,.87,.111,.014);
 }
 for(const u of [-1.7,0,1.7]){
   box(wing,brass,u,1.39,.102,.078,.36,.075);
   for(const y of [1.265,1.545])box(wing,brass,u,y,.145,.12,.024,.125,round);
   box(wing,0xffecad,u,1.405,.145,.101,.255,.106,round);
 }
 box(wing,0xb7cac3,0,.78,-.043,4.02,1.56,.015);
 box(wing,dark,0,1.56,-.05,4.02,.044,.024);
 box(partition,panelWood,side*.493,.755,0,.065,1.51,.115);
 const leaf=group(partition,side*.46);
 serviceDoors.push({leaf,side});
 box(leaf,green,-side*.227,.731,0,.452,1.434,.048).userData.paint=true;
 for(const sign of [-1,1]){
   box(leaf,brass,-side*.227,1.067,sign*.025,.248,.248,.016,ball);
   box(leaf,0x2d4044,-side*.227,1.067,sign*.034,.21,.21,.015,ball);
   box(leaf,brass,-side*.227,.131,sign*.026,.414,.178,.01);
   box(leaf,brass,-side*.395,.713,sign*.026,.055,.23,.01);
 }
}
box(partition,0xe2b781,0,1.94,0,1.02,.9,.078);
box(partition,panelWood,0,1.49,0,1.08,.083,.119);
box(partition,panelWood,0,2.35,0,1.06,.085,.112);
let doorLeaves=()=>[];
/* Walls the player builds, for a browser that gets the plain room: kind, and [x, y, z, turn] of each tile of it. */
let wallPieces=(g,kind,spots)=>{
 for(const [x,y,z,turn] of spots){
  const w=group(g,x,z);w.rotation.y=turn;
  if(kind==='door'||kind==='arch'){for(const s of [-1,1])box(w,wood,s*.47,1.05,0,.06,2.1,.12);box(w,wood,0,2.1,0,1,.1,.12);continue}
  const h=kind==='solid'?2.2:.76;box(w,palette[wallId%3],0,h/2,0,1,h,.09);
  if(kind==='half')box(w,cream,0,.78,0,1,.04,.2);
  if(kind==='glass'){box(w,0x437080,0,1.42,0,.96,1.24,.02);box(w,wood,0,2.1,0,1,.1,.1)}
 }
};
function updatePartition(){
 partition.visible=!legacyOpen.has(map)&&!wallsOf.has(map);
 if(!partition.visible)return;
 partition.scale.y=inside?1:building?.055:.34;
 const distance=!sim||sim.done?Infinity:Math.min(...sim.staff.map(a=>
   (a.pos===staffEntry&&a.path[0]===serviceAisle)||(a.pos===serviceAisle&&a.path[0]===staffEntry)
    ?Math.abs(a.xy[1]-partition.position.z):Infinity));
 const swing=1-T.MathUtils.smoothstep(distance,.22,.5);
 for(const {leaf,side} of serviceDoors)leaf.rotation.y=-side*swing*1.45;
}
function styleRoom(){
 const accent=fabrics[fabric][0];
 partition.traverse(o=>{if(o.userData.paint)o.material=finishMaterial(palette[wallId%3])});
 for(const wall of walls)for(const o of wall.children)if(o.userData.stripe)o.material=materials[accent]??=painted({color:accent});
 boards.visible=finishId!==1;marble.visible=!boards.visible;
 boards.children.forEach((o,i)=>{
   const color=finishId===2?[0xdab282,0xe5c79d,0xe8bb89][i%3]:o.userData.wood;
   o.material=finishMaterial(color);
 });
 for(const w of walls)w.children.filter(o=>o.userData.paint).forEach(o=>{
   o.material=materials[palette[wallId%3]]??=painted({color:palette[wallId%3]});
 });
}

// Closed profiles in local coordinates, shared by every character and place setting.
// Rings are [height, half-width, half-depth, forward offset, lateral offset].
function sculpt(rings,n=16){
 const p=[],uv=[],idx=[];
 rings.forEach(([y,w,d,z=0,x=0],i)=>{
   for(let j=0;j<n;j++){
     const t=2*Math.PI*j/n;
     p.push(x+w*Math.sin(t),y,z+d*Math.cos(t));uv.push(j/n,i/(rings.length-1));
     if(i){
       const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n;
       idx.push(a,b,a+n,b,b+n,a+n);
     }
   }
 });
 const geo=new T.BufferGeometry();
 geo.setIndex(idx);geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
 return geo;
}
// MakeHuman portraits, in ten-thousandths of a room unit. Geometry is
// shared across the room and the street, independent of wardrobe and pose.
// Relax the clustered mesh once at load time. Keep the mouth, nostrils
// and eyelid rims anchored so the expressions and eye placement still fit.
const neighbors=Array.from({length:portraits[0].xyz.length/3},()=>new Set());
for(let i=0;i<headIndices.length;i+=3){
 for(let k=0;k<3;k++){
   const a=headIndices[i+k],b=headIndices[i+(k+1)%3];
   neighbors[a].add(b);neighbors[b].add(a);
 }
}
function relaxFace(attr,amount,positions){
 const old=attr.array.slice();
 for(let i=0;i<attr.count;i++){
   const adj=neighbors[i];
   if(adj.size<3)continue;
   const x=Math.abs(positions.getX(i)),y=positions.getY(i);
   const feature=positions.getZ(i)>.07&&((x<.029&&y<.076)||(x<.055&&y>.076&&y<.101));
   const weight=feature?amount*.23:amount;
   for(let k=0;k<3;k++){
     let sum=0;
     for(const j of adj)sum+=old[3*j+k];
     attr.array[3*i+k]=T.MathUtils.lerp(old[3*i+k],sum/adj.size,weight);
   }
 }
}
const faces=portraits.map(({xyz,lip,smile})=>{
 const geometry=new T.BufferGeometry(),colors=[];
 geometry.setIndex(headIndices);
 const offset=new T.Float32BufferAttribute(new Float32Array(xyz.length),3);
 for(let i=0;i<smile.length;i+=4)offset.setXYZ(smile[i],smile[i+1]/10000,smile[i+2]/10000,smile[i+3]/10000);
 geometry.morphAttributes.position=[offset];geometry.morphTargetsRelative=true;
 geometry.setAttribute('position',new T.Float32BufferAttribute(xyz.map(n=>n/10000),3));
 for(let i=0;i<xyz.length;i+=3){
   const [x,y,z]=xyz.slice(i,i+3);
   const lips=z>lip[2]-85?Math.exp(-((x/211)**2+((y-lip[1])/82)**2)):0;
   const socket=z>700?Math.exp(-(((Math.abs(x)-345)/205)**2+((y-919)/113)**2)):0;
   const flush=z>390?Math.exp(-(((Math.abs(x)-425)/230)**2+((y-650)/175)**2)):0;
   const shade=1-.21*Math.exp(-(((y-105)/155)**2))-.12*Math.max(0,(y-1200)/900);
   colors.push(shade*(1.02-.29*lips-.33*socket+.1*flush),shade*(1-.84*lips-.52*socket-.29*flush),shade*(1-.59*lips-.38*socket-.08*flush));
 }
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const {position}=geometry.attributes;
 relaxFace(position,.43,position);
 relaxFace(position,.33,position);
 geometry.computeVertexNormals();
 for(let pass=0;pass<3;pass++)relaxFace(geometry.attributes.normal,.7,position);
 geometry.normalizeNormals();
 return geometry;
});
const complexions=new Map();
function complexion(skin){
 if(!complexions.has(skin))complexions.set(skin,painted({color:skin,vertexColors:true,roughness:.78}));
 return complexions.get(skin);
}
const shirtShape=sculpt([[.505,0,0],[.512,.133,.091],[.557,.122,.082],[.579,.129,.087],
 [.601,.126,.083],[.685,.14,.099,.003],[.735,.153,.108,.005],[.77,.163,.106,.004],
 [.796,.169,.099],[.813,.163,.095],[.828,.147,.088],[.844,.113,.077],
 [.854,.079,.067],[.866,.058,.056],[.867,0,0]],28);
const neckline=sculpt([[.832,0,0],[.838,.088,.076],[.848,.083,.074],
 [.858,.076,.07],[.865,.066,.061],[.866,.052,.05],[.858,.045,.044]],32);
const throat=sculpt([[.838,.08,.062],[.859,.061,.052],[.876,.05,.046],
 [.9,.047,.045],[.928,.051,.048],[.948,.055,.051]],24);
const spectacleRim=new T.TorusGeometry(1,.084,7,36);
const stemGlass=sculpt([[0,0,0],[.005,.038,.038],[.009,.032,.032],[.014,.006,.006],[.065,.005,.005],[.078,.029,.029],[.103,.04,.04],[.137,.032,.032],[.137,.028,.028],[.104,.035,.035],[.07,0,0]]);
const winePour=sculpt([[.073,0,0],[.078,.0295,.0295],[.09,.036,.036],[.103,.0404,.0404],[.111,.0388,.0388],[.112,0,0]],32);
const cruet=sculpt([[0,0,0],[.002,.043,.043],[.145,.043,.043],[.17,.04,.04],[.192,.02,.02],[.254,.016,.016],[.26,.019,.019],[.268,.019,.019],[.27,0,0]]);
const china=sculpt([[0,0,0],[0,.065,.065],[.004,.078,.078],[.019,.105,.105],[.023,.106,.106],[.024,.099,.099],[.012,.076,.076],[.01,0,0]],28);
const bolster=sculpt([[-.264,0,0],[-.256,.039,.069],[-.212,.052,.081],
 [.14,.049,.081],[.234,.045,.079],[.269,.036,.068],[.277,0,0]],16);
const flame=sculpt([[0,0,0],[.004,.009,.009],[.013,.011,.011],[.025,.007,.007,.001,.001],[.041,.003,.003,0,.004],[.052,0,0,0,.003]],18);
const candleBase=sculpt([[0,0,0],[.002,.053,.053],[.013,.051,.051],[.021,.032,.032],
 [.037,.015,.015],[.068,.014,.014],[.082,.038,.038],[.091,.038,.038],[.092,0,0]]);
const cushion=sculpt([[0,0,0],[.005,.125,.194],[.044,.129,.2],[.061,.114,.187],[.068,0,0]]);

const glowPlane=new T.PlaneGeometry(1,1);
const tableLight=new T.MeshBasicMaterial({color:0xff9f42,map:shadowTexture().map,transparent:true,
 blending:T.AdditiveBlending,opacity:.3,depthWrite:false});
tableLight.map=tableLight.map.clone();
const glowBytes=tableLight.map.image.data.slice();
for(let i=0;i<glowBytes.length;i+=4)glowBytes[i]=glowBytes[i+1]=glowBytes[i+2]=255;
tableLight.map.source=new T.Source({data:glowBytes,width:64,height:64});
tableLight.map.needsUpdate=true;
function piece(g,name){
 name={Folding:'Cafe',Grand:'Booth'}[name]||name;
 contact(g,1.7);
 if(decor(g,name))return;


 if(isDining(name)){
 const booth=name==='Booth',cafe=name==='Cafe';
 box(g,wood,0,.24,0,.11,.48,.11);box(g,wood,0,.49,0,.55,.07,.68,cafe?round:cube);
 if(!booth&&!cafe){
   const cloth=fabrics[fabric];
   box(g,cloth[3],0,.527,0,.238,.005,.695).material=textile(cloth[3],'linen');
   for(const side of [-1,1]){
     for(const n of [.092,.104])box(g,cloth[2],side*n,.53,0,.003,.001,.695);
     box(g,cloth[3],0,.461,side*.345,.238,.135,.006).material=textile(cloth[3],'linen');
     for(const x of [-.104,-.092,.092,.104])box(g,cloth[2],x,.461,side*.349,.003,.135,.001);
     box(g,cloth[2],0,.413,side*.349,.238,.003,.001);
     box(g,cloth[2],side*.151,.531,0,.242,.004,.323).material=textile(cloth[2],'linen');
   }
 }
 for(const j of [-1,1]){
 if(booth){
 box(g,wood,j*.38,.17,0,.23,.28,.84);
 box(g,fabrics[fabric][3],j*.38,.31,0,.24,.062,.84);
 box(g,wood,j*.495,.52,0,.055,.49,.86);
 for(let n=-2;n<=2;n++){
   box(g,fabrics[fabric][3],j*.46,.47,n*.164,1,1,1,bolster);
   for(const y of [.44,.622])box(g,0xa5733c,j*.413,y,n*.164,.013,.02,.02,ball);
 }
 for(const edge of [-1,1]){
   box(g,0x553328,j*.47,.46,edge*.413,.102,.56,.024);
   box(g,brass,j*.422,.46,edge*.429,.009,.528,.008);
 }
 box(g,0x553328,j*.38,.19,0,.237,.182,.85);
 box(g,brass,j*.38,.267,0,.24,.009,.852);
 box(g,0x553328,j*.46,.76,0,.113,.039,.878);
 box(g,brass,j*.46,.742,0,.115,.009,.88);
 box(g,fabrics[fabric][2],j*.151,.527,0,.238,.005,.35).material=textile(fabrics[fabric][2],'linen');
 box(g,0x553328,0,.484,j*.341,.554,.064,.012);
 box(g,brass,0,.498,j*.348,.549,.005,.004);
 box(g,fabrics[fabric][3],0,.484,j*.354,.132,.105,.008);
 for(const side of [-1,1])box(g,cream,.053*side,.484,j*.359,.006,.105,.003);
 }else{
 for(const side of [-1,1])for(const k of [-1,1])box(g,wood,j*.38+side*.08,.144,k*.15,.038,.28,.038);
 box(g,cafe?0x864129:green,j*.38,.256,0,1,1,1,cushion);
 for(const k of [-1,1])box(g,wood,j*.48,.463,k*.164,.038,.366,.04);
 box(g,wood,j*.48,.619,0,.046,.076,.39);
 for(let k=-1;k<=1;k++)box(g,wood,j*.48,.45,k*.084,.023,.27,.023);
 }
 for(const k of [-1,1]){
   box(g,0xd7d3c9,j*.18,.544,k*.117,.11,.009,.012);
   box(g,0xd7d3c9,j*.11,.544,k*.117,.05,.012,.022);
 }
 box(g,0xfff9ee,j*.155,.535,0,1,1,1,china);
 box(g,0xe4d7b4,j*.143,.535,-.221,1,1,1,stemGlass);
 box(g,0x862139,j*.143,.535,-.221,1,1,1,winePour);
 box(g,0x4e0e24,j*.143,.648,-.221,.076,.003,.076,round);
 for(const side of [-1,1])box(g,0xfff4d1,j*.143+.018,.64,-.221+side*.036,.004,.044,.003,ball);
 }
 if(booth){
   box(g,fabrics[fabric][3],0,.528,0,.132,.005,.71);
   for(const j of [-1,1])box(g,cream,j*.053,.531,0,.006,.002,.71);
 }
 box(g,brass,0,.535,.22,1,1,1,candleBase);
 box(g,cream,0,.66,.22,.045,.081,.045,round);
 box(g,0x35231a,0,.704,.22,.004,.017,.004,round);
 box(g,0xffecad,0,.706,.22,1,1,1,flame);
 // Small warm pool on the wax, linen and plates, using a shared radial map.
 const halo=new T.Mesh(glowPlane,tableLight);g.add(halo);halo.position.set(0,.539,.18);
 halo.rotation.x=-Math.PI/2;halo.scale.set(.54,.46,1);

 box(g,0x213c28,0,.536,-.21,1,1,1,cruet);
 box(g,cream,0,.632,-.21,.088,.083,.088,round);
 for(const y of [.598,.665,.771])box(g,brass,0,y,-.21,y>.7?.035:.089,.003,y>.7?.035:.089,round);
 for(const side of [-1,1]){
   box(g,0x71232a,0,.643,-.21+side*.044,.028,.028,.003,ball);
   for(let i=0;i<3;i++)box(g,0x704524,0,.621-i*.005,-.21+side*.044,.032-.006*i,.002,.001);
 }
 box(g,0x71232a,0,.79,-.21,.041,.047,.041,round);
 }else{
 if(name==='Cold'){
   // Reach-in refrigerator, two inset doors and top-mounted compressor.
   const steel=0xbccfd2,trim=0x53636d,seal=0x253441;
   box(g,seal,0,.068,0,.79,.12,.69);
   box(g,trim,0,.707,-.035,.904,1.254,.735);
   for(const j of [-1,1]){
     box(g,steel,j*.449,.712,-.037,.019,1.254,.736);
     box(g,seal,j*.223,.632,.35,.441,1.045,.052);
     box(g,steel,j*.222,.636,.383,.428,1.017,.049);
     box(g,0xdce8e6,j*.222,1.139,.41,.421,.009,.008);
     box(g,trim,j*.045,.678,.409,.044,.529,.015);
     for(const y of [.445,.911])box(g,seal,j*.045,y,.446,.021,.026,.069);
     box(g,0xe5ece5,j*.045,.678,.483,.028,.508,.028,round);
     for(const y of [.204,1.074])box(g,trim,j*.433,y,.395,.027,.078,.041);
   }
   box(g,seal,0,.632,.404,.014,1.044,.011);
   box(g,steel,0,1.25,.369,.9,.188,.081);
   box(g,seal,-.094,1.25,.414,.646,.143,.011);
   for(let i=0;i<6;i++)box(g,trim,-.094,1.193+i*.023,.426,.634,.011,.019).rotation.x=-.25;
   box(g,seal,.337,1.253,.419,.162,.09,.018);
   for(const y of [1.225,1.252,1.279])box(g,0x62ffce,.315,y,.43,.032,.006,.004);
   for(const y of [1.238,1.266])box(g,0x62ffce,.33,y,.43,.006,.027,.004);
   box(g,0x62ffce,.352,1.277,.431,.011,.011,.006,ball);
   return;
 }
 const h=.61;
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
 if(name==='Prep'){
   box(g,0xdab282,0,.657,.07,.65,.026,.44);
   for(const x of [-.18,-.074,.045]){
     box(g,red,x,.722,.13,.108,.102,.111,ball);
     box(g,0x517133,x,.773,.13,.048,.018,.042,ball);
   }
   box(g,0xcbd2c9,.18,.686,.07,.07,.012,.2);
   box(g,dark,.18,.688,.228,.035,.025,.117);
 }
 if(name==='Pass')box(g,cream,0,.75,0,.38,.22,.38,round);
 }
}
// Figures use local shoulder, elbow, hip and knee pivots. Forward is +Z.
// Shared garment and hair meshes. Limb origins are the animation pivots.
// Shared rest-pose surfaces. Each side occupies five consecutive bones
// (upper arm, elbow, thigh, knee, shoe) in the same character skeleton.
function joint(parent,name,x,y){
 const b=new T.Bone();b.name=name;b.position.set(x,y,0);parent.add(b);return b;
}
const clothCache=new Map();
function textile(color,kind='twill'){
 const key=kind+color;
 if(!clothCache.has(key))clothCache.set(key,painted({color,map:surface(kind),roughness:.88}));
 return clothCache.get(key);
}
function tailored(rings,start,hinge){
 // Retarget the CC0 helper-tights limb contours to the game's bone lengths.
 // Smooth blending keeps sleeve cuffs, hand sockets and shoe joints aligned.
 const legs=hinge===-thighLength;
 const fitted=rings.map(([y,w,d,z=0,x=0])=>{
   if(!w||!d||y>0)return [y,w,d,z,x];
   const below=y<hinge, set=humanFit[legs?(below?'shin':'thigh'):(below?'foreArm':'upperArm')];
   const length=below?(legs?shinLength:.166):-hinge;
   const t=T.MathUtils.clamp(below?(hinge-y)/length:-y/length,0,1);
   const i=Math.min(9,Math.floor(t*10)),f=t*10-i;
   const taper=Math.sin(Math.PI*t)*.29;
   const fit=k=>1+taper*(T.MathUtils.clamp(T.MathUtils.lerp(set[i][k],set[i+1][k],f),.66,1.45)-1);
   return [y,w*fit(0),d*fit(1),z,x];
 });
 const geom=sculpt(fitted,24),indices=[],weights=[];
 const pos=geom.attributes.position,uv=geom.attributes.uv;
 for(let i=0;i<pos.count;i++){
   const y=pos.getY(i);
   // Bias folds across the compressed side of a sleeve or trouser knee.
   const knee=hinge===-thighLength,angle=(i%24)*Math.PI/12;
   const fold=Math.exp(-(((y-hinge)/.088)**2))*.0021*Math.sin(y*102+2.1*Math.cos(angle));
   pos.setX(i,pos.getX(i)+fold*Math.sin(angle));
   pos.setZ(i,pos.getZ(i)+fold*Math.cos(angle));
   const ankle=knee&&y<-.385;
   const b=start+Number(ankle);
   const t=ankle?T.MathUtils.smoothstep(-y,.385,.56):T.MathUtils.smoothstep(hinge-y,-.051,.051);
   indices.push(b,b+1,0,0);weights.push(1-t,t,0,0);
   uv.setXY(i,(i%24)/24,y*2);
 }
 geom.computeVertexNormals();
 geom.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
 geom.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
 return geom;
}
// Keep local hand and menu coordinates independent of leg length.
const thighLength=.304,shinLength=.334,hipHeight=thighLength+shinLength;
const standingLift=hipHeight-.486;
const jacketTop=[[-.171,.036,.038],[-.147,.038,.041],[-.127,.037,.04],
 [-.077,.043,.046],[-.031,.046,.05],[-.005,.047,.055],[.013,.042,.049],[.027,.031,.036],[.035,.012,.017],[.036,0,0]];
const patterns=[0,5].map(i=>({
 long:tailored([[-.325,0,0],[-.319,.025,.027],[-.296,.027,.03],[-.28,.026,.028],
   [-.248,.032,.036],[-.217,.035,.038],[-.202,.034,.038],[-.187,.037,.04],...jacketTop],i,-.171),
 short:tailored([[-.146,0,0],[-.143,.042,.045],[-.134,.042,.045],...jacketTop.slice(2)],i,-.171),
 bare:tailored([[-.337,0,0],[-.33,.019,.021],[-.297,.021,.023],[-.255,.029,.032],
   [-.227,.032,.034],[-.185,.029,.033],[-.171,.03,.033],[-.15,.03,.033],[-.135,.028,.031],[-.12,0,0]],i,-.171),
 pants:tailored([[-.587,0,0],[-.58,.042,.042],[-.569,.043,.043],[-.555,.039,.038],
   [-.511,.037,.041,-.004],[-.46,.042,.049,-.008],[-.411,.048,.055,-.009],
   [-.373,.046,.052,-.007],[-.338,.041,.046],[-.313,.042,.05,.004],
   [-.296,.044,.051,.006],[-.27,.043,.05,.004],[-.23,.047,.053,.002],
   [-.172,.053,.065],[-.106,.057,.073],[-.059,.06,.077],[0,.059,.075],
   [.045,.047,.051],[.06,0,0]],i+2,-thighLength)
}));
function dress(g,shirt,pants,skin,formal){
 const bones=g.arms.flatMap((arm,i)=>[arm,arm.elbow,g.legs[i],g.legs[i].knee,g.legs[i].knee.shoe]);
 g.updateMatrixWorld(true);
 const skeleton=g.rig=new T.Skeleton(bones);
 function garment(pattern,material,pivot){
   const m=new T.SkinnedMesh(pattern,material);
   m.position.copy(pivot.position);g.add(m);
   m.bind(skeleton,pivot.matrixWorld);
   m.frustumCulled=false;m.castShadow=m.receiveShadow=true;
 }
 patterns.forEach((pat,i)=>{
   garment(formal?pat.long:pat.short,textile(shirt),g.arms[i]);
   if(!formal)garment(pat.bare,finishMaterial(skin),g.arms[i]);
   garment(pat.pants,textile(pants,'pinstripe'),g.legs[i]);
 });
 g.addEventListener('removed',()=>skeleton.dispose());
}
// Shared CC0 hand mesh in elbow space. Mirror winding with the wrist.
const handShapes=[-1,1].map(side=>{
 const mesh=new T.BufferGeometry(),[xyz,index]=handData;
 const points=xyz.map((n,i)=>n*(i%3===0?side:1)/1e5);
 mesh.setAttribute('position',new T.Float32BufferAttribute(points,3));
 mesh.setIndex(side===1?index:index.slice().reverse());
 // Curl each finger around the utensil, progressively from its knuckle.
 const grip=new Float32Array(points.length);
 for(let i=0;i<grip.length;i+=3){
   const t=Math.max(0,-points[i+1]-.192);
   const q=T.MathUtils.smoothstep(t,0,.044);
   grip[i]=-side*q*.029;
   grip[i+1]=q*.037;
   grip[i+2]=-q*.003;
 }

 mesh.morphTargetsRelative=true;
 mesh.morphAttributes.position=[new T.Float32BufferAttribute(grip,3)];
 mesh.computeVertexNormals();
 return mesh;
});
// Sweep the hairline around the temples, down behind the ears and
// over the crown. Fine fluting follows the part instead of separate clumps.
function hairCap(style){
 const xyz=[],idx=[],uv=[],rows=16,n=72;
 for(let r=0;r<=rows;r++)for(let j=0;j<n;j++){
   const t=r/rows,a=2*Math.PI*j/n,front=Math.cos(a),side=Math.sin(a);
   const line=.076+.061*front+.017*Math.sin(a*2+style)*Math.max(0,front)
     -.015*Math.exp(-(((front-.17)/.13)**2));
   const start=Math.asin((line-.104)/.113);
   const theta=start+(Math.PI/2-start)*t;
   const w=Math.sin(a*28+t*6)*.0015+Math.sin(a*12+t*4)*.002;
   const sweep=Math.sin(Math.PI*t)*(style%2?1:-1);
   const lift=[-.004,.004,-.005,-.008,.002,-.003][style];
   const radius=Math.cos(theta)*(r===0?.92:1);
   xyz.push((.092+w)*side*radius+sweep*.006,
     .104+(.118+lift+w)*Math.sin(theta)+Math.max(0,front)*.01*Math.abs(sweep),
     (.114+w)*front*radius-.006);
   uv.push(j/n,t);
   if(r){
     const a0=(r-1)*n+j,b=(r-1)*n+(j+1)%n;
     idx.push(a0,b,a0+n,b,b+n,a0+n);
   }
 }
 const geo=new T.BufferGeometry();geo.setIndex(idx);
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
 return geo;
}
// Striations follow each lock from root to tip. One texture shared across cuts.
const hairFiber=(()=>{
 const bytes=new Uint8Array(256*256*4);
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){
   const u=x+.82*Math.sin(y*.031+x*.065);
   const l=208+16*Math.sin(u*1.25)+11*Math.sin(u*.613)+10*Math.sin(u*2.53)+9*Math.sin(y*.04);
   bytes.set([l,l,l,255],(y*256+x)*4);
 }
 const tex=new T.DataTexture(bytes,256,256);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;
 tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex;
})();
const hairMats=new Map();
function strands(parent,c,geometry){
 if(!hairMats.has(c))hairMats.set(c,painted({color:c,map:hairFiber,roughness:.53}));
 const o=box(parent,c,0,0,0,1,1,1,geometry);o.material=hairMats.get(c);
}
const cuts=Array.from({length:6},(_,i)=>hairCap(i));
const brows=portraits.map(({brow})=>[-1,1].map(side=>{
 const pts=brow.map(([x,y,z])=>new T.Vector3(side*x/10000,y/10000,z/10000+.002));
 return new T.TubeGeometry(new T.CatmullRomCurve3(pts),8,.0028,5,false);
}));
// Tapered, swept clumps give each cut a readable outline. Batch the locks
// into one indexed mesh per colour so a full dining room stays affordable.
function locks(paths){
 const pos=[],idx=[],uv=[];
 for(const [width,points] of paths){
   const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
   const n=20,k=12,frame=path.computeFrenetFrames(n,false);
   for(let r=0;r<=n;r++){
     const t=r/n,p=path.getPointAt(t);
     const radius=width*Math.pow(Math.sin(Math.PI*t),.55)*(1.22-.54*t);
     const start=pos.length/3;
     for(let j=0;j<k;j++){
       const a=j*Math.PI*2/k;
       const q=p.clone().addScaledVector(frame.normals[r],radius*Math.cos(a))
         .addScaledVector(frame.binormals[r],radius*Math.sin(a));
       pos.push(q.x,q.y,q.z);uv.push(j/k,t);
       if(r){
         const b=start+j,c=start+(j+1)%k;
         idx.push(b-k,c-k,b,c-k,c,b);
       }
     }
   }
 }
 const geo=new T.BufferGeometry();geo.setIndex(idx);
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.computeVertexNormals();return geo;
}
function haircut(type){
 const body=[],accent=[];
 const long=type==='bob',curl=type==='curl';
 if(curl){
   for(let i=0;i<13;i++){
     const a=i*2.4,r=.027+.023*Math.sin(i*1.6);
     const x=r*Math.cos(a),z=r*Math.sin(a)-.058;
     body.push([.032,[[0,.165,-.044],[x,.222,z],[x*1.39,.247+.012*Math.sin(a),z-.028],[x*1.32,.194,z-.061],[x,.17,z]]]);
   }
 }
 for(const j of [-1,1]){
   if(long){
     for(let i=0;i<5;i++){
       const z=.036-i*.032,x=j*(.084-.003*i);
       const end=-.078+.016*Math.cos(i*1.21+j);
       body.push([.027+i*.001,[[x*.43,.192,z],[x*.93,.123,z],[x*1.11,.06,z-.007],[x*1.05,.012,z-.012],[x*1.12,end+.027,z+.003],[x*.93,end,z+.021]]]);
       if(i%2===0)accent.push([.0012,[[x,.153,z+.009],[x*1.32,.081,z-.021],[x*1.35,.035,z-.023],[x*1.15,.009,z-.022]]]);
     }
   }
   if(curl)body.push([.008,[[j*.055,.154,.065],[j*.079,.13,.06],[j*.069,.105,.072],[j*.075,.083,.062],[j*.069,.06,.051]]]);
 }
 for(let i=0;i<6;i++){
   const x=.041-i*.007,z=.069-i*.018;
   const h=(curl?.188:long?.201:.199)+.006*Math.sin(i);
   body.push([.021,[[x,.148,z],[x-.025,h,z],[x-.062,h-.014,z+.006],[-.071,.147,z-.012],[-.074,.102,z-.034]]]);
   accent.push([.0012,[[x-.002,h+.008,z+.014],[x-.034,h+.021,z+.009],[x-.06,h+.005,z+.014],[-.083,.16,z+.008]]]);
 }
 body.push([.022,[[.023,.177,.076],[.049,.19,.064],[.079,.154,.041],[.078,.102,.013]]]);
 // Loose tapered strands soften the hairline and break the repeated outline.
 for(let i=0;i<6;i++){
   const h=.198+i*.0025,fall=(i%3)*.008;
   body.push([.002+i*.00035,[[.039,.161,.071],[.012,h,.08],[-.041,h-.021,.09],[-.077,.132-fall,.061],[-.073,.114-fall,.058]]]);
 }
 if(long)for(const j of [-1,1])for(let i=0;i<5;i++){
   const x=j*(.068+i*.003),y=-.061+i*.009;
   body.push([.004+i*.001,[[x,.15,.043],[x*1.2,.093,.055],[x*1.15,.038,.052],[x*1.28,y+.024,.067],[x*1.14,y,.068]]]);
 }
 return [locks(body),locks(accent)];
}
const hairstyles={bob:haircut('bob'),curl:haircut('curl'),sweep:haircut('sweep')};
const whiskers=locks([-1,1].flatMap(j=>[
 [.009,[[0,.036,.107],[j*.016,.036,.108],[j*.035,.027,.097],[j*.046,.019,.084]]],
 [.013,[[j*.072,.081,.015],[j*.066,.034,.029],[j*.046,.001,.059],[j*.022,-.013,.078],[0,-.016,.087]]],
 [.011,[[j*.048,.01,.068],[j*.024,-.006,.086],[0,-.013,.087],[0,-.023,.08]]]
]));
const loafer=sculpt([[-.268,0,0],[-.266,.044,.093,.038],[-.251,.045,.092,.038],
 [-.239,.044,.089,.036],[-.227,.041,.076,.026],[-.207,.039,.057,.012],[-.19,.04,.045],[-.186,0,0]],24);
const toque=sculpt([[.128,.094,.108],[.145,.096,.108],[.19,.097,.109],
 [.204,.108,.118],[.225,.109,.119],[.241,.094,.108],[.25,.054,.071],[.252,0,0]],36);
const apron=sculpt([[.304,0,0],[.305,.145,.108],[.333,.144,.108],[.453,.14,.104],[.535,.135,.099],[.541,0,0]],28);
// Cut a V-neck opening along the front of the fitted waistcoat.
const waistcoat=(()=>{
 const pos=[],uv=[],idx=[],base=shirtShape.attributes.position,n=32;
 // Each row terminates exactly on the lapel instead of dropping triangles.
 for(let row=1;row<=13;row++){
   const i=row*28,y=Math.max(.53,base.getY(i)),w=base.getX(i+7)*1.055;
   const center=base.getZ(i+7),d=(base.getZ(i)-center)*1.09;
   const gap=Math.asin(Math.min(.97,Math.max(0,(y-.64)*.42/w)));
   for(let j=0;j<=n;j++){
     const angle=gap+(2*Math.PI-2*gap)*j/n;
     pos.push(w*Math.sin(angle),y,d*Math.cos(angle)+center);uv.push(j/n,y*2);
     if(row>1&&j){
       const v=pos.length/3-1;
       idx.push(v-n-2,v-n-1,v-1,v-n-1,v,v-1);
     }
   }
 }
 const geo=new T.BufferGeometry();
 geo.setIndex(idx);geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();return geo;
})();
const pipedSeam=locks([-1,1].map(j=>[.005,[[j*.083,.844,.064],[j*.06,.792,.104],[j*.038,.72,.117],[0,.641,.105]]]));
// Paired guests share the standard animation rig. Outfits and accessories
// live on the moving bones and never participate in routing or billing.
const regulars=[
 {face:5,style:5,skin:0xe9a07c,hair:0xe7dbca,shirt:0x302b32,width:1.14,hat:'knit',beads:0x41b27a,beard:true},
 {face:7,style:4,skin:0xf4b795,hair:0xf4c177,shirt:0x453d49,width:1.08,cut:'bob',beads:0xd32646},
 {face:0,style:0,skin:0xe49a78,hair:0x382522,shirt:0x777a82,width:1.13,badge:0x7acbfa,beads:0x97dbff},
 {face:4,style:1,skin:0xf1b697,hair:0x75462d,shirt:0xfff2df,width:1,cut:'straight',badge:0xf286ac,beads:0x84d3db},
 {face:4,style:0,skin:0xefa989,hair:0x34201e,shirt:0xb9b3ac,width:.95,cut:'long'},
 {face:0,style:0,skin:0xe4a17a,hair:0x342020,shirt:0xffedcf,width:1.06,hat:'cap',beard:true}
];
const knitHat=sculpt([[.125,.091,.111],[.15,.102,.12],[.198,.098,.108],
 [.236,.077,.081,-.022,-.018],[.252,.052,.048,-.047,-.052],[.23,0,0,-.078,-.094]],32);
const capCrown=sculpt([[.125,.094,.108],[.166,.096,.115],[.207,.077,.092],[.222,.05,.065],[.229,0,0]],32);
const beadPath=new T.TubeGeometry(new T.CatmullRomCurve3([
 [-.075,.862,.04],[-.067,.8,.092],[-.037,.714,.113],[0,.689,.115],
 [.037,.714,.113],[.067,.8,.092],[.075,.862,.04]].map(p=>new T.Vector3(...p))),28,.004,6,false);
const fineChain=new T.TubeGeometry(new T.CatmullRomCurve3([
 [-.063,.864,.031],[-.06,.834,.085],[-.038,.799,.102],[0,.768,.115],
 [.038,.799,.102],[.06,.834,.085],[.063,.864,.031]].map(v=>new T.Vector3(...v))),30,.002,6,false);
const ribbon=new T.TorusGeometry(.023,.01,7,16);
const longLocks=locks([-1,1].flatMap(j=>Array.from({length:5},(_,i)=>{
 const x=j*(.077+i*.004),z=.037-i*.028;
 return [.026,[[0,.195,z],[x,.131,z],[x*1.08,.05,z],[x*1.11,-.051,z+.018],[x*.88,-.122,z+.041]]];
})));
const lowerLip=locks([[.0037,[[-.025,.004,-.005],[-.013,-.002,.001],[0,-.003,.002],[.013,-.002,.001],[.025,.004,-.005]]]]);
const eyelid=locks([[.0019,[[-.021,-.001,0],[-.012,.006,.003],[0,.008,.004],[.012,.006,.003],[.021,-.001,0]]]]);
const collar=sculpt([[-.044,0,0,.004],[-.013,.026,.009,.003],[.022,.038,.01],[.04,.024,.008,-.005],[.042,0,0]],24);
const smileLine=locks([[.0022,[[-.028,.006,-.006],[-.015,.001,-.001],[0,0,0],[.015,.001,-.001],[.028,.006,-.006]]]]);
function dressRegular(g,look){
 const h=g.head;
 if(look.hat==='knit'){
   box(h,0xb8293b,0,0,0,1,1,1,knitHat).material=textile(0xb8293b);
   box(h,cream,0,.143,0,.211,.041,.25,round);
   for(const y of [.129,.157])box(h,red,0,y,0,.213,.005,.252,round);
   box(h,cream,-.092,.231,-.075,.063,.063,.063,ball);
 }else if(look.hat==='cap'){
   box(h,0x514833,0,0,0,1,1,1,capCrown);
   box(h,0x493e2e,0,.136,.099,.194,.016,.153,ball).rotation.x=.09;
   box(h,0x726047,0,.229,0,.023,.013,.023,ball);
 }
 if(look.beads){
   box(g,look.beads,0,0,0,1,1,1,beadPath);
   if(look.hat)box(g,0x009278,0,.66,.115,.032,.055,.023,ball);
 }
 if(look.badge){
   const j=look.badge===0xf286ac?1:-1;
   box(g,look.badge,j*.09,.772,.105,1,1,1,ribbon);
   box(g,0xfff0dc,j*.09,.772,.105,.034,.034,.022,ball);
   for(const side of [-1,1])box(g,look.badge,j*.09+side*.012,.722,.108,.018,.065,.005).rotation.z=side*.22;
 }
}
function person(c,chef=false,id=0,staffIndex=0,look=null){
 const variant=id||staffIndex;
 const g=group(people),skin=look?.skin??([0xe7ac8b,0xb97050,0xf1c09e,0xd18a62,0x975439,0xdf9d78][(variant+Math.floor(variant/6)*2)%6]);
 const style=look?.style??(id?(id+Math.floor((id-1)/8)*3)%6:[0,2,3,1,4,5][staffIndex%6]);
 const model=look?.face??(id?[4,1,3,0,5,2,6,7][(id-1)%8]:[0,1,6,4,3,2][staffIndex%6]);
 const build=(look?.width??(id?[1,.94,1.05,.97,1.08,.91][variant%6]:chef?1.03:.95))*.91;
 const hair=look?.hair??([0x352224,0x522c21,0x271e22,0x754027,0xc4894e,0x858092][style]);
 const sheen=[0x51322c,0x763f29,0x453138,0x975636,0xe6af6b,0xeac59e][style];
 const shirt=look?.shirt??(id?[c,0x714e78,0x305985,0x945331,0x295546,c,0xe4992a][id%7]:chef?0xfdf2db:0xffe8c4);
 const pants=id%3?0x273044:0x322a29;
 g.blink=[];g.offset=variant*1.873;
 contact(g,.55);
 g.userData.lift=standingLift;
 g.shadow=g.children[0];g.shadow.position.y=.012-standingLift;
 // Torso, tailored waist and collar.
 box(g,pants,0,.49,0,.254,.167,.19,ball);
 box(g,shirt,0,0,0,1,1,1,shirtShape).material=textile(shirt);
 box(g,skin,0,0,0,1,1,1,throat);
 box(g,id?0x513327:dark,0,.534,0,.275,.043,.193,round);
 box(g,brass,0,.532,id?.092:.106,.036,.024,.008);
 g.userData.regular=look?regulars.indexOf(look):-1;
 const formal=!look&&(!id||style===3||style===5);
 if(formal){
   for(const j of [-1,1]){
     box(g,0xfff7e6,j*.041,.828,.08,1,1,1,collar).rotation.z=j*.36;
   }
   if(!chef){
     const cloth=id?0x273044:c;
     box(g,cloth,0,0,0,1,1,1,waistcoat).material=textile(cloth);
     box(g,cloth,0,0,0,1,1,1,pipedSeam);
   }
   if(!chef)for(const j of [-1,1])box(g,0x6b2330,j*.024,.807,.105,.057,.037,.023,ball).rotation.z=j*.16;
   box(g,chef?red:0x441526,0,.807,.109,.026,.029,.023,ball);
   for(let k=0;k<4;k++){
     const z=[.112,.105,.096,.09][k];
     for(const col of chef?[-1,1]:[0])box(g,chef?dark:brass,col*.039,.743-.05*k,z-.004*Math.abs(col),.013,.013,.011,ball);
   }
 }else{
   box(g,shirt,0,0,0,1,1,1,neckline).material=textile(shirt);
   if(!look&&(style===2||style===4)){
     box(g,brass,0,0,0,1,1,1,fineChain);
     box(g,brass,0,.759,.115,.023,.032,.012,ball);
   }
 }
 if(!id){
   box(g,chef?0x26333f:c,0,0,0,1,1,1,apron).material=textile(chef?0x26333f:c);
   box(g,dark,0,.533,0,.279,.035,.208,round);
 }
 const head=g.head=group(g);head.position.y=.905;
 const {eye:spacing,lip}=portraits[model];

 const face=g.face=new T.Mesh(faces[model],complexion(skin));
 face.castShadow=face.receiveShadow=true;head.add(face);
 g.mouth=box(head,0x59202b,0,lip[1]/10000,lip[2]/10000+.001,.044,.003,.007,ball);
 g.teeth=box(head,0xffecd3,0,lip[1]/10000+.001,lip[2]/10000+.005,.032,.004,.003,ball);
 g.teeth.visible=false;
 box(head,0x7b3532,0,lip[1]/10000,lip[2]/10000+.003,1,1,1,smileLine);
 for(const j of [-1,1]){
   const eye=group(head,j*spacing/10000,.0875);eye.position.y=.089;eye.rotation.y=j*.17;
   const white=box(eye,0xfff7ee,0,0,.001,.037,.015,.016,ball);
   const iris=box(eye,[0x573525,0x335557,0x624834][variant%3],-j*.001,0,.008,.016,.015,.007,ball);
   const glint=box(eye,0xfff8e4,-.003,.003,.014,.005,.005,.003,ball);
   g.blink.push(white,iris,glint);
   const pupil=box(eye,0x181419,-j*.001,0,.011,.011,.012,.003,ball);
   g.blink.push(pupil);
   (g.gaze??=[]).push({iris,pupil,glint,x:iris.position.x});
   box(eye,0x351d21,0,0,.007,1,1,1,eyelid).rotation.z=j*.09;
   box(head,hair,0,0,0,1,1,1,brows[model][j<0?0:1]);
 }
 if(!look&&id&&id%5===0){
   for(const side of [-1,1]){
     const lens=group(head,side*.036,.103);lens.position.y=.09;
     box(lens,0x392c26,0,0,0,.028,.020,.025,spectacleRim);
     box(head,dark,side*.075,.094,.051,.004,.004,.107).rotation.y=-side*.22;
   }
   box(head,dark,0,.095,.104,.021,.003,.003);
 }
 if(!look&&id&&id%5===1)for(const j of [-1,1])box(head,brass,j*.079,.052,.006,.01,.023,.01,ball);
 if(!look?.beard)box(head,[1,2,4,7].includes(model)?0xb65551:0x9e5144,0,lip[1]/10000-.001,lip[2]/10000+.002,1,1,1,lowerLip);
 const long=[1,2,4,7].includes(model);
 const cut=look?.cut==='bob'?'bob':long?(style===2?'curl':'bob'):'sweep';
 strands(head,hair,cuts[style]);
 if(!chef){
   const [base,glints]=hairstyles[cut];
   if(look?.cut==='straight'||look?.cut==='long'){
     box(head,hair,0,.125,-.017,.187,.177,.179,ball);
     box(head,hair,0,0,0,1,look.cut==='long'?1.1:.94,1,longLocks);
   }else if(!look?.hat){
     strands(head,hair,base);
     strands(head,sheen,glints);
   }
   if(look)dressRegular(g,look);
   if(look?look.beard:model===5||model===3)box(head,hair,0,lip[1]/10000-.02,lip[2]/10000-.099,1,1,1,whiskers);
 }
 if(chef){
   box(head,0xfffbef,0,0,0,1,1,1,toque);
   box(head,0xefe4cb,0,.154,0,.198,.041,.224,round);
   box(head,0x913d32,0,.137,0,.199,.008,.225,round);
 }
 g.arms=[];g.legs=[];
 for(const j of [-1,1]){
   const side=j<0?'Left':'Right';
   const arm=joint(g,side+'Arm',j*.14,.792);
   const elbow=arm.elbow=joint(arm,side+'ForeArm',0,-.171);
   if(formal)box(elbow,cream,0,-.145,0,.059,.032,.066,round);
   else if(j===-1)box(elbow,brass,0,-.138,0,.056,.013,.061,round);
   arm.hand=box(elbow,skin,0,0,0,1,1,1,handShapes[j<0?0:1]);
   g.arms.push(arm);
   const leg=joint(g,side+'Thigh',j*.06,.486);
   const knee=leg.knee=joint(leg,side+'Shin',0,-thighLength);
   const shoe=knee.shoe=joint(knee,side+'Foot',0,0);
   box(shoe,0x38262a,0,.268-shinLength,0,1,1,1,loafer);
   box(shoe,0x221c1a,0,.008-shinLength,.038,.091,.016,.186,round);
   g.legs.push(leg);
 }
 dress(g,shirt,pants,skin,formal);
 g.scale.set(build,1,1+(build-1)*.7);
 head.scale.set(.83/build,.824,.83/g.scale.z);
 if(look){
   const index=g.userData.regular;
   head.scale.x*=[1.14,1.16,1.14,1.07,.98,1.09][index];
   head.scale.y*=[.96,.96,.98,1,1.01,.97][index];
 }
 if(id){
   g.fork=group(g);g.fork.visible=false;
   box(g.fork,0xe1ded6,0,0,.023,.011,.009,.148);
   for(let i=-1;i<=1;i++)box(g.fork,0xe1ded6,i*.009,0,.106,.005,.006,.04);
   g.morsel=box(g.fork,0xc58438,0,.009,.104,.033,.027,.033,ball);
   g.book=group(g,0,.255);g.book.position.y=.759;g.book.rotation.x=-.26;
   for(const j of [-1,1]){
     box(g.book,0x722917,j*.07,0,0,.144,.188,.013).rotation.y=j*.32;
     box(g.book,brass,j*.07,.024,.012,.085,.012,.008).rotation.y=j*.32;
     box(g.book,cream,j*.07,0,-.012,.135,.18,.004).rotation.y=j*.32;
     for(let i=0;i<5;i++)box(g.book,0x604231,j*.07,.053-i*.025,-.017,.086,.004,.003).rotation.y=j*.32;
   }
 }else{
   g.tray=group(g,0,.298);g.tray.position.y=.665;g.tray.scale.setScalar(.86);
   g.tray.food=group(g.tray);
   box(g.tray,wood,0,0,0,.44,.025,.44,round);
   for(const j of [-1,1]){
     box(g.tray,cream,.1*j,.027,0,.19,.022,.19,round);

   }
 }
 return g;
}

// Everything whose size depends on how deep the building is. Extending the building runs it again.
function buildRoom(){
 const D=roomDepth,c=(D-7)/2,F=D-3.44;
 structure.clear();tiles.length=pendants.length=0;viewpoints.length=6;scene.userData.night=null;
 const lamps=[[-3.35,-.85],[.2,-.85],[3.35,-.85]];
 for(let z=2.6;z<D-4&&lamps.length<7;z+=3.6)lamps.push([-2.2,z],[2.2,z]);
 if(D>8)viewpoints.push([-.94,1.38,F-.27,-.68,.62,F-4.1]);
box(structure,0x644132,0,-.21,c,9.25,.32,D+.25);
for(let i=0;i<9*D;i++){
 const [x,z]=point(i);
 const o=box(structure,i===entrance?green:i<kitchenEnd?(i%2?0x899f91:0xe8dfc3):[0xc98151,0xd89460,0xcf8956][(i*7+Math.floor(i/9))%3],x,-.032,z,.992,.06,.992);
 o.userData.i=i;tiles.push(o)
}
// Narrow walnut boards follow the long axis of the dining room.
boards=group(structure);
for(let row=0;row<4*(D-kitchenRows);row++){
 const z=kitchenRows-3.375+row*.25;
 for(let x=-4.5;x<4.5;){
   const width=Math.min(4.5-x,x===-4.5?1+row%3:3);
   box(boards,[0xb97144,0xc77b4d,0xd38d5a,0xb76c44][(row*3+Math.round(x+4.5))%4],
       x+width/2,0,z,width-.012,.005,.242);
   boards.children.at(-1).userData.wood=boards.children.at(-1).material.color.getHex();x+=width;
 }
}
const door=group(structure,0,F);
for(const j of [-1,1]){
 box(door,green,.53*j,.59,0,.085,1.2,.11);
 box(door,brass,.53*j,1.19,0,.12,.08,.14);
}
doorLeaf=group(door,-.48);
box(doorLeaf,green,.48,.23,0,.96,.46,.07);
for(const x of [.03,.93])box(doorLeaf,green,x,.83,0,.06,.77,.07);
box(doorLeaf,green,.48,1.17,0,.96,.08,.07);
box(doorLeaf,brass,.82,.44,.065,.075,.075,.075,ball);
box(door,wood,0,1.28,0,1.2,.14,.15);
box(door,green,0,.009,-.52,.99,.014,.95);
for(const k of [-1,1])box(door,brass,0,.02,-.52+k*.39,.88,.01,.025);
walls=[group(structure,0,-3.56),group(structure,-4.56,c)];walls[1].rotation.y=Math.PI/2;
walls.forEach((g,i)=>{
 const w=i?D:9;
 box(g,0xd09c77,0,1.08,0,w,2.16,.12);
 for(let row=0;row<7;row++){
   for(let x=-w/2;x<w/2-.01;){
     const width=Math.min(w/2-x,row%2&&x===-w/2?.25:.5);
     box(g,[0x9e4934,0xae5138,0xc66a48,0x924331][(row+Math.round(x*2)+40)%4],x+width/2,.94+.183*row,.072,width-.016,.167,.04);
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
for(const [x,z] of lamps){
 const lamp=group(walls[0],x,z+3.56);
 box(lamp,dark,0,2.29,-(z+3.56)/2,.035,.04,z+3.56);
 box(lamp,dark,0,2.04,0,.025,.53,.025);
 box(lamp,brass,0,1.84,0,.26,.17,.26,round);
 box(lamp,green,0,1.75,0,.51,.095,.51,round);
 box(lamp,0xffecad,0,1.66,0,.24,.22,.24,ball).material.emissive.setHex(0xffae42);
 const light=new T.PointLight(0xffb55a,2.8,3.8);light.position.y=1.55;lamp.add(light);pendants.push(light);
}
// The cutaway gains its other two walls and ceiling at eye level.
shell=group(structure);shell.visible=inside;
function timber(x,y,z,w,h,d){
 const beam=box(shell,0x57341f,x,y,z,w,h,d);beam.castShadow=false;return beam
}
const ceiling=box(shell,0xdab282,0,2.45,c,9.45,.1,D+.48);
ceiling.castShadow=false;
for(let i=-4;i<=4;i+=2)timber(i,2.33,c,.13,.17,D+.35);
for(const z of [-3.56,F])timber(0,2.26,z,9.32,.34,.23);
for(const x of [-4.57,4.57])timber(x,2.26,c,.19,.34,D+.2);
for(const j of [-1,1]){
 const panel=box(shell,0xd09c77,2.57*j,1.14,F+.02,3.96,2.26,.11);panel.castShadow=false;
 box(shell,green,2.57*j,.39,F-.07,3.96,.78,.11);
 const post=box(shell,0x57341f,j*.57,1.6,F-.01,.12,1.3,.18);post.castShadow=false;
}
timber(0,1.78,F+.01,1.13,.91,.15);
const east=box(shell,0xc47f52,4.57,1.15,c,.12,2.3,D+.1);east.castShadow=false;
box(shell,green,4.49,.4,c,.1,.8,D+.12).castShadow=false;
for(let z=-3;z<=D-4;z+=2){
 timber(4.4,1.38,z,.12,1.06,1.62);
 box(shell,0x244957,4.32,1.38,z,.035,.95,1.49);
 timber(4.29,1.38,z,.04,.96,.052);
}
for(const w of walls){
 const width=w===walls[0]?9:D;
 for(let i=0;i<width;i+=2){
   const x=i-width/2+.5;
   box(w,0x57341f,x,1.1,.146,.113,2.2,.13);
   box(w,brass,x,1.34,.239,.11,.38,.085);
   box(w,0xffecad,x,1.44,.3,.124,.253,.14,round);
   for(const y of [1.305,1.58])box(w,brass,x,y,.3,.151,.032,.161,round);
 }
 for(const o of w.children.slice()){
   if(o.material?.color.getHex()!==0x437080)continue;
   const x=o.position.x;
   for(let i=-3;i<=3;i++){
     const height=.12+.062*((i*i+i+5)%7);
     box(w,0x243746,x+i*.195,1+height/2,.199,.191,height,.012);
     for(let j=0;j<Math.floor(height/.082);j++){
       const u=x+i*.195+(j%2?.033:-.042);
       box(w,0xffc772,u,1.042+j*.081,.207,.028,.037,.005);
     }
     if(i%2)box(w,0x243746,x+i*.195,1+height+.022,.199,.082,.048,.012);
   }
   box(w,wood,x,.902,.23,1.72,.075,.32);
   for(const side of [-1,1]){
     box(w,0x553328,x+.715*side,1.35,.218,.047,.86,.062);
     box(w,brass,x+.684*side,1.35,.222,.009,.85,.036);
   }
 }
}

street=group(structure);
box(street,0x433b37,0,-.36,c+.2,10.5,.38,D+1.8);
for(let i=0;i<14;i++){
 const x=(i-6.5)*.74;
 box(street,i%2?0xad9c86:0xbaa996,x,-.098,F+.47,.73,.16,1.05);
 box(street,0x857767,x,-.094,-3.85,.73,.16,.56);
}
for(const sign of [-1,1]){
 for(let i=0;i<Math.ceil((D+.1)/.71);i++)box(street,i%2?0xb5a28c:0xaea08b,4.93*sign,-.1,(i-4.5)*.71,.61,.16,.7);
 for(const x of [1.53,3.78]){
   const planter=group(street,x*sign,F+.26);
   box(planter,0x733f2b,0,.17,0,1.2,.36,.42);
   box(planter,wood,0,.33,0,1.25,.08,.49);
   for(let j=-3;j<=3;j++){
     box(planter,j%2?0x527239:0x294e38,j*.157,.43,0,.34,.33,.38,ball);
     box(planter,j%2?0xee8060:cream,j*.157,.58,.08,.12,.12,.12,ball);
   }
 }
 const post=group(street,4.87*sign,F+.16);
 box(post,dark,0,.16,0,.27,.36,.27,round);
 box(post,dark,0,.92,0,.085,1.72,.085,round);
 box(post,0xffecad,0,1.84,0,.35,.4,.35,ball);
 box(post,dark,0,2.03,0,.42,.09,.42,round);
 box(post,brass,0,2.12,0,.11,.14,.11,ball);
 const tree=group(street,4.88*sign,-3.6);
 decor(tree,'Plant');tree.scale.setScalar(1.64);
}
marble=group(structure);
for(let i=kitchenEnd;i<9*D;i++){
 const [x,z]=point(i);
 box(marble,i%2?0xe4d9bf:0x435450,x,0,z,.99,.006,.99);
}
grid=group(structure);
for(let i=0;i<=9;i++)box(grid,0xffdfad,i-4.5,.012,c,.016,.008,D);
for(let i=0;i<=D;i++)box(grid,0xffdfad,0,.012,i-3.5,9,.008,.016);
 grid.visible=building;
 sun.position.set(4,9,5+c);sun.target.position.set(0,0,c);scene.add(sun.target);
 if(sun.castShadow){Object.assign(sun.shadow.camera,{left:-8-c,right:8+c,top:8+c,bottom:-8-c});sun.shadow.camera.updateProjectionMatrix()}
 partition.position.z=kitchenRows-3.5;drawnAs=D+'/'+kitchenRows;
 homeView();
}
const ray=new T.Raycaster();
function pick(e){
 const r=canvas.getBoundingClientRect();
 ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},inside?eye:cam);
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
 if(!district.visible){
   lightDinner(sim?.minute||0);
   updatePartition();
   const hidden=[];
   if(inside)for(const root of [furniture,people])for(const g of root.children){
     if(g.visible&&Math.hypot(g.position.x-eye.position.x,g.position.z-eye.position.z)<(root===people&&eye.position.z<point(kitchenEnd)[1]-.5?.85:.49)){
       g.visible=false;hidden.push(g);
     }
   }
   illustrate(scene,inside?eye:cam);
   for(const g of hidden)g.visible=true;
   return
 }
 const a=Math.max(5.2,7.6*canvas.clientHeight/canvas.clientWidth)/scale;
 const r=canvas.clientWidth/canvas.clientHeight;
 Object.assign(streetCam,{left:-a*r,right:a*r,top:a,bottom:-a});
 const yaw=angle-.32;
 streetCam.position.set(Math.sin(yaw)*13,9,Math.cos(yaw)*13);
 streetCam.lookAt(0,1.4,0);streetCam.updateProjectionMatrix();
 walkers.forEach((g,i)=>{
   const dir=i%2?1:-1;
   g.position.set(dir*((now*.00073+i*2.85)%11.4-5.7),.1+standingLift,i%2?.76:.38);
   g.rotation.y=dir*Math.PI/2;
   g.legs.forEach((leg,j)=>leg.rotation.x=.47*Math.sin(now*.006+i+j*Math.PI));
 });
 illustrate(district,streetCam);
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

// Small plated portions share mesh buffers and materials with the dining room.
function portion(parent,dish,x,y){
 const meal=group(parent,x);meal.position.y=y;
 const part=(c,a,b,z,w,h,d,shape=ball)=>box(meal,c,a,b,z,w,h,d,shape);
 if(dish.station==='garde-manger'){
   for(let i=0;i<10;i++){
     const a=i*.628,x=.05*Math.cos(a),z=.05*Math.sin(a);
     const slice=part(i%2?0xffefcd:0xb9351b,x,.016,z,.055,.011,.055,round);
     slice.rotation.set(.32*Math.cos(a),0,.32*Math.sin(a));
     if(!(i%2))part(0xf06b38,x,.022,z,.041,.002,.041,round).rotation.copy(slice.rotation);
     part(0x89982e,.032*Math.cos(a),.027,.032*Math.sin(a),.01,.004,.008);
   }
 }else if(dish.station==='grill'){
   part(0x609140,0,.008,0,.154,.015,.103);
   part(0xf69455,0,.029,0,.128,.04,.073);
   for(let j=-2;j<=2;j++)part(0x914626,j*.021,.048-j*j*.001,0,.005,.003,.053).rotation.y=.42;
   part(0xffdf64,-.048,.021,.043,.045,.01,.045,round);
 }else if(dish.station==='saute'){
   part(0xe6b954,0,.015,0,.15,.043,.15);
   for(let j=0;j<10;j++)part(j%2?0xffe2a2:0x593420,.044*Math.cos(j*2.4),.035,.044*Math.sin(j*2.4),.027,.013,.021);
 }else{
   const pizza=dish.id==="margherita"||dish.name==="Pizza Margherita";
   part(0xd08d3f,0,.009,0,.16,.021,.16,round);
   if(pizza){
     part(0xbc371b,0,.021,0,.14,.005,.14,round);
     for(let i=0;i<20;i++){
       const angle=i*2.399;
       part(i%3?0xa95922:0xe9a843,.074*Math.cos(angle),.018,.074*Math.sin(angle),.011,.006,.009);
     }
   }
   for(let j=0;j<7;j++)part(pizza?cream:0x945722,.046*Math.cos(j*.9),.025,.046*Math.sin(j*.9),pizza?.037:.014,.008,pizza?.03:.014);
 }
 for(let j=0;j<3;j++)part(dish.color??0x3c7d37,.017*Math.sin(j*2.1),.045,.017*Math.cos(j*2.1),.016,.009,.039).rotation.y=j*2.1;
 return meal;
}
function fillTray(tray,dish,sideDish=dish){
 if(tray.dish===dish&&tray.sideDish===sideDish)return;
 tray.sideDish=sideDish;
 tray.dish=dish;tray.food.clear();
 portion(tray.food,dish,-.1,.039);if(sideDish)portion(tray.food,sideDish,.1,.039);
}
