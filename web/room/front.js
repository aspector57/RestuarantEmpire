/* THE SIGN -- marks, lettering, and everything a restaurant's design is put on: the street front, the nameplate and mat seen
   from above, menu covers, and aprons (through wearApron in looks.js). Only draws; the design itself is core/brand.js. */
const MARK_NAMES={tomato:'Tomato branch',slice:'Pizza slice',cloche:'Cloche',wheat:'Wheat',fish:'Fish',letter:'Initial',own:'Your logo'};
const PRESETS={
 "Sunday's":{mark:'tomato',colors:['#1f4a37','#f1e4c6','#a5322b'],cook:{cut:'bib',color:0},server:{cut:'waist',color:0},menu:1},
 'Corner Slice':{mark:'slice',colors:['#a5322b','#f6ead2','#e0a63a'],cook:{cut:'bib',color:0},server:{cut:'bib',color:0},menu:0},
 'Midnight Pie':{mark:'letter',colors:['#1d2740','#e6c98a','#8a4a5e'],cook:{cut:'bib',color:0},server:{cut:'waist',color:0},menu:0}
};
const SERIF='italic 700 ',SERIFS="px Georgia,'Iowan Old Style','Times New Roman',serif";
let ownLogo=null,ownLogoOf=null;                              // the player's picture, once it has been read
const SIGN=(()=>{
 /* A mark drawn in a square of side s, in an ink and an accent. */
 function mark(x,id,s,ink,accent,letter){
  x.save();x.scale(s/100,s/100);x.lineCap=x.lineJoin='round';x.strokeStyle=x.fillStyle=ink;x.lineWidth=3.4;
  const leaf=(a,b,turn,k=1)=>{x.save();x.translate(a,b);x.rotate(turn);x.scale(k,k);x.beginPath();x.moveTo(0,0);x.bezierCurveTo(7,-13,22,-12,31,0);x.bezierCurveTo(21,8,8,9,0,0);x.fill();x.restore()};
  if(id==='own'&&ownLogo){const w=ownLogo.width,h=ownLogo.height,k=92/Math.max(w,h);x.drawImage(ownLogo,50-w*k/2,50-h*k/2,w*k,h*k)}
  else if(id==='tomato'){
   x.beginPath();x.moveTo(8,62);x.bezierCurveTo(30,34,58,26,94,32);x.stroke();x.beginPath();x.moveTo(54,33);x.quadraticCurveTo(58,44,54,54);x.moveTo(74,30);x.quadraticCurveTo(80,38,78,46);x.stroke();
   leaf(30,44,-2.1,.98);leaf(46,35,-1.35,.95);leaf(22,52,2.6,.8);leaf(34,44,2.05,.95);leaf(64,31,-.95,.72);
   for(const [a,b,r] of [[53,69,16],[79,59,13.5]]){x.fillStyle=accent;x.beginPath();x.arc(a,b,r,0,7);x.fill();x.fillStyle='#ffffff55';x.beginPath();x.ellipse(a-r*.38,b-r*.25,r*.16,r*.32,.5,0,7);x.fill();
    x.fillStyle=ink;for(let i=0;i<5;i++){x.save();x.translate(a,b-r+2);x.rotate(.25+i*.66-1.4+1.57);x.beginPath();x.ellipse(0,4.5,2,6,0,0,7);x.fill();x.restore()}}
  }else if(id==='slice'){
   x.save();x.translate(52,50);x.rotate(.3);x.beginPath();x.moveTo(-32,-25);x.lineTo(0,42);x.lineTo(32,-25);x.quadraticCurveTo(0,-38,-32,-25);x.fillStyle=ink;x.fill();
   x.lineWidth=11;x.beginPath();x.moveTo(-34,-30);x.quadraticCurveTo(0,-45,34,-30);x.stroke();
   x.fillStyle=accent;for(const [a,b,r] of [[-11,-13,7.5],[11,-10,7.5],[0,9,6.5],[3,25,3.4]]){x.beginPath();x.arc(a,b,r,0,7);x.fill()}
   x.lineWidth=5;x.beginPath();x.moveTo(-13,16);x.lineTo(-13,29);x.moveTo(13,18);x.lineTo(13,25);x.stroke();x.restore();
  }else if(id==='cloche'){
   x.beginPath();x.arc(50,64,33,Math.PI,0);x.closePath();x.fill();x.beginPath();x.arc(50,26,5.5,0,7);x.fill();x.lineWidth=6;x.beginPath();x.moveTo(8,74);x.lineTo(92,74);x.stroke();
   x.strokeStyle=accent;x.lineWidth=4;x.beginPath();x.arc(50,64,23,3.5,4.5);x.stroke();
  }else if(id==='wheat'){
   x.beginPath();x.moveTo(50,94);x.quadraticCurveTo(47,55,50,20);x.stroke();
   for(let i=0;i<5;i++)for(const s of [-1,1]){x.fillStyle=i%2?accent:ink;x.save();x.translate(50+s*3,68-i*12);x.rotate(s*.62);x.beginPath();x.ellipse(s*5,-7,5,10.5,0,0,7);x.fill();x.restore()}
   x.fillStyle=ink;x.beginPath();x.ellipse(50,10,4.6,10,0,0,7);x.fill();
  }else if(id==='fish'){
   x.beginPath();x.moveTo(6,50);x.bezierCurveTo(24,22,56,22,74,48);x.lineTo(94,30);x.quadraticCurveTo(86,50,94,70);x.lineTo(74,52);x.bezierCurveTo(56,78,24,78,6,50);x.fill();
   x.strokeStyle=accent;x.lineWidth=3.6;for(const a of [40,50,60]){x.beginPath();x.arc(a-9,50,13,-.8,.8);x.stroke()}x.fillStyle=accent;x.beginPath();x.arc(20,46,3.4,0,7);x.fill();
  }else{x.font=SERIF+88+SERIFS;x.textAlign='center';x.textBaseline='alphabetic';x.fillText((letter||'P').slice(0,1).toUpperCase(),50,80);x.strokeStyle=accent;x.lineWidth=4;x.beginPath();x.moveTo(24,92);x.lineTo(76,92);x.stroke()}
  x.restore();
 }
 const canvasOf=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 const light=c=>{const n=parseInt(c.slice(1),16);return ((n>>16)*.3+(n>>8&255)*.59+(n&255)*.11)/255};
 /* The color of the three that can best be read on a ground. */
 const inkOn=(b,ground)=>b.colors.filter(c=>c!==ground).sort((p,q)=>Math.abs(light(q)-light(ground))-Math.abs(light(p)-light(ground)))[0]||(light(ground)>.5?'#1d1a17':'#f6efe0');
 const accentOn=(b,ground,ink)=>{const c=b.colors.find(c=>c!==ground&&c!==ink);return c&&Math.abs(light(c)-light(ground))>.09?c:ink};
 function lettering(x,b,name,cx,cy,w,h,ground,withMark=true){
  const ink=inkOn(b,ground),accent=accentOn(b,ground,ink);let size=h;x.font=SERIF+size+SERIFS;
  const wide=()=>x.measureText(name).width+(withMark?size*1.75:0);while(wide()>w&&size>8){size*=.94;x.font=SERIF+size+SERIFS}
  const all=wide(),from=cx-all/2;
  if(withMark){x.save();x.translate(from,cy-size*.86);mark(x,b.mark,size*1.5,ink,accent,name);x.restore()}
  x.font=SERIF+size+SERIFS;x.fillStyle=ink;x.textAlign='left';x.textBaseline='middle';x.fillText(name,from+(withMark?size*1.75:0),cy+size*.02);
 }
 const textures=new Map();
 function texture(key,w,h,draw){
  key+=ownLogoOf?'/'+ownLogoOf.length:'';if(textures.has(key))return textures.get(key);
  if(textures.size>60){for(const t of textures.values())t.dispose();textures.clear()}
  const c=canvasOf(w,h);draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;textures.set(key,t);return t;
 }
 const cloth=(x,w,h)=>{for(let i=0;i<h;i+=3){x.fillStyle=i%6?'#0000000a':'#ffffff0a';x.fillRect(0,i,w,1.5)}};
 const api={
  mark,lettering,inkOn,
  picture(b,name,s,ground=b.colors[0]){const c=canvasOf(s,s),x=c.getContext('2d'),ink=inkOn(b,ground);mark(x,b.mark,s,ink,accentOn(b,ground,ink),name);return c.toDataURL()},
  apronMark(b,color,name){const ink=inkOn(b,color);return texture('apron/'+JSON.stringify([b,color,name[0]]),256,256,x=>{mark(x,b.mark,256,ink,accentOn(b,color,ink),name)})},
  awning:(b,name)=>texture('awning/'+JSON.stringify([b.mark,b.colors,name]),2048,256,(x,w,h)=>{x.fillStyle=b.colors[0];x.fillRect(0,0,w,h);cloth(x,w,h);x.scale(.8,1);lettering(x,b,name,w/1.6,h*.52,w*.98,h*.6,b.colors[0])}),
  valance:b=>texture('valance/'+b.colors,1024,64,(x,w,h)=>{x.fillStyle=b.colors[0];x.beginPath();x.moveTo(0,0);x.lineTo(w,0);for(let i=32;i>0;i--)x.arc((i-.5)*w/32,h*.55,w/64,0,Math.PI);x.closePath();x.fill();x.strokeStyle=inkOn(b,b.colors[0]);x.lineWidth=4;x.beginPath();for(let i=32;i>0;i--)x.arc((i-.5)*w/32,h*.5,w/64-2,0,Math.PI);x.stroke()}),
  plate:(b,name)=>texture('plate/'+JSON.stringify([b.mark,b.colors,name]),1024,160,(x,w,h)=>{x.fillStyle=b.colors[0];x.fillRect(0,0,w,h);x.strokeStyle=inkOn(b,b.colors[0]);x.lineWidth=5;x.strokeRect(10,10,w-20,h-20);lettering(x,b,name,w/2,h*.53,w*.88,h*.5,b.colors[0])}),
  mat:(b,name)=>texture('mat/'+JSON.stringify([b.mark,b.colors,name[0]]),512,320,(x,w,h)=>{x.fillStyle=b.colors[0];x.fillRect(0,0,w,h);const ink=inkOn(b,b.colors[0]);x.strokeStyle=ink;x.lineWidth=8;x.strokeRect(18,18,w-36,h-36);x.translate(w/2-105,h/2-105);mark(x,b.mark,210,ink,accentOn(b,b.colors[0],ink),name)}),
  cover:(b,name)=>texture('cover/'+JSON.stringify([b,name]),384,512,(x,w,h)=>{const g=b.colors[b.menu];x.fillStyle=g;x.fillRect(0,0,w,h);cloth(x,w,h);const ink=inkOn(b,g);x.strokeStyle=ink;x.lineWidth=3;x.strokeRect(20,20,w-40,h-40);x.save();x.translate(w/2-75,130);mark(x,b.mark,150,ink,accentOn(b,g,ink),name);x.restore();lettering(x,b,name,w/2,345,w*.76,54,g,false)}),
  /* For the insets beside a big picture. */
  coverPicture(b,name){return api.cover(b,name).image.toDataURL('image/jpeg',.9)},
  read(src,then){if(src===ownLogoOf)return then?.();if(!src){ownLogo=ownLogoOf=null;return then?.()}const i=new Image();i.onload=()=>{ownLogo=i;ownLogoOf=src;then?.()};i.onerror=()=>then?.();i.src=src}
 };
 return api;
})();

/* ---- the street front: brick, two windows upstairs, and the awning. Built only when somebody stands outside. ---- */
const FRONT=(()=>{
 let house=null,signs=null,key='',out=false;
 const flat=(parent,map,x,y,z,w,h,o={})=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,color:0xd8d8d8,roughness:.85,side:T.DoubleSide,...o}));m.position.set(x,y,z);m.castShadow=!!o.casts;m.receiveShadow=true;delete m.material.casts;parent.add(m);return m};
 function build(b,name){
  house?.removeFromParent();if(!props)return;
  const F=roomDepth-3.5,g=house=group(structure,0,F);g.name='front';g.visible=out;
  slab(g,'brick',0,3.62,.05,9.4,2.4,'z');
  for(const s of [-1,1]){slab(g,'brick',s*4.62,1.2,.06,.34,2.5,'z');prop(g,'sconce',s*4.62,1.42,.08)}
  box(g,0x2a2420,0,4.86,.1,9.7,.16,.3);box(g,0x3a302a,0,2.52,.07,9.5,.1,.12);
  for(const x of [-2.6,2.6]){prop(g,'bigwindow',x,2.02,.07);const glow=new T.Mesh(new T.PlaneGeometry(1.66,1.22),new T.MeshBasicMaterial({color:0x4a3520}));glow.position.set(x,3.52,.065);g.add(glow);prop(g,'planter',x,2.72,.2)}
  if(b){
   const top=2.94,low=2.2,deep=.72,slope=Math.hypot(top-low,deep),a=flat(g,SIGN.awning(b,name),0,(top+low)/2,.1+deep/2,9,slope,{casts:true});a.rotation.x=-Math.atan2(deep,top-low);a.castShadow=true;
   flat(g,SIGN.valance(b),0,low-.1,.1+deep+.004,9,.22,{transparent:true,alphaTest:.4});
   for(const s of [-1,1]){const side=new T.BufferGeometry();side.setAttribute('position',new T.BufferAttribute(new Float32Array([0,top,.1,0,low,.1,0,low,.1+deep]),3));side.computeVertexNormals();const m=new T.Mesh(side,new T.MeshStandardMaterial({color:b.colors[0],side:T.DoubleSide,roughness:.9}));m.position.x=s*4.5;g.add(m)}
  }
  const l=new T.PointLight(0xffd6a0,2.2,7,1.5);l.position.set(0,1.9,2.2);g.add(l);
 }
 /* Seen from above the front wall is open, so the name stands on the pavement and the mark lies on the mat. */
 function dress(b,name){
  const now=JSON.stringify([b,name,roomDepth,ownLogoOf?.length]);if(now===key&&signs?.parent)return;key=now;
  signs?.removeFromParent();signs=null;MENU.cover=null;
  if(!b||!props)return;
  const F=roomDepth-3.5,g=signs=group(structure,0,F);g.name='signs';g.userData.outside=true;
  const mat=flat(g,SIGN.mat(b,name),0,-.02,.66,1,.62);mat.rotation.x=-Math.PI/2;
  const board=group(g,2.62,1.02);board.rotation.x=-.5;box(board,0x2a2420,0,.12,-.016,2.5,.44,.03);flat(board,SIGN.plate(b,name),0,.12,.003,2.42,.38);
  MENU.cover=SIGN.cover(b,name);hideFromMirror();
 }
 return {build,dress,get out(){return out},show(on){out=on;if(house)house.visible=on;if(signs)signs.children.slice(1).forEach(o=>o.visible=!on)},gone(){key=''}};
})();
