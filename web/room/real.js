/* The realistic room: physically based finishes, reflections, soft shade and a camera lens.
   Shapes and pictures come from web/room/room.bin (tools/art/room.py). Everything here replaces a function of the same name in view.js,
   and only when that file and WebGL 2 are both there. */
/* No single pixel of cloth or skin may be a spark or a hole in the picture. */
const steady=m=>{m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight=dot(outgoingLight,vec3(1.))<1e4?min(outgoingLight,vec3(2.5)):diffuseColor.rgb*.5;\n#include <opaque_fragment>')};return m};
const props=artFile('room-art'),plainCoats=new Set();        // plainCoats: people's clothes and skin
const FINISH={                     // room units a picture covers, relief, extra
 walnut:[1.5,.8],oak:[2,.7],marble:[1.7,0],slate:[1.3,0],quarry:[.53,.7],brick:[.57,1.1],plaster:[1.6,.55],subway:[.3,.6],pavement:[1.2,1],asphalt:[2.6,.35],
 wood:[.62,.5],leather:[.3,.55],linen:[.09,.7],steel:[.7,.25],leaf:[1,.7],
 checker:[2,.5],terracotta:[1.15,.7],concrete:[3,.4],whitebrick:[.57,1],boards:[.72,.8],paper:[.62,.5],glazed:[.42,.8]};
const LEATHER=[0x7a2420,0x1f525a,0xa0602e,0x33503d,0x24344d,0xa8741c,0x26272a,0x94555c],LINEN=[0xf0e6d2,0xe9e6da,0xf1e7cf,0xe6e2d4,0xeef0ee,0xf3ecd8,0xf4f1ea,0xf3e8e2],PAINT=[0x2f5648,0x692a33,0x2e476b,0x26282b,0xd6ccb8,0x84957c,0x7897ab,0xa9702f,0xbb8478,0x1d5258];
const FLOORS=['walnut','marble','oak','checker','terracotta','concrete'],FACES=['brick','plaster','whitebrick','paper','glazed','boards'],LAMPS=['pendant','globe','woven','chandelier','bulbs'];
/* Woodwork: as it comes, pale, black, or painted white. Furniture never goes white, only pale. */
const trimOf=part=>part==='trim'&&trimId===3?finish('paint',0xe6e0d2):finish('wood',[0xffffff,'pale','ebony','pale'][trimId]);
/* Wallpaper and glazed tile come in the room's color, a little lighter than its paint. */
const faceOf=()=>finish(FACES[faceId],['paper','glazed'].includes(FACES[faceId])?'#'+new T.Color(PAINT[wallId]).lerp(new T.Color(0xffffff),.16).getHexString():0xffffff);
let hideFromMirror=()=>{},snapshot=()=>null;
let fitting=false;                    // true while the building itself is being put together, as opposed to what stands in it
const dressed3=mat=>mat==='wood'?trimOf(fitting?'trim':'wood'):mat==='wallface'?faceOf():finish(mat,tintOf(mat));
const dressing=(m,mat)=>{if(DRESSED.has(mat))m.userData.paint=mat==='wood'&&fitting?'trim':mat};
const pictures={},finishes=new Map(),glowing={value:1};
function shot3(name,color,size){
 const key=name+'/'+size;
 if(pictures[key]||!props.index.pictures[name])return pictures[key]||null;
 const t=picture(props.get(props.index.pictures[name]),color,true);
 if(size)t.repeat.setScalar(1/size);
 return pictures[key]=t;
}
/* Models carry a tint, roughness, metalness, glow and baked shade at every corner. */
function baked(material,floor=false){
 material.onBeforeCompile=s=>{
  s.uniforms.glowing=glowing;s.uniforms.edge={value:material.edge||0};
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 tint,pbr;varying vec3 vTint;varying vec4 vPbr;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTint=tint.rgb;vPbr=pbr;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float glowing,edge;varying vec3 vTint;varying vec4 vPbr;')
   .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=pow(max(vTint,0.),vec3(2.2));')
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*vPbr.x,.04,1.);')
   .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=max(metalnessFactor,vPbr.y);')
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=pow(max(vTint,0.),vec3(2.2))*vPbr.z*glowing;')
   .replace(material.clearGlass?'#include <premultiplied_alpha_fragment>':'#include <none>','gl_FragColor.rgb+=vec3(.5,.52,.55)*pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.)*edge;')
   .replace('#include <opaque_fragment>','if(!(dot(outgoingLight,vec3(1.))<1e4))outgoingLight=diffuseColor.rgb*.5;outgoingLight=min(outgoingLight,vec3(9.));\n#include <opaque_fragment>')
   .replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=vPbr.w;reflectedLight.indirectSpecular*=mix(.35,1.,vPbr.w);reflectedLight.directDiffuse*=mix(.55,1.,vPbr.w);reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(2.5));');
 };
 return material;
}
/* Clear glass adds its highlights and barely darkens what is behind it. */
function clear(opacity,roughness){
 const m=new T.MeshStandardMaterial({color:0x000000,roughness,transparent:true,opacity,depthWrite:false,premultipliedAlpha:true});
 m.clearGlass=true;return m;
}
function finish(name,tint=0xffffff){
 const key=name+tint;
 if(finishes.has(key))return finishes.get(key);
 const [size,relief]=FINISH[name]||[];
 let m;
 if(name==='glass'){m=clear(.07,.03);m.edge=.8}
 else if(name==='pane'){m=clear(.06,.1);m.edge=.12}
 else if(name==='shade')m=new T.MeshStandardMaterial({color:0xf3e3c6,roughness:.9,emissive:0xffb466,emissiveIntensity:1.1,side:T.DoubleSide});
 else if(name==='enamel')m=new T.MeshPhysicalMaterial({color:tint,roughness:.3,clearcoat:.8,clearcoatRoughness:.08});
 else if(name==='solid')m=new T.MeshStandardMaterial({roughness:1});
 else if(name==='paint')m=new T.MeshStandardMaterial({color:tint,roughness:.46});
 else{
  m=new T.MeshStandardMaterial({color:['pale','ebony'].includes(tint)?0xffffff:tint,map:shot3(name,true,size),roughnessMap:shot3(name+'-r',false,size),normalMap:shot3(name+'-n',false,size),roughness:1,metalness:name==='steel'?.72:0});
  if(relief)m.normalScale.setScalar(relief);
  if(name==='leaf')m.side=T.DoubleSide;
  if(name==='wood')m.roughness=.95;
 }
 if(tint==='pale')m.color.setRGB(2.5,2.25,1.9);if(tint==='ebony')m.color.setRGB(.2,.19,.18);
 baked(m);finishes.set(key,m);return m;
}
const artMats=[];
function canvasArt(i){
 return artMats[i]??=baked(new T.MeshStandardMaterial({map:shot3('art'+i,true,0),normalMap:shot3('art'+i+'-n',false,0),roughness:.55}));
}
const shapes={};
function shape(name){
 return shapes[name]??=Object.entries(props.index.models[name]).map(([mat,m])=>{
  const g=new T.BufferGeometry(),f=(a,by)=>Float32Array.from(a,v=>v/by);
  g.setAttribute('position',new T.BufferAttribute(f(props.get(m.xyz,Int16Array),10000),3));
  g.setAttribute('normal',new T.BufferAttribute(props.get(m.nrm,Int16Array).slice(),3,true));
  g.setAttribute('uv',new T.BufferAttribute(f(props.get(m.uv,Int16Array),4096),2));
  g.setAttribute('tint',new T.BufferAttribute(props.get(m.tint).slice(),4,true));
  g.setAttribute('pbr',new T.BufferAttribute(props.get(m.pbr).slice(),4,true));
  g.setIndex(new T.BufferAttribute(props.get(m.tri,Uint16Array).slice(),1));
  if(mat==='art'){                                      // stretch the picture over the canvas
   g.computeBoundingBox();const b=g.boundingBox,p=g.attributes.position,u=g.attributes.uv;
   for(let i=0;i<p.count;i++)u.setXY(i,(p.getX(i)-b.min.x)/(b.max.x-b.min.x),(p.getY(i)-b.min.y)/(b.max.y-b.min.y));
  }
  g.computeBoundingSphere();
  return {mat,g};
 });
}
const tintOf=mat=>mat==='leather'?LEATHER[fabric]:mat==='linen'?LINEN[fabric]:mat==='paint'?PAINT[wallId]:mat==='enamel'?PAINT[wallId]:0xffffff;
const SEE=new Set(['glass','pane']);
const DRESSED=new Set(['paint','enamel','wood','wallface','leather','linen']);
function prop(parent,name,x=0,y=0,z=0,turn=0,art=0){
 const g=group(parent,x,z);g.position.y=y;g.rotation.y=turn;
 for(const {mat,g:geo} of shape(name)){
  const m=new T.Mesh(geo,mat==='art'?canvasArt(art%3):dressed3(mat));
  m.castShadow=!SEE.has(mat)&&mat!=='shade';m.receiveShadow=!SEE.has(mat);m.renderOrder=SEE.has(mat)?2:0;
  dressing(m,mat);
  g.add(m);
 }
 return g;
}
/* Many copies in one draw: spots are [x, y, z, turn, picture]. */
function row3(parent,name,spots){
 const at=new T.Object3D(),out=group(parent);
 for(const {mat,g:geo} of shape(name)){
  for(const pic of mat==='art'?[0,1,2]:[0]){
   const mine=mat==='art'?spots.filter(s=>(s[4]||0)%3===pic):spots;if(!mine.length)continue;
   const m=new T.InstancedMesh(geo,mat==='art'?canvasArt(pic):dressed3(mat),mine.length);
   mine.forEach(([x,y,z,turn=0],i)=>{at.position.set(x,y,z);at.rotation.y=turn;at.updateMatrix();m.setMatrixAt(i,at.matrix)});
   m.castShadow=!SEE.has(mat)&&mat!=='shade';m.receiveShadow=!SEE.has(mat);m.renderOrder=SEE.has(mat)?2:0;
   dressing(m,mat);
   m.computeBoundingSphere();out.add(m);
  }
 }
 return out;
}
/* Flat surfaces, with the picture at its true size wherever the piece sits. */
function slab(parent,name,x,y,z,w,h,axis='y',tint=0xffffff,turn=0){
 const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv,p=g.attributes.position,n=p.count;
 for(let i=0;i<n;i++)uv.setXY(i,p.getX(i)+(axis==='y'?x:x+z),p.getY(i)+(axis==='y'?-z:y));
 g.setAttribute('tint',new T.BufferAttribute(new Uint8Array(n*4).fill(255),4,true));
 const q=new Uint8Array(n*4);for(let i=0;i<n;i++)q.set([255,0,0,255],i*4);
 g.setAttribute('pbr',new T.BufferAttribute(q,4,true));
 const m=new T.Mesh(g,typeof name==='string'?finish(name,tint):name);
 m.position.set(x,y,z);if(axis==='y')m.rotation.x=-Math.PI/2;else m.rotation.y=turn;
 m.receiveShadow=true;parent.add(m);return m;
}

if(props){
 T.ColorManagement.enabled=true;
 const gl=renderer;gl.toneMapping=T.NoToneMapping;gl.info.autoReset=true;
 canvas.style.filter='none';canvas.parentElement.style.background='#0b0e13';

 /* ---- light bounced around the room, as the finishes see it ---- */
 const glowScene=new T.Scene(),lit=(c,k)=>new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k),side:T.DoubleSide});
 const put=(c,k,x,y,z,w,h,d)=>{const m=new T.Mesh(cube,lit(c,k));m.position.set(x,y,z);m.scale.set(w,h,d);glowScene.add(m)};
 put(0x8c7a68,.95,0,0,0,20,8,20);put(0x6e5644,.8,0,-3.9,0,19.9,.1,19.9);put(0xc4b8a6,1.,0,3.9,0,19.9,.1,19.9);
 for(const x of [-6,-2,2,6])for(const z of [-5,0,5])put(0xffe4c4,2.7,x,3.7,z,2,.1,2);
 for(const x of [-6,0,6]){put(0xc4d2ea,2.4,x,1.2,-9.8,3.6,3.4,.1);put(0xffc98a,1.7,x,.8,9.8,3.4,2.4,.1)}
 for(const z of [-5,3])put(0xc8d4e8,2.,-9.8,1.2,z,.1,3.2,4);
 const bake=new T.PMREMGenerator(gl);scene.environment=bake.fromScene(glowScene,.09).texture;
 scene.background=new T.Color(0x0b0e13);scene.fog=new T.Fog(0x0b0e13,60,90);
 hideFromMirror=()=>structure.children.forEach(o=>{if(o.userData.outside&&!hiddenFromMirror.includes(o))hiddenFromMirror.push(o)});
 let envPower=1;
 const setEnv=k=>{
  envPower=k;for(const [key,m] of finishes)m.envMapIntensity=k*(key.startsWith('glass')?2.4:key.startsWith('pane')?1.7:key.startsWith('floor')?.72:1);
  for(const m of [...artMats,...Object.values(materials),...plainCoats])if(m)m.envMapIntensity=k;
 };

 /* ---- plain colors (food, markers) join the same light ---- */
 painted=o=>{const m=new T.MeshStandardMaterial({...o,envMapIntensity:envPower});return m};
 for(const k in materials)delete materials[k];

 /* ---- the polished floor mirrors the room ---- */
 const mirror=new T.PerspectiveCamera(),mirrorView=new T.Matrix4(),glass={value:null},shine={value:0},hiddenFromMirror=[];
 let mirrorTarget;
 function mirrored(material){
  const was=material.onBeforeCompile;
  material.onBeforeCompile=s=>{
   was(s);Object.assign(s.uniforms,{glass,shine,mirrorView:{value:mirrorView}});
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform mat4 mirrorView;varying vec4 vMirror;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvMirror=mirrorView*modelMatrix*vec4(transformed,1.);');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D glass;uniform float shine;varying vec4 vMirror;')
    .replace('#include <opaque_fragment>',`if(shine>0.){
     vec2 m=vMirror.xy/vMirror.w+(normal-normalize(vNormal)).xy*.05;vec3 sum=vec3(0.);float rough=clamp(roughnessFactor,.05,.8);
     float turn=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283;
     for(int i=0;i<10;i++){float r=sqrt((float(i)+.5)/10.)*rough*.034,a=float(i)*2.4+turn;sum+=clamp(texture2D(glass,m+vec2(cos(a),sin(a)*1.7)*r).rgb,vec3(0.),vec3(1.4));}
     float facing=1.-max(dot(normalize(vNormal),normalize(vViewPosition)),0.);
     outgoingLight+=sum*.1*shine*(.045+.75*pow(facing,4.))*(1.-rough*.75);}
     #include <opaque_fragment>`);
  };
  return material;
 }
 const floors={};
 const floorOf=name=>floors[name]??=(m=>{m=m.clone();m.normalScale=finish(name).normalScale.clone();baked(m);if(name==='walnut')m.roughness=.82;if(name==='marble'||name==='slate')m.roughness=1;finishes.set('floor-'+name,m);return mirrored(m)})(finish(name));

 /* ---- lens and film ---- */
 const half=T.HalfFloatType,quad=new T.Mesh(new T.PlaneGeometry(2,2)),flat=new T.OrthographicCamera(-1,1,1,-1,0,2),stage=new T.Scene();stage.add(quad);quad.frustumCulled=false;
 const pass3=(uniforms,fragmentShader)=>new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,toneMapped:false,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 vUv;\n'+fragmentShader});
 const run=(m,to)=>{quad.material=m;gl.setRenderTarget(to);gl.render(stage,flat)};
 const opts={type:half,depthBuffer:false,magFilter:T.LinearFilter,minFilter:T.LinearFilter};
 let main,shade3,chain=[];
 const U=v=>({value:v});
 const common={depth:U(null),range:U(new T.Vector2()),ortho:U(new T.Vector2()),px:U(new T.Vector2())};
 const depthCode='uniform sampler2D depth;uniform vec2 range,ortho,px;float far3(vec2 p){float z=texture2D(depth,p).r;return range.x*range.y/(range.y-z*(range.y-range.x));}\n';
 const occlusion=pass3({...common,reach:U(.16)},depthCode+`uniform float reach;
  vec3 at(vec2 p){float d=far3(p);return vec3((p*2.-1.)*ortho*d,-d);}
  void main(){
   vec2 here=(floor(gl_FragCoord.xy)*2.+.5)*px;             // the middle of a pixel: a corner rounds differently from row to row and draws bands
   vec3 p=at(here);if(-p.z>range.y*.9){gl_FragColor=vec4(1.);return;}
   vec3 l=p-at(here-vec2(px.x,0.)),r=at(here+vec2(px.x,0.))-p,d=p-at(here-vec2(0.,px.y)),u=at(here+vec2(0.,px.y))-p;
   vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(u.z)?d:u));
   vec2 cell=mod(floor(gl_FragCoord.xy),4.);float turn=mod(cell.x*4.+cell.y*7.+step(2.,cell.y)*5.,16.)/16.*6.283,sum=0.;
   vec2 size=reach/(ortho*-p.z)*.5;size=min(size,vec2(.09));
   for(int i=0;i<14;i++){
    float q=(float(i)+.5)/14.,a=float(i)*2.39996+turn;vec3 v=at(here+vec2(cos(a),sin(a))*size*q)-p;
    float len=length(v);sum+=max(0.,dot(v/max(len,1e-4),n)-.1)*(1.-smoothstep(reach*.5,reach,len));
   }
   gl_FragColor=vec4(vec3(clamp(1.-sum*2.6/14.,0.,1.)),1.);
  }`);
 const shrink=pass3({map:U(null),px:U(new T.Vector2()),first:U(0)},`uniform sampler2D map;uniform vec2 px;uniform float first;
  vec3 s(vec2 o){vec3 c=texture2D(map,vUv+o*px).rgb;if(!(dot(c,vec3(1.))<1e4))c=vec3(0.);return first>.5?min(c,vec3(8.))/(1.+.12*max(c.r,max(c.g,c.b))):c;}
  void main(){gl_FragColor=vec4(s(vec2(0.))*.25+(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.125+(s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,-2.))+s(vec2(0.,2.)))*.0625,1.);}`);
 const grow=pass3({map:U(null),under:U(null),px:U(new T.Vector2())},`uniform sampler2D map,under;uniform vec2 px;
  void main(){vec3 c=texture2D(map,vUv).rgb*.25;for(int i=0;i<4;i++){float a=float(i)*1.5708;c+=texture2D(map,vUv+vec2(cos(a),sin(a))*px*1.4).rgb*.125+texture2D(map,vUv+vec2(cos(a+.785),sin(a+.785))*px*1.7).rgb*.0625;}
  gl_FragColor=vec4(mix(texture2D(under,vUv).rgb,c,.62),1.);}`);
 const film=pass3({...common,art:U(null),ao:U(null),soft:U(null),glow3:U(null),lens3:U(new T.Vector3()),look:U(new T.Vector4(1,1,.05,0)),time:U(0)},depthCode+`
  uniform sampler2D art,ao,soft,glow3;uniform vec3 lens3;uniform vec4 look;uniform float time;
  vec3 curve(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
  void main(){
   float d=far3(vUv);vec3 c=texture2D(art,vUv).rgb;
   {vec3 l=texture2D(art,vUv-vec2(px.x,0.)).rgb,r=texture2D(art,vUv+vec2(px.x,0.)).rgb,b=texture2D(art,vUv-vec2(0.,px.y)).rgb,t=texture2D(art,vUv+vec2(0.,px.y)).rgb;
    vec3 most=max(max(l,r),max(b,t));if(!(dot(c,vec3(1.))<1e4))c=most;c=min(c,most*1.15+.01);}        // no pixel may outshine all its neighbors: thin edges sparkle otherwise
   if(look.y>0.){float s=0.,w=0.;for(int x=0;x<4;x++)for(int y=0;y<4;y++){vec2 q=vUv+(vec2(float(x),float(y))-1.5)*px*2.;float k=1./(.02*d+abs(far3(q)-d));s+=texture2D(ao,q).r*k;w+=k;}c*=mix(1.,s/w,look.y);}
   if(lens3.y>0.){                                            // out of focus: a ring of samples from the smaller pictures
    float blur=clamp(abs(1./d-1./lens3.x)*lens3.y,0.,1.);
    if(blur>.03){vec3 sum=vec3(0.);float n=0.;for(int i=0;i<16;i++){float r=sqrt((float(i)+.5)/16.)*blur*.011,a=float(i)*2.4;vec2 q=vUv+vec2(cos(a),sin(a)*lens3.z)*r;float dd=far3(q),b2=clamp(abs(1./dd-1./lens3.x)*lens3.y,0.,1.);float k=dd>d-.05?max(b2,.08):b2+.02;sum+=texture2D(soft,q).rgb*k;n+=k;}c=mix(c,sum/n,smoothstep(.03,.22,blur));}}
   c=mix(c,texture2D(glow3,vUv).rgb,look.z)*look.x;
   vec2 v=vUv-.5;c*=1.-dot(v,v)*.62;
   c=curve(c*1.55);float g=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(g),c,1.06);
   c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));
   c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.55)-.5)*.014;
   gl_FragColor=vec4(c,1.);
  }`);
 const quality={level:2,pinned:false,slow:0,fast:0,at:0};
 globalThis.quality=quality;
 function sizeUp(w,h){
  if(main?.width===w&&main.height===h&&main.samples===(quality.level?4:0))return;
  for(const t of [main,shade3,mirrorTarget,...chain.flat()])t?.dispose();
  const deep=new T.DepthTexture(w,h,T.UnsignedIntType);
  main=new T.WebGLRenderTarget(w,h,{type:half,samples:quality.level?4:0,depthTexture:deep,magFilter:T.LinearFilter,minFilter:T.LinearFilter});
  shade3=new T.WebGLRenderTarget(w>>1,h>>1,{depthBuffer:false});
  mirrorTarget=new T.WebGLRenderTarget(w>>1,h>>1,{type:half,magFilter:T.LinearFilter,minFilter:T.LinearFilter});
  glass.value=mirrorTarget.texture;chain=[];
  for(let i=1;i<=6&&(w>>i)>8&&(h>>i)>8;i++)chain.push([new T.WebGLRenderTarget(w>>i,h>>i,opts),new T.WebGLRenderTarget(w>>i,h>>i,opts)]);
 }
 const drawSize=new T.Vector2(),look3=new T.Vector3();
 function reflect(world,camera){
  const p=camera.getWorldPosition(look3).clone();
  camera.updateMatrixWorld();
  const dir=new T.Vector3(0,0,-1).transformDirection(camera.matrixWorld);
  mirror.position.set(p.x,-p.y,p.z);                      // the view from under the floor, looking up through it
  mirror.lookAt(p.x+dir.x,-p.y-dir.y,p.z+dir.z);
  mirror.updateMatrixWorld();mirror.projectionMatrix.copy(camera.projectionMatrix);mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
  mirrorView.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
  const back=hiddenFromMirror.map(o=>[o,o.visible]);for(const [o] of back)o.visible=false;
  const auto=gl.shadowMap.autoUpdate;gl.shadowMap.autoUpdate=false;const s=shine.value;shine.value=0;glass.value=null;
  gl.setRenderTarget(mirrorTarget);gl.clear();gl.render(world,mirror);
  glass.value=mirrorTarget.texture;shine.value=s;gl.shadowMap.autoUpdate=auto;for(const [o,v] of back)o.visible=v;
 }
 function develop(world,camera,to=null,w=0,h=0){
  if(!w){gl.getDrawingBufferSize(drawSize);w=drawSize.x;h=drawSize.y}
  if(!w||!h)return;
  sizeUp(w,h);
  const best=quality.level;
  shine.value=inside&&best>1&&!to?1:0;
  gl.shadowMap.needsUpdate=true;
  if(shine.value){gl.shadowMap.autoUpdate=true;reflect(world,camera)}
  gl.setRenderTarget(main);gl.clear();gl.render(world,camera);
  common.depth.value=main.depthTexture;common.range.value.set(camera.near,camera.far);
  const t=Math.tan(T.MathUtils.degToRad(camera.fov)/2);common.ortho.value.set(t*camera.aspect,t);common.px.value.set(1/w,1/h);
  occlusion.uniforms.reach.value=inside?.17:.26;
  if(best)run(occlusion,shade3);
  let from=main.texture,fw=w,fh=h;
  chain.forEach(([a],i)=>{shrink.uniforms.map.value=from;shrink.uniforms.first.value=i?0:1;shrink.uniforms.px.value.set(1/fw,1/fh);run(shrink,a);from=a.texture;fw=a.width;fh=a.height});
  let up=chain.at(-1)[0];
  for(let i=chain.length-2;i>=1;i--){const [a,b]=chain[i];grow.uniforms.map.value=up.texture;grow.uniforms.under.value=a.texture;grow.uniforms.px.value.set(1/up.width,1/up.height);run(grow,b);up=b}
  const f=film.uniforms;
  f.art.value=main.texture;f.ao.value=shade3.texture;f.soft.value=chain[0][0].texture;f.glow3.value=up.texture;
  f.look.value.set(to?1.2:inside?1.3:1.55,best?(inside?.85:.9):0,to?.02:inside?.035:.04,0);
  f.lens3.value.set(inside?focus3():1,inside&&best&&!to?.26:0,camera.aspect);f.time.value=to?0:Math.floor(performance.now()/60)%50;
  run(film,to);gl.setRenderTarget(null);
 }
 function focus3(){const [x,y,z,a,b,c]=viewpoints[shot];return Math.hypot(a-x,b-y,c-z)}
 illustrate=develop;

 /* A machine that cannot keep up gives up the mirror first, then the shade and smooth edges. */
 let lastFrame=0,idle=0,lastView='';
 const draw3=renderWorld;
 renderWorld=now=>{
  const gap=now-lastFrame;
  const view=[canvas.clientWidth,canvas.clientHeight,inside,shot,lens,angle,scale,centerX,centerZ,building,office,selected,finishId,wallId,faceId,trimId,lampId,fabric,lighting,furniture.children.length,picturesLeft.size].join();
  const moving=sim&&!sim.done&&speed;
  if(view!==lastView||moving){idle=0;lastView=view}else if(++idle>45&&idle%3)return;       // a still room needs few pictures
  if(!quality.pinned&&moving&&gap<400&&document.hasFocus?.()){
   quality.slow=gap>34?quality.slow+1:Math.max(0,quality.slow-2);
   if(quality.slow>70&&quality.level){quality.level--;quality.slow=0;resize()}
  }
  if(grid)grid.visible=building&&!sim&&!inside;
  lastFrame=now;draw3(now);
 };

 /* ---- overhead: a long lens over the open roof ---- */
 cam=new T.PerspectiveCamera(20,1,6,90);
 const outer=new T.OrthographicCamera(-7,7,6,-6,.1,100);
 function showWalls(){
  if(!walls)return;
  if(block)block.visible=!inside||FRONT.out;
  if(walls[3].userData.view)walls[3].userData.view.visible=inside;
  if(inside){walls.forEach(w=>w.visible=true);lampShapes.visible=true;return}
  walls[0].visible=cam.position.z>0;walls[1].visible=cam.position.x>0;walls[2].visible=cam.position.x<0;walls[3].visible=cam.position.z<centerZ;lampShapes.visible=false;
 }
 resize=()=>{
  const w=canvas.clientWidth,h=canvas.clientHeight,r=w/h;
  gl.setPixelRatio(Math.min([1,1.25,2][quality.level],devicePixelRatio));gl.setSize(w,h,false);
  if(inside){scene.fog.near=60;scene.fog.far=90;aimEye();showWalls();return}
  const a=(Math.max(5.6,6.9/r)+.55*middle())/scale,d=a/Math.tan(T.MathUtils.degToRad(cam.fov)/2);
  const dir=new T.Vector3(Math.sin(angle)*13,11.6,Math.cos(angle)*13).normalize();
  cam.aspect=r;cam.near=Math.max(1,d-16-middle());cam.far=d+34;
  cam.position.set(centerX,.32,centerZ).addScaledVector(dir,d);cam.lookAt(centerX,.32,centerZ);cam.updateProjectionMatrix();cam.updateMatrixWorld();
  scene.fog.near=d+4+middle();scene.fog.far=d+17+middle();showWalls();
 };
 const enter=setInside;setInside=flag=>{enter(flag);showWalls();resize()};
 eye.near=.06;eye.far=40;

 /* ---- the evening ---- */
 sun.shadow.bias=-.0004;sun.shadow.normalBias=.02;sun.shadow.radius=3;
 const cityGlass=new T.MeshBasicMaterial({map:shot3('city',true,0),toneMapped:false}),nightTint=new T.Color();
 lightDinner=minutes=>{
  const look=SEASONS.look,t=Math.min(1,Math.max(0,(minutes-12+look.early)/135)),night=t*t*(3-2*t),key=night+'/'+lighting+'/'+inside+'/'+finishes.size+'/'+SEASONS.name;
  if(scene.userData.night===key)return;scene.userData.night=key;
  const mood=[1,1.3,.72][lighting],warm=[0xffc88e,0xffe4c6,0xffa860][lighting];
  sun.intensity=(inside?.75-.45*night:1.75-.95*night)*mood*look.power;sun.color.setRGB(look.sun[0],look.sun[1]-.12*night,look.sun[2]-.12*night);
  skylight.intensity=(inside?.16:.42-.2*night)*mood;skylight.color.setRGB(...look.sky);skylight.groundColor.setHex(0x3a2a20);
  for(const l of pendants){l.intensity=(inside?2.5:3.1)*(.8+.45*night)*mood;l.color.setHex(warm)}
  cityGlass.color.setRGB(...look.day).lerp(nightTint.setRGB(...look.night),night).multiplyScalar(inside?1:.8);
  glowing.value=5.5*(.75+.4*night)*(lighting===2?.85:1);finish('shade').emissiveIntensity=(1.3+night)*mood;
  setEnv((inside?.8:.75)*(1-.22*night)*mood);
 };

 /* ---- the building ---- */
 let lampShapes=new T.Group(),oakFloor,planked=[],faces=[],roof,lampSpots=[],lampsAre=-1;
 const quarter=Math.PI/2,WALL=2.42;
 buildRoom=()=>{
  const D=roomDepth,c=(D-7)/2,F=D-3.5,K=kitchenRows-3.5;
  fitting=true;faces=[];
  structure.clear();tiles.length=pendants.length=0;viewpoints.length=6;scene.userData.night=null;hiddenFromMirror.length=0;
  const lamps=[[-3,-.35],[0,.2],[3,-.35]];
  for(let z=2.6;z<D-4&&lamps.length<7;z+=3.2)lamps.push([-2.2,z],[2.2,z]);
  if(D>8)viewpoints.push([-.94,1.38,F-.33,-.68,.62,F-4.2]);
  const pickable=group(structure);pickable.visible=false;
  for(let i=0;i<9*D;i++){const [x,z]=point(i),o=box(pickable,dark,x,-.032,z,.992,.06,.992);o.userData.i=i;tiles.push(o)}
  /* floors */
  const ground=group(structure);hiddenFromMirror.push(ground);
  slab(ground,floorOf('quarry'),0,0,(K-3.5)/2,9,K+3.5);
  const dine=name=>{const g=group(ground);slab(g,floorOf(name),0,0,(K+F)/2,9,F-K);return g};
  planked=FLOORS.map(dine);[boards,marble,oakFloor]=planked;
  {                                                       // black corners between the marble slabs
   const n=[];for(let x=-4;x<=4;x++)for(let z=K+.5;z<F;z++)n.push([x,z]);
   const inset=new T.InstancedMesh(new T.PlaneGeometry(.17,.17),floorOf('slate'),n.length),o=new T.Object3D();
   const pbr=new Uint8Array(16).map((_,i)=>i%4===0||i%4===3?255:0);inset.geometry.setAttribute('pbr',new T.BufferAttribute(pbr,4,true));inset.geometry.setAttribute('tint',new T.BufferAttribute(new Uint8Array(16).fill(255),4,true));
   n.forEach(([x,z],i)=>{o.position.set(x-.5,.004,z-.5);o.rotation.set(-quarter,0,Math.PI/4);o.updateMatrix();inset.setMatrixAt(i,o.matrix)});inset.receiveShadow=true;marble.add(inset);
  }
  box(ground,brass,0,.002,K,9,.006,.03);
  /* walls: north and west always, east and south for the room at eye level and from behind */
  walls=[group(structure,0,-3.5),group(structure,-4.5,c),group(structure,4.5,c),group(structure,0,F)];
  walls[1].rotation.y=quarter;walls[2].rotation.y=-quarter;walls[3].rotation.y=Math.PI;
  const cap=(g,w)=>{const o=slab(g,'plaster',0,WALL,-.06,w+.24,.12,'y',0x4b4038);o.castShadow=false;const b=box(g,0x2c2623,0,WALL/2,-.07,w+.24,WALL,.1);b.castShadow=true};
  cap(walls[0],9);
  slab(walls[0],'subway',0,WALL/2,0,9,WALL,'z');
  row3(walls[0],'shelf',[[2.95,1.36,0]]);row3(walls[0],'panrack',[[-.95,1.36,0]]);row3(walls[0],'jars',[[-2.9,1.36,0],[1,1.36,0]]);
  box(walls[0],0x23201e,0,.05,.012,9,.1,.024);
  for(const [side,g] of [[1,walls[1]],[-1,walls[2]]]){
   cap(g,D);const along=z=>side*-(z-c);                    // from the room's depth to the wall's own length
   slab(g,'subway',along((K-3.5)/2),WALL/2,0,K+3.5,WALL,'z');box(g,0x23201e,along((K-3.5)/2),.05,.012,K+3.5,.1,.024);
   faces.push(slab(g,'brick',along((K+F)/2),WALL/2,0,F-K,WALL,'z'));
   const bays=[],windows=[],piers=[],lights=[],frames=[];
   for(let z=K+.5;z<F;z++)bays.push([along(z),0,0]);
   const count=Math.floor((F-K)/2),start=K+((F-K)-count*2)/2;
   for(let i=0;i<count;i++){
    const z=start+1+i*2;
    if(side===1||i%2){windows.push([along(z),0,.012]);const v=new T.Mesh(new T.PlaneGeometry(1.7,1.26),cityGlass);v.position.set(along(z),1.5,.012);const u=v.geometry.attributes.uv;for(let k=0;k<4;k++)u.setXY(k,u.getX(k)*.42+i*.37%1,u.getY(k));g.add(v)}
    else frames.push([along(z)-.42,1.55,.0,0,i],[along(z)+.42,1.55,0,0,i+1]);
    if(i<count-1||count*2<F-K)piers.push([along(z+1),0,0]);
   }
   piers.push([along(K+.06),0,0]);if(start-K>.3)piers.push([along(start),0,0]);
   for(const [x] of piers)lights.push([x,1.5,.07]);
   g.userData.panes=windows.map(([x])=>[x,1.5,1.7,1.26]);
   row3(g,'wainscot',bays);row3(g,'cornice',bays);row3(g,'pier',piers);row3(g,'sconce',lights);
   if(windows.length)row3(g,'bigwindow',windows);if(frames.length)row3(g,'frame',frames);
  }
  {                                                       // the street side
   const g=walls[3],at=[];for(let x=-4;x<=4;x++)if(x)at.push([x,0,0]);
   row3(g,'shopfront',at);prop(g,'doorcase',0,0,0);box(g,0x2a2420,0,2.26,0,1,.3,.12);
   const night=new T.Mesh(new T.PlaneGeometry(26,6.5),cityGlass);night.position.set(0,2.3,-7);g.add(night);g.userData.view=night;
  }
  const door=group(structure,0,F);doorLeaf=group(door,-.46);prop(doorLeaf,'shopdoor');
  /* lamps: the light is always there, the fittings only at eye level */
  lampShapes=group(structure);lampSpots=lamps.map(([x,z])=>[x,2.4,z]);lampsAre=-1;
  for(const [x,z] of lamps){const l=new T.PointLight(0xffb469,3,5.2,1.7);l.position.set(x,1.72,z);structure.add(l);pendants.push(l)}
  const heat=new T.PointLight(0xfff0dc,2.6,5,1.7);heat.position.set(0,2.1,-2.7);structure.add(heat);
  const heat2=heat.clone();heat2.position.x=3;heat.position.x=-3;structure.add(heat2);
  /* ceiling */
  shell=group(structure);shell.visible=inside;
  roof=slab(shell,'plaster',0,2.42,c,9,D,'y',0x8c7a66);roof.rotation.x=quarter;
  for(let x=-3.75;x<=3.8;x+=1.5){const b=new T.Mesh(beamShape(D),finish('wood'));b.userData.paint='trim';b.position.set(x,2.36,c);shell.add(b)}
  /* outside */
  street=group(structure);
  const road=slab(street,'asphalt',0,-.17,c,90,90);road.receiveShadow=true;
  slab(street,'pavement',0,-.03,c+.35,13.4,D+4.6);
  for(const [x,z,w,d] of [[0,F+2.35,13.6,.14],[0,-5.35,13.6,.14],[-6.75,c+.35,.14,D+4.7],[6.75,c+.35,.14,D+4.7]])box(street,0x6d6a65,x,-.1,z,w,.17,d);
  for(let i=-7;i<=7;i++)box(street,0xb9b3a4,i*2.4,-.166,F+4.6,1.1,.004,.07);
  row3(street,'planter',[[-3.5,-.03,F+.42],[-1.75,-.03,F+.42],[1.75,-.03,F+.42],[3.5,-.03,F+.42]]);
  row3(street,'streetlamp',[[-5.6,-.03,F+1.7],[5.6,-.03,F+1.7]]);
  for(const x of [-5.6,5.6]){const l=new T.PointLight(0xffb469,4,6,1.7);l.position.set(x,1.7,F+1.7);street.add(l)}
  neighborhood(F,c,D);
  grid=group(structure);
  const line=new T.MeshBasicMaterial({color:0xffe2b0,transparent:true,opacity:.4});
  for(let i=0;i<=9;i++)box(grid,cream,i-4.5,.006,c,.012,.002,D).material=line;
  for(let i=0;i<=D;i++)box(grid,cream,0,.006,i-3.5,9,.002,.012).material=line;
  grid.visible=building;hiddenFromMirror.push(street,grid);
  sun.position.set(4,9,5+c);sun.target.position.set(0,0,c);scene.add(sun.target);
  Object.assign(sun.shadow.camera,{left:-8-c,right:8+c,top:8+c,bottom:-8-c});sun.shadow.camera.updateProjectionMatrix();
  /* kitchen wall */
  partition.clear();serviceDoors.length=0;partition.position.z=K;
  row3(partition,'glazing',[-4,-3,-2,-1,1,2,3,4].map(x=>[x,0,0]));
  prop(partition,'doorcase',0,0,0);
  for(const side of [-1,1]){const leaf=group(partition,side*.46);prop(leaf,'swingdoor',0,0,0,side===1?Math.PI:0);serviceDoors.push({leaf,side})}
  drawnAs=D+'/'+kitchenRows;fitting=false;styleRoom();homeView();SEASONS.built();FRONT.gone();
 };
 /* The block around the restaurant, for the view from above only. Nothing stands close enough to come between the camera and the room. */
 let block,glowPool;
 function neighborhood(F,c,D){
  block=group(structure);block.visible=!inside;hiddenFromMirror.push(block);
  const half=Math.PI/2,back=-5.42,front=F+2.42,far=front+4.6;
  slab(block,'pavement',0,-.03,far+1.1,60,2.2);box(block,0x6d6a65,0,-.1,far,60,.17,.14);           // the other side of the street
  for(const s of [-1,1]){slab(block,'pavement',s*21.5,-.03,c+.35,26.4,D+4.6);box(block,0x6d6a65,s*8.3,-.1,c+.35,.14,.17,D+4.6);box(block,0x6d6a65,s*21.5,-.1,front,26.4,.17,.14)}
  slab(block,'pavement',0,-.03,back-7.4,60,11.8);box(block,0x6d6a65,0,-.1,back-1.5,60,.17,.14);
  const houses=[[],[],[]],trees=[],cars=[[],[],[]];let n=0;
  const house=(x,z,turn)=>houses[n++%3].push([x,1.17,z,turn]),parked=(x,z,turn,i)=>cars[i%3].push([x,-.17,z,turn]);
  for(const s of [-1,1])for(const x of [11,15.5])for(let z=F-2.6;z>back+.4;z-=4.5)house(s*x,z,x===11?0:0);
  for(let x=-15.5;x<16;x+=4.5){house(x,back-4.2,0);house(x+1.2,far+4.6,Math.PI)}
  for(let i=0;i*3.3<D;i++){if(i%3!==1)parked(-7.55,F-1.6-i*3.3,Math.PI,i);if(i%4!==2)parked(7.55,F-1.2-i*3.3,0,i+1)}
  [-9.5,-6.1,4.6,8,11.5].forEach((x,i)=>parked(x,far-.75,half,i));[-11,11.8].forEach((x,i)=>parked(x,front+.75,-half,i+2));
  for(const x of [-12.2,-4.4,2,9.8])trees.push([x,-.03,far+.6,x]);for(const s of [-1,1])trees.push([s*8.72,-.03,F+1.9,s],[s*13.2,-.03,F+1.9,s*2]);
  for(let x=-8;x<9;x+=4)trees.push([x,-.03,back-1.72,x]);
  ['house1','house2','house3'].forEach((k,i)=>houses[i].length&&row3(block,k,houses[i]));['car1','car2','car3'].forEach((k,i)=>cars[i].length&&row3(block,k,cars[i]));
  row3(block,'tree',trees).name='tree';
  for(let i=0;i<7;i++)box(block,0xb9b3a4,-1.5+i*.5,-.166,front+2.3,.27,.004,3.9);                         // the crossing at the door
  if(!glowPool){
   const C=document.createElement('canvas');C.width=C.height=64;const x=C.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);
   g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.4,'rgba(255,255,255,.38)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);
   glowPool=new T.MeshBasicMaterial({map:new T.CanvasTexture(C),color:0xff9f4a,transparent:true,opacity:.3,blending:T.AdditiveBlending,depthWrite:false});
  }
  const pool=(x,z,w,d)=>{const m=new T.Mesh(new T.PlaneGeometry(w,d),glowPool);m.rotation.x=-half;m.position.set(x,.012,z);m.renderOrder=1;block.add(m)};
  for(const s of [-1,1])for(const x of [11,15.5])pool(s*x,F+.9,5,3);
  for(let x=-15.5;x<16;x+=4.5){pool(x,back-.9,5,3);pool(x+1.2,far+1.3,5,3)}
  block.traverse(o=>{o.castShadow=false});
 }
 function beamShape(D){
  const g=new T.BoxGeometry(.13,.12,D),n=g.attributes.position.count,u=g.attributes.uv,p=g.attributes.position;
  for(let i=0;i<n;i++)u.setXY(i,p.getZ(i),p.getX(i)+p.getY(i));
  g.setAttribute('tint',new T.BufferAttribute(new Uint8Array(n*4).fill(255),4,true));g.setAttribute('pbr',new T.BufferAttribute(new Uint8Array(n*4).map((_,i)=>i%4===0||i%4===3?255:0),4,true));return g;
 }
 updatePartition=()=>{
  partition.visible=!legacyOpen.has(map)&&!wallsOf.has(map);if(!partition.visible)return;
  partition.scale.y=inside?1:building?.06:.37;
  const distance=!sim||sim.done?Infinity:Math.min(...sim.staff.map(a=>(a.pos===staffEntry&&a.path[0]===serviceAisle)||(a.pos===serviceAisle&&a.path[0]===staffEntry)?Math.abs(a.xy[1]-partition.position.z):Infinity));
  const swing=1-T.MathUtils.smoothstep(distance,.22,.5);
  for(const {leaf,side} of serviceDoors)leaf.rotation.y=-side*swing*1.45;
 };
 styleRoom=()=>{
  planked.forEach((g,i)=>g.visible=finishId===i);
  scene.traverse(o=>{const p=o.userData.paint;if(typeof p==='string')o.material=p==='trim'||p==='wood'?trimOf(p):p==='wallface'?faceOf():finish(p,tintOf(p))});
  for(const f of faces)f.material=faceOf();
  roof.material=finish('plaster',[0x8c7a66,0xb3a794,0x4a443e,0xd6cfc2][trimId]);
  if(lampsAre!==lampId){lampsAre=lampId;lampShapes.clear();fitting=true;row3(lampShapes,LAMPS[lampId],lampSpots);fitting=false}
  scene.userData.night=null;
 };

 /* ---- furniture ---- */
 const SIMPLE={Lamp:'lamp',Fountain:'fountain',Flowers:'flowers',Plant:'plant',Jukebox:'jukebox',Wine:'wine',Wall:'wall',Window:'window',Door:'door',Cold:'fridge',Range:'range',Prep:'prep',Pass:'pass'};
 const SETS={Folding:['foldtable','stool',.4],Grand:['grandtable','armchair',.43]};
 piece=(g,name,exact)=>{
  if(exact?.top){const d={bench:.41,armchair:.43,wingback:.43,shellchair:.43}[exact.chair]||.4;prop(g,exact.top);for(const s of [-1,1])prop(g,exact.chair,s*d,0,0,-s*quarter);return}
  if(exact&&props.index.models[exact])return void prop(g,exact);
  if(props.index.models[name]&&!SIMPLE[name])return void prop(g,name);
  if(SETS[name]){const [t,seat,d]=SETS[name];prop(g,t);for(const s of [-1,1])prop(g,seat,s*d,0,0,-s*quarter);return}
  if(SIMPLE[name])return void prop(g,SIMPLE[name],0,0,0,0,g.userData.i||0);
  prop(g,name==='Booth'?'boothtable':name==='Cafe'?'cafetable':'table');
  for(const s of [-1,1])prop(g,name==='Booth'?'bench':name==='Cafe'?'cafechair':'chair',s*(name==='Booth'?.41:.4),0,0,-s*quarter);
 };
 const SECTION={solid:'solidwall',glass:'glazing',half:'halfwall',arch:'archwall',door:'doorcase',post:'wallpost',stub:'halfpost'};
 wallPieces=(g,kind,spots)=>{fitting=true;row3(g,SECTION[kind],spots);fitting=false};
 doorLeaves=(g,x,z,turn)=>{
  const door=group(g,x,z);door.rotation.y=turn;fitting=true;
  const leaves=[-1,1].map(side=>{const leaf=group(door,side*.46);prop(leaf,'swingdoor',0,0,0,side===1?Math.PI:0);return {leaf,side}});
  fitting=false;return leaves;
 };
 contact=()=>{};
 const DISH={'pizza-margherita':'margherita',margherita:'margherita','sea-bass':'seabass','truffle-risotto':'risotto','eggs-benedict':'benedict'};
 const BY_STATION={oven:'focaccia',grill:'seabass',saute:'risotto','garde-manger':'caprese',coffee:'dessert',bar:'dessert'};
 portion=(parent,dish,x,y)=>{
  const meal=group(parent,x);meal.position.y=y<.3?y+.002:.535;
  if(y<.3)prop(meal,'plate').position.y=-.006;
  const k=DISH[dish.id]||(/pizza/i.test(dish.name)?'margherita':dish.cat==='dessert'||dish.category==='dessert'?'dessert':BY_STATION[dish.station]||'caprese');
  prop(meal,k).rotation.y=x*9;return meal;
 };

 /* ---- pictures for the shop ---- */
 const studio=new T.Scene();studio.environment=scene.environment;studio.background=new T.Color(0x2a2624);
 const key3=new T.DirectionalLight(0xffe6c8,2.4);key3.position.set(3,5,4);studio.add(key3);
 thumbnail=k=>{
  const key=[k,fabric,wallId,trimId].join('/');
  if(!previews.has(key)){
   const [w,h]=thumbnail.size||[296,192],out=new T.WebGLRenderTarget(w,h),px=new Uint8Array(w*h*4),subject=group(studio);
   piece(subject,k,k);setEnv(1);scene.userData.night=null;
   const b=new T.Box3().setFromObject(subject),m=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3());
   const lens3=new T.PerspectiveCamera(18,w/h,.5,30),d=Math.max(size.y*1.25,size.x*.95+size.z*.35)/2/Math.tan(T.MathUtils.degToRad(9))+.6;
   lens3.position.copy(m).add(new T.Vector3(.42,.42,.8).normalize().multiplyScalar(d));lens3.lookAt(m);lens3.updateMatrixWorld();
   const was=inside;inside=false;develop(studio,lens3,out,w,h);inside=was;
   gl.readRenderTargetPixels(out,0,0,w,h,px);out.dispose();studio.remove(subject);
   const c2=document.createElement('canvas');c2.width=w;c2.height=h;const q=c2.getContext('2d'),img=q.createImageData(w,h);
   for(let y=0;y<h;y++)img.data.set(px.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);
   q.putImageData(img,0,0);
   if(picturesLeft.size)return '<img alt="" width="100%" style="display:block" src="'+c2.toDataURL()+'">';
   previews.set(key,c2.toDataURL());
  }
  return '<img alt="" width="100%" style="display:block;border-radius:5px" src="'+previews.get(key)+'">';
 };
 /* A head and shoulders, for a photograph. */
 snapshot=(subject,[x,y,z],size)=>{
  const s=size*2,out=new T.WebGLRenderTarget(s,s),px=new Uint8Array(s*s*4),lens3=new T.PerspectiveCamera(12.5,1,.3,12);
  studio.add(subject);setEnv(1.15);key3.intensity=1.5;scene.userData.night=null;lens3.position.set(x+.1,y+.05,z+1.55);lens3.lookAt(x,y-.03,z);lens3.updateMatrixWorld();
  const was=inside,fog=studio.background;inside=false;studio.background=new T.Color(0x5a4a3c);develop(studio,lens3,out,s,s);inside=was;studio.background=fog;key3.intensity=2.4;
  gl.readRenderTargetPixels(out,0,0,s,s,px);out.dispose();studio.remove(subject);
  const a=document.createElement('canvas');a.width=a.height=s;const q=a.getContext('2d'),img=q.createImageData(s,s);
  for(let r=0;r<s;r++)img.data.set(px.subarray((s-1-r)*s*4,(s-r)*s*4),r*s*4);q.putImageData(img,0,0);return a.toDataURL('image/jpeg',.9);
 };
 buildRoom();drawRoom();
 /* a cover until every picture is unpacked */
 const curtain=document.createElement('div');
 curtain.style.cssText='position:absolute;inset:0;display:grid;place-items:center;background:#0b0e13;color:#e9d9bd;font:600 15px/1.4 inherit;letter-spacing:.04em;transition:opacity .6s;z-index:3';
 curtain.textContent='Setting the tables…';curtain.setAttribute('role','status');canvas.parentElement.append(curtain);
 const began=performance.now(),lift=()=>{
  if(picturesLeft.size&&performance.now()-began<15000)return void setTimeout(lift,60);
  curtain.style.opacity=0;setTimeout(()=>curtain.remove(),650);
 };
 setTimeout(lift,60);
}
