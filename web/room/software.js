// Orthographic fallback for browsers with GPU access disabled. Share the same
// meshes, camera and picking as the WebGL path, including the animated people.
function softwareRenderer(canvas,T){
 const ctx=canvas.getContext('2d');
 if(!ctx)throw Error('Canvas unavailable. Open OneStreet.html in Chrome or Safari.');
 let w,h,img,depth,pixels,previous='';
 const vp=new T.Matrix4(),m=new T.Matrix4(),v=new T.Vector3();
 function triangle(a,b,c,color){
   const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-a.x,ey=c.y-a.y;
   const det=dx*ey-dy*ex;
   if(det>=-1e-7)return;
   const left=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x))),right=Math.min(w-1,Math.max(a.x,b.x,c.x));
   const top=Math.max(0,Math.ceil(Math.min(a.y,b.y,c.y))),bottom=Math.min(h-1,Math.max(a.y,b.y,c.y));
   const light=.7+.43*Math.abs(det)/Math.hypot(det,dx*(c.z-a.z)-ex*(b.z-a.z),dy*(c.z-a.z)-ey*(b.z-a.z))+.08*Math.sign(Math.round(100*(dy*(c.z-a.z)-ey*(b.z-a.z))));
   const rgb=(0xff000000 | Math.min(255,(color>>16)*light) | (Math.min(255,((color>>8)&255)*light)<<8) | (Math.min(255,(color&255)*light)<<16));
   for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
     const u=((x-a.x)*ey-(y-a.y)*ex)/det,k=((y-a.y)*dx-(x-a.x)*dy)/det;
     if(u<-.00001||k<-.00001||u+k>1.00001)continue;
     const z=a.z+u*(b.z-a.z)+k*(c.z-a.z),i=y*w+x;
     if(z<depth[i]){depth[i]=z;pixels[i]=rgb}
   }
 }
 return {setPixelRatio(){},setSize(x,y){
   w=canvas.width=Math.max(1,x);h=canvas.height=Math.max(1,y);
   img=ctx.createImageData(w,h);pixels=new Uint32Array(img.data.buffer);depth=new Float32Array(w*h);previous='';
 },render(scene,cam){
   scene.updateMatrixWorld();cam.updateMatrixWorld();
   vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
   const meshes=[];let key=vp.elements.join();
   scene.traverseVisible(o=>{if(o.isMesh){meshes.push(o);key+=o.id+':'+o.matrixWorld.elements.join()}});
   if(previous===key)return;
   previous=key;pixels.fill(0);depth.fill(Infinity);
   for(const o of meshes){
     m.multiplyMatrices(vp,o.matrixWorld);
     const pos=o.geometry.attributes.position,idx=o.geometry.index.array,points=[],color=o.material.color.getHex();
     for(let i=0;i<pos.count;i++){
       v.fromBufferAttribute(pos,i).applyMatrix4(m);
       points.push({x:(1+v.x)*w/2,y:(1-v.y)*h/2,z:v.z*cam.far*h/(4*cam.top)});
     }
     for(let i=0;i<idx.length;i+=3)triangle(points[idx[i]],points[idx[i+1]],points[idx[i+2]],color);
   }
   ctx.putImageData(img,0,0);
 }};
}
