// CPU fallback for browsers with GPU access disabled. Share the same
// meshes, camera and picking as the WebGL path, including the animated people.
function softwareRenderer(canvas,T){
 const ctx=canvas.getContext('2d');
 if(!ctx)throw Error('Canvas unavailable. Open Dinner3D.html in Chrome or Safari.');
 let w,h,img,depth,pixels,output,samples,previous='';
 const vp=new T.Matrix4(),m=new T.Matrix4(),v=new T.Vector3();
 let texture,shade,skin,mood;
 const vertex=new T.Vector3(),n0=new T.Vector3(),n1=new T.Vector3();
 function triangle(a,b,c,color){
   if(a.z< -1||b.z< -1||c.z< -1)return;
   const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-a.x,ey=c.y-a.y;
   const det=dx*ey-dy*ex;
   if(det>=-1e-7)return;
   const left=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x))),right=Math.min(w-1,Math.max(a.x,b.x,c.x));
   const top=Math.max(0,Math.ceil(Math.min(a.y,b.y,c.y))),bottom=Math.min(h-1,Math.max(a.y,b.y,c.y));
   for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
     const u=((x-a.x)*ey-(y-a.y)*ex)/det,k=((y-a.y)*dx-(x-a.x)*dy)/det;
     if(u<-.00001||k<-.00001||u+k>1.00001)continue;
     const z=a.z+u*(b.z-a.z)+k*(c.z-a.z),i=y*w+x;
     if(z<depth[i]){
       if(shade){
         const q=64/(a.w+u*(b.w-a.w)+k*(c.w-a.w));
         const tx=(q*(a.u+u*(b.u-a.u)+k*(c.u-a.u)))&63;
         const ty=(q*(a.v+u*(b.v-a.v)+k*(c.v-a.v)))&63;
         const f=1-texture[(ty*64+tx)*4+3]/255;
         const old=pixels[i];
         if(old)pixels[i]=0xff000000|((old&255)*f)|(((old>>8)&255)*f)<<8|(((old>>16)&255)*f)<<16;
         continue;
       }
       depth[i]=z;
       const light=a.l+u*(b.l-a.l)+k*(c.l-a.l);
       let l=.11+.97*light;
       if(texture){
         const q=256/(a.w+u*(b.w-a.w)+k*(c.w-a.w));
         const tx=(q*(a.u+u*(b.u-a.u)+k*(c.u-a.u)))&255;
         const ty=(q*(a.v+u*(b.v-a.v)+k*(c.v-a.v)))&255;
         l*=texture[(ty*256+tx)*4]/255;
       }
       if(skin)l=.23+.84*light;
       if(mood)l*=mood===1?1.15:.84;
       const shadow=Math.max(0,Math.min(1,(.83-light)*2.8));
       const redTint=skin?a.r+u*(b.r-a.r)+k*(c.r-a.r):1;
       const blueTint=skin?a.b+u*(b.b-a.b)+k*(c.b-a.b):1;
       const r=(color>>16)*l*1.055*redTint+5*shadow;
       const g=((color>>8)&255)*l*(1-.055*shadow);
       const blue=(color&255)*l*blueTint*(mood===2?.72:mood===1?1:.93)+18*shadow;
       pixels[i]=0xff000000|Math.min(255,r)|Math.min(255,g)<<8|Math.min(255,blue)<<16;
     }
   }
 }
 return {setPixelRatio(){},setSize(x,y){
   canvas.width=Math.max(1,x);canvas.height=Math.max(1,y);
   // Cover four subpixels on smaller displays. Bound the fallback's work on large canvases.
   samples=canvas.width*canvas.height<=540000?2:1;
   w=canvas.width*samples;h=canvas.height*samples;
   img=ctx.createImageData(canvas.width,canvas.height);
   output=new Uint32Array(img.data.buffer);
   pixels=samples===1?output:new Uint32Array(w*h);
   depth=new Float32Array(w*h);previous='';
 },render(scene,cam){
   scene.updateMatrixWorld();cam.updateMatrixWorld();
   vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
   const night=scene.userData.night||0;
   mood=scene.userData.mood||0;
   const meshes=[];let key=vp.elements.join()+night+'/'+mood;
   scene.traverseVisible(o=>{if(o.isBone)key+=o.matrixWorld.elements.join();if(o.isMesh){meshes.push(o);key+=o.id+':'+o.matrixWorld.elements.join()+'_'+(o.morphTargetInfluences?.[0]||0)}});
   if(previous===key)return;
   meshes.sort((a,b)=>Number(a.material.transparent)-Number(b.material.transparent));
   previous=key;pixels.fill(0);depth.fill(Infinity);
   for(const o of meshes){
     m.multiplyMatrices(vp,o.matrixWorld);
     const pos=o.geometry.attributes.position,idx=o.geometry.index.array,points=[],color=o.material.color.getHex();
     const normal=new T.Matrix3().getNormalMatrix(o.matrixWorld),norm=o.geometry.attributes.normal;
     const mat=m.elements,uv=o.geometry.attributes.uv,tint=o.geometry.attributes.color;texture=o.material.map?.image?.data;shade=o.material.transparent&&!!texture;
     // Garments use two influences with translation-only rest poses.
     skin=!!tint;
     const {skinIndex,skinWeight}=o.geometry.attributes;
     const bones=o.skeleton?.bones;
     const smile=o.morphTargetInfluences?.[0];
     for(let i=0;i<pos.count;i++){
       vertex.fromBufferAttribute(pos,i);
       if(smile)vertex.addScaledVector(n0.fromBufferAttribute(o.geometry.morphAttributes.position[0],i),smile);
       v.fromBufferAttribute(norm,i);
       if(bones){
         o.applyBoneTransform(i,vertex);
         n0.copy(v).transformDirection(bones[skinIndex.getX(i)].matrixWorld);
         n1.copy(v).transformDirection(bones[skinIndex.getY(i)].matrixWorld);
         v.copy(n0).lerp(n1,skinWeight.getY(i)).normalize();
       }else v.applyMatrix3(normal).normalize();
       const {x,y,z}=vertex;
       let l=color===0xffecad?1.55:.51+.17*v.y+.49*Math.max(0,v.x*.45+v.y*.74+v.z*.48);
       if(cam.isPerspectiveCamera&&color!==0xffecad){
         const e=o.matrixWorld.elements;
         const wx=e[0]*x+e[4]*y+e[8]*z+e[12],wy=e[1]*x+e[5]*y+e[9]*z+e[13],wz=e[2]*x+e[6]*y+e[10]*z+e[14];
         const lamp=Math.min((wx+3.35)**2,(wx-.2)**2,(wx-3.35)**2);
         l=l*(.85-.29*night)+(.25+.34*night)/(.8+lamp+(wy-1.6)**2+(wz+.85)**2)+.14*Math.max(0,v.y);
         if(color===0xffc772)l=1.28;
         if(wy>.48&&wy<1.2)l+=night*.19*Math.max(0,1-2*Math.abs(wy-.76));
       }
       const q=mat[3]*x+mat[7]*y+mat[11]*z+mat[15];
       const green=tint?Math.sqrt(tint.getY(i)):1;
       l*=green;
       points.push({r:tint?Math.sqrt(tint.getX(i))/green:1,b:tint?Math.sqrt(tint.getZ(i))/green:1,u:uv?uv.getX(i):0,v:uv?uv.getY(i):0,x:mat[0]*x+mat[4]*y+mat[8]*z+mat[12],y:mat[1]*x+mat[5]*y+mat[9]*z+mat[13],z:mat[2]*x+mat[6]*y+mat[10]*z+mat[14],q,l});
     }
     const screen=p=>p.projected??=( {x:(1+p.x/p.q)*w/2,y:(1-p.y/p.q)*h/2,z:Math.max(-1,p.z/p.q),l:p.l,r:p.r,b:p.b,u:p.u/p.q,v:p.v/p.q,w:1/p.q} );
     for(let i=0;i<idx.length;i+=3){
       const a=points[idx[i]],b=points[idx[i+1]],c=points[idx[i+2]];
       if(a.q>=cam.near&&b.q>=cam.near&&c.q>=cam.near){
         triangle(screen(a),screen(b),screen(c),color);continue;
       }
       if(a.q<cam.near&&b.q<cam.near&&c.q<cam.near)continue;
       const poly=[];let last=c;
       for(const p of [a,b,c]){
         if((last.q<cam.near)!==(p.q<cam.near)){
           const k=(cam.near-last.q)/(p.q-last.q),edge={q:cam.near};
           for(const axis of ['x','y','z','l','u','v','r','b'])edge[axis]=last[axis]+k*(p[axis]-last[axis]);
           poly.push(screen(edge));
         }
         if(p.q>=cam.near)poly.push(screen(p));
         last=p;
       }
       for(let j=2;j<poly.length;j++)triangle(poly[0],poly[j-1],poly[j],color);
     }
   }
   // Recover view distance from normalized device depth for the ink edge.
   const {near,far,isPerspectiveCamera}=cam;
   for(let i=0;i<depth.length;i++){
     if(depth[i]===Infinity)continue;
     const t=(1+depth[i])*.5;
     depth[i]=isPerspectiveCamera?near*far/(far-t*(far-near)):near+t*(far-near);
   }
   for(let y=1;y<h-1;y++)for(let i=y*w+1;i<(y+1)*w-1;i++){
     const d=depth[i],jump=Math.max(depth[i-1],depth[i+1],depth[i-w],depth[i+w])-d;
     const threshold=isPerspectiveCamera?Math.max(.024,d*.02):.32;
     if(jump>threshold){
       const c=pixels[i],ink=(isPerspectiveCamera?.24:.21)*Math.min(1,jump/threshold-1);
       pixels[i]=0xff000000|((c&255)*(1-ink)+43*ink)|(((c>>8)&255)*(1-ink)+20*ink)<<8|(((c>>16)&255)*(1-ink)+31*ink)<<16;
     }
   }
   if(samples===2){
     let out=0;
     for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
       const j=y*w+x,a=pixels[j],b=pixels[j+1],c=pixels[j+w],d=pixels[j+w+1];
       const count=(a>>>31)+(b>>>31)+(c>>>31)+(d>>>31);
       if(!count){output[out++]=0;continue}
       const r=((a&255)+(b&255)+(c&255)+(d&255))/count;
       const g=(((a>>8)&255)+((b>>8)&255)+((c>>8)&255)+((d>>8)&255))/count;
       const blue=(((a>>16)&255)+((b>>16)&255)+((c>>16)&255)+((d>>16)&255))/count;
       output[out++]=r|(g<<8)|(blue<<16)|(Math.round(255*count/4)<<24);
     }
   }
   ctx.putImageData(img,0,0);
 }};
}
