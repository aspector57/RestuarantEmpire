/* CREATE YOUR OWNER, CREATE YOUR RESTAURANT -- a panel at the left and the real room at the right: whoever stands there is the
   person who will be cooking, and the awning is the one over the door. After ChatGPT's two pictures in docs/previews/.

     CREATOR.open('owner' | 'restaurant', { draft, done(draft), back() })

   Opened from the title (the choices are kept for the next game that is started) or from the desk of a game already going.
   Nothing is offered here that is not drawn in the game. What is kept: ids and colors, through core/brand.js. */
const CREATOR=(()=>{
 const KEEP='one-street-look',real=typeof document.createElement==='function'&&typeof localStorage!=='undefined';
 const drawn=!!(cast&&props);                                // without the character file there is nobody to dress
 const FACES=[['Female_Adult_11','Ana'],['Male_Adult_07','Leo'],['Male_Adult_12','Marcus'],['Business_Female_03','Mei'],['Female_Adult_06','Noor'],['Male_Adult_08','Will'],['Female_Adult_15','Clare'],['Business_Male_02','Ken'],
  ['Female_Adult_14','Ines'],['Male_Adult_03','Walter'],['Female_Adult_08','Rosa'],['Male_Adult_02','Tom'],['Female_Adult_09','Joan'],['Male_Adult_13','Nick'],['Female_Adult_17','Fern'],['Male_Adult_14','Hal']];
 const NO_HAIR=new Set(['Female_Adult_06']);                 // a scarf: there is no hair to color
 const COLORS=['#1f4a37','#1d2740','#a5322b','#5c2a3e','#26282b','#8a5a24','#33627a','#6c7f5a','#f1e4c6','#e6c98a','#e0a63a','#f7f3ea','#d98f7a','#c9ccd0'];
 const SHIRT_NAMES=['Linen','Gray','Navy','Brick red','Olive','Charcoal','Rose','Ochre'],APRON_NAMES=['Green','Red','Navy','Black','Ochre','Cream','Brown','Sage'];
 const first=()=>({person:FACES[0][0],skin:null,hair:null,shirt:0,apron:0,build:0});
 const clone=v=>v==null?v:JSON.parse(JSON.stringify(v));
 let root=null,kind='',draft=null,o=null,tab='brand',figures=[],spin=0,turning=0,page=0,pick=0,was=null,problem='',locked={};
 const el=(tag,cls,html)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(html!=null)n.innerHTML=html;return n};
 const nameNow=()=>(draft.name||'').trim();
 const restaurantName=()=>nameNow()||o?.name||'Your restaurant';

 /* ---- the panel ---- */
 const CLOCHE='<svg viewBox="0 0 64 40" aria-hidden="true"><path d="M8 31a24 21 0 0 1 48 0z M4 36h56 M32 10V6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><circle cx="32" cy="5" r="2.6" fill="currentColor"/></svg>';
 const stepper=(id,label,text)=>'<div class="stepper" role="group" aria-label="'+label+'"><span>'+label+'</span><div><button data-step="'+id+'" data-by="-1" aria-label="Previous '+label.toLowerCase()+'">‹</button><output aria-live="polite">'+esc(text)+'</output><button data-step="'+id+'" data-by="1" aria-label="Next '+label.toLowerCase()+'">›</button></div></div>';
 const dots=(id,list,now,names)=>'<div class="dots" role="group">'+list.map((c,i)=>'<button data-set="'+id+'" data-to="'+i+'" aria-pressed="'+(now===i)+'" aria-label="'+names(i)+'" title="'+names(i)+'" style="--c:'+c+'"></button>').join('')+'</div>';
 const as=(id,text,on)=>'<button class="asis" data-set="'+id+'" data-to="" aria-pressed="'+on+'">'+text+'</button>';
 function ownerPanel(){
  const d=draft.owner,shown=FACES.slice(page*4,page*4+4);
  return '<label class="field"><span>Name</span><input id="creatorName" maxlength="30" autocomplete="off" placeholder="Alex Rivera" value="'+esc(draft.player||'')+'"></label>'+
   '<div class="faces">'+shown.map(([id,n])=>'<button data-face="'+id+'" aria-pressed="'+(d.person===id)+'" aria-label="'+n+'"><img alt="" data-portrait=\''+JSON.stringify({person:id,skin:d.person===id?d.skin:null,hair:d.person===id?d.hair:null,shirt:0,apron:null,build:0})+'\'></button>').join('')+'</div>'+
   '<div class="pager"><button data-page="-1" aria-label="Previous faces">‹</button><span>'+(page+1)+' of '+FACES.length/4+'</span><button data-page="1" aria-label="More faces">›</button><button class="link" data-act="shuffle">Surprise me</button></div>'+
   '<h3>Skin tone '+as('skin','Natural',d.skin==null)+'</h3>'+dots('skin',TONES,d.skin,i=>'Skin tone '+(i+1)+' of 8')+
   (NO_HAIR.has(d.person)?'':'<h3>Hair '+as('hair','Natural',d.hair==null)+'</h3>'+dots('hair',HAIRS.map(h=>h[0]),d.hair,i=>HAIRS[i][1]))+
   '<hr>'+stepper('build','Build',['Slim','Medium','Broad'][d.build+1])+stepper('shirt','Outfit',d.shirt==null?'Their own clothes':SHIRT_NAMES[d.shirt]+' top')+stepper('apron','Apron',d.apron==null?'None':APRON_NAMES[d.apron]);
 }
 function restaurantPanel(){
  const b=draft.brand,tabs=[['brand','Brand'],['uniforms','Uniforms'],['interior','Interior']];
  let body='';
  if(tab==='brand')body='<h3>Start from</h3><div class="presets">'+Object.entries(PRESETS).map(([n,p])=>'<button data-preset="'+esc(n)+'" style="--a:'+p.colors[0]+';--b:'+p.colors[1]+'">'+esc(n)+'</button>').join('')+'</div>'+
   '<h3>Logo</h3><div class="logos">'+Object.keys(MARK_NAMES).filter(m=>m!=='own'||draft.logo).map(m=>'<button data-mark="'+m+'" aria-pressed="'+(b.mark===m)+'" aria-label="'+MARK_NAMES[m]+'" title="'+MARK_NAMES[m]+'"><img alt="" src="'+SIGN.picture({...b,mark:m},restaurantName(),120)+'"></button>').join('')+'</div>'+
   '<button class="upload" data-act="upload"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4 M7 9l5-5 5 5 M4 15v5h16v-5" fill="none" stroke="currentColor" stroke-width="2"/></svg>'+(draft.logo?'Replace your logo':'Upload logo')+'</button>'+(problem?'<p class="problem" role="alert">'+esc(problem)+'</p>':'')+
   '<h3>Brand colors</h3><div class="colors">'+b.colors.map((c,i)=>'<button data-slot="'+i+'" aria-pressed="'+(pick===i)+'" aria-label="'+['Main','Paper','Accent'][i]+' color" style="--c:'+c+'"><span>'+['Main','Paper','Accent'][i]+'</span></button>').join('')+'</div>'+
   '<div class="dots small">'+COLORS.map(c=>'<button data-color="'+c+'" aria-pressed="'+(b.colors[pick]===c)+'" aria-label="'+c+'" style="--c:'+c+'"></button>').join('')+'<label class="any" title="Any color"><input type="color" id="creatorColor" aria-label="Any color" value="'+b.colors[pick]+'"></label></div>';
  else if(tab==='uniforms')body=['cook','server'].map(w=>'<h3>'+(w==='cook'?'Kitchen':'Dining room')+'</h3>'+stepper(w+'.cut','Apron',{bib:'Full apron',waist:'Waist apron',none:'No apron'}[b[w].cut])+(b[w].cut==='none'?'':stepper(w+'.color','Color',['Main','Paper','Accent'][b[w].color]))).join('')+'<hr>'+stepper('menu','Menu cover',['Main','Paper','Accent'][b.menu]);
  else body=Object.entries(LOOKS).map(([k,[n,list]])=>stepper('look.'+k,n,list[(draft.look||{})[k]||0])).join('');
  return '<label class="field"><input id="creatorName" aria-label="Restaurant name" maxlength="40" autocomplete="off" placeholder="'+esc(o.name||'Restaurant name')+'" value="'+esc(draft.name||'')+'"></label>'+
   '<div class="tabs3" role="tablist">'+tabs.map(([id,n])=>'<button role="tab" data-tab="'+id+'" aria-selected="'+(tab===id)+'">'+n+'</button>').join('')+'</div>'+body;
 }
 function render(){
  const at=root.querySelector('.scroll')?.scrollTop||0,focus=document.activeElement?.dataset?JSON.stringify(document.activeElement.dataset):'';
  root.querySelector('.scroll').innerHTML=kind==='owner'?ownerPanel():restaurantPanel();root.querySelector('.scroll').scrollTop=at;
  if(focus&&focus!=='{}')[...root.querySelectorAll('button')].find(b=>JSON.stringify(b.dataset)===focus)?.focus({preventScroll:true});
  const n=root.querySelector('#creatorName');n.oninput=()=>{if(kind==='owner')draft.player=n.value;else{draft.name=n.value;clearTimeout(render.late);render.late=setTimeout(scene3,250)}};
  const any=root.querySelector('#creatorColor');if(any)any.onchange=()=>{draft.brand.colors[pick]=any.value;changed()};
  root.querySelector('.insets').hidden=kind!=='restaurant'||tab!=='brand';faces();
 }
 /* Faces are photographed one at a time, so the panel is never held up. */
 function faces(){
  clearTimeout(faces.next);const img=root?.querySelector('img[data-portrait]:not([src])');if(!img)return;
  const src=portrait({owner:JSON.parse(img.dataset.portrait)});if(src)img.src=src;
  faces.next=setTimeout(faces,src?20:150);
 }
 function changed(){render();scene3()}
 /* On their own in front of the pass to be looked at, or a dinner going on behind the window. */
 let crowd=null;
 function company3(){const n=kind==='owner'||tab==='uniforms'?0:5;if(n===crowd&&stand)return;crowd=n;standIns(n);if(!n&&stand)stand.staff=[];sceneAlive=true}

 /* ---- the room at the right ---- */
 const spot=()=>[.12,kitchenRows-3.5+1.05];
 function scene3(){
  if(!root||!drawn)return;
  for(const f of figures)f.removeFromParent(),f.dispatchEvent({type:'removed'});figures=[];company3();
  const b=draft.brand,name=restaurantName(),put=(g,x,z)=>{scene.add(g);g.position.set(x,standingLift,z);if(g.tray)g.tray.visible=false;if(g.tool)g.tool.visible=false;if(g.shadow)g.shadow.visible=false;figures.push(g)};
  if(kind==='owner'){FRONT.show(false);const [x,z]=spot();put(ownerPerson(draft.owner,'cook',b&&draft.owner.apron!=null?SIGN.apronMark(b,APRONS[draft.owner.apron],name):null),x,z)}
  else{
   FRONT.build(b,name);FRONT.show(tab==='brand');
   if(tab==='uniforms'){const [x,z]=spot();for(const [i,w] of ['cook','server'].entries()){const g=realPerson(cast.index.staff[i?4:1],w);if(b[w].cut!=='none')wearApron(g,b.colors[b[w].color],SIGN.apronMark(b,b.colors[b[w].color],name),b[w].cut);put(g,x+(i?.34:-.34),z-.05*i)}}
   if(tab==='interior'){const l=draft.look||{};[finishId,wallId,fabric,faceId,trimId,lampId]=['floor','wall','color','face','trim','lamp'].map(k=>l[k]||0);styleRoom();drawRoom()}
   const [apron,menu]=root.querySelectorAll('.insets img');apron.src=apronPicture(b,name);menu.src=SIGN.coverPicture(b,name);
  }
 }
 function apronPicture(b,name){
  const c=document.createElement('canvas');c.width=c.height=240;const x=c.getContext('2d'),d=b.cook.cut==='none'?b.server:b.cook,col=b.colors[d.color];
  x.fillStyle='#4a3b30';x.fillRect(0,0,240,240);x.fillStyle='#eee9df';x.beginPath();x.moveTo(22,240);x.quadraticCurveTo(22,70,78,42);x.quadraticCurveTo(120,62,162,42);x.quadraticCurveTo(218,70,218,240);x.fill();x.strokeStyle='#cfc7b8';x.lineWidth=2;x.beginPath();x.moveTo(120,56);x.lineTo(120,240);x.stroke();
  if(d.cut==='none')return c.toDataURL();
  const waist=d.cut==='waist';x.fillStyle=col;x.beginPath();if(waist)x.rect(34,168,172,72);else{x.moveTo(76,92);x.lineTo(164,92);x.quadraticCurveTo(166,150,204,172);x.lineTo(206,240);x.lineTo(34,240);x.lineTo(36,172);x.quadraticCurveTo(74,150,76,92)}x.fill();
  if(!waist){x.strokeStyle=col;x.lineWidth=9;x.beginPath();x.moveTo(82,94);x.lineTo(90,50);x.moveTo(158,94);x.lineTo(150,50);x.stroke()}
  const i=SIGN.inkOn(b,col);x.save();x.translate(waist?98:84,waist?180:106);SIGN.mark(x,b.mark,waist?44:72,i,b.colors.find(k=>k!==col&&k!==i)||i,name);x.restore();return c.toDataURL();
 }
 function frame(now){
  if(!root)return;
  const w=canvas.clientWidth,h=Math.max(1,canvas.clientHeight),box=root.querySelector('.panel3').getBoundingClientRect(),tall=box.width>innerWidth*.8,c=canvas.getBoundingClientRect();
  const px=tall?0:Math.max(0,Math.min(w,box.right-c.left)),py=tall?Math.max(0,c.bottom-box.top):0;
  let from,look,fov;const [x,z]=spot(),narrow=Math.max(1,.95*(h-py)/Math.max(1,w-px));
  if(kind==='owner'){from=[x+.1,1.12,z+1.76*Math.min(1.25,narrow)];look=[x,.95,z];fov=32}
  else if(tab==='brand'){const F=roomDepth-3.5;from=[.5,1.25,F+8.6*narrow];look=[.05,1.78,F];fov=34}
  else if(tab==='uniforms'){from=[x,1.06,z+2.1*narrow];look=[x,.72,z];fov=37}
  else{const d=roomDepth-4.2;from=[3.35,1.35,d];look=[-.6,.75,-.4];fov=56}
  eye.position.set(...from);eye.lookAt(...look);eye.aspect=w/h;eye.fov=fov*(tall?1.25:1);
  eye.setViewOffset(w,h,-px/2,py/2,w,h);eye.updateProjectionMatrix();eye.updateMatrixWorld();
  spin+=turning*.03;
  figures.forEach((g,i)=>{g.rotation.y=spin+(figures.length>1?(i?-.16:.16):0);livePose(g,{id:'creator'+i,mood:'content'},{seated:false,moved:0});if(g.tray)g.tray.visible=false;if(g.tool)g.tool.visible=false});
 }
 const step=(now,by,n,none)=>{const from=now==null?-1:now,low=none?-1:0,span=n-low;let v=((from-low+by)%span+span)%span+low;return v===-1?null:v};
 function press(e){
  const t=e.target.closest('button');if(!t||!root)return;const s=t.dataset;
  SOUND.start();SOUND.play('pickup');problem='';
  if(s.face){draft.owner={...draft.owner,person:s.face,skin:null,hair:null}}
  else if(s.page){page=(page+ +s.page+FACES.length/4)%(FACES.length/4);return render()}
  else if(s.set){draft.owner[s.set]=s.to===''?null:+s.to}
  else if(s.step){
   const by=+s.by,d=draft.owner,b=draft.brand;
   if(s.step==='build')d.build=Math.max(-1,Math.min(1,d.build+by));
   else if(s.step==='shirt')d.shirt=step(d.shirt,by,8,true);else if(s.step==='apron')d.apron=step(d.apron,by,8,true);
   else if(s.step==='menu')b.menu=step(b.menu,by,3);
   else if(s.step.startsWith('look.')){const k=s.step.slice(5);draft.look={...draft.look,[k]:step((draft.look||{})[k]||0,by,LOOKS[k][1].length)}}
   else{const [w,k]=s.step.split('.');b[w][k]=k==='cut'?['bib','waist','none'][step(['bib','waist','none'].indexOf(b[w].cut),by,3)]:step(b[w].color,by,3)}
  }
  else if(s.tab){tab=s.tab;root.querySelector('.scroll').scrollTop=0}
  else if(s.mark)draft.brand.mark=s.mark;
  else if(s.slot){pick=+s.slot;return render()}
  else if(s.color)draft.brand.colors[pick]=s.color;
  else if(s.preset)draft.brand=clone(PRESETS[s.preset]);
  else if(s.act==='shuffle'){const any=n=>Math.floor(Math.random()*n);const f=any(FACES.length);page=Math.floor(f/4);draft.owner={person:FACES[f][0],skin:any(3)?null:any(8),hair:any(3)?null:any(5),shirt:any(8),apron:any(8),build:any(3)-1}}
  else if(s.act==='upload')return upload();
  else if(s.act==='turn'){spin+=Math.PI/4;return}
  else if(s.act==='use')return use();
  else if(s.act==='back')return close(o.back);
  else return;
  changed();
 }
 /* A picture is made small enough to live in a save: 256 points at most, smaller if it has to be. */
 function upload(){
  const input=document.createElement('input');input.type='file';input.accept='image/png,image/jpeg';
  input.onchange=()=>{const f=input.files[0];if(f)readLogo(f)};input.click();
 }
 function readLogo(file){
  const fail=why=>{if(root){problem=why;render()}};
  if(!/^image\/(png|jpeg)$/.test(file.type))return fail('Use a PNG or JPEG picture.');
  if(file.size>12e6)return fail('That picture is over 12 MB. Use a smaller one.');
  const url=URL.createObjectURL(file),i=new Image();
  i.onerror=()=>{URL.revokeObjectURL(url);fail('That picture could not be read.')};
  i.onload=()=>{
   URL.revokeObjectURL(url);let out='';
   for(const most of [256,192,128,96]){
    const k=Math.min(1,most/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(i.width*k));c.height=Math.max(1,Math.round(i.height*k));
    c.getContext('2d').drawImage(i,0,0,c.width,c.height);out=c.toDataURL('image/png');if(out.length>60000)out=file.type==='image/jpeg'?c.toDataURL('image/jpeg',.85):out;if(out.length<=60000)break;
   }
   if(out.length>60000)return fail('That picture has too much in it to keep with a save. Try a simpler one.');
   if(!root)return;draft.logo=out;draft.brand.mark='own';SIGN.read(out,()=>{if(root)changed()});
  };i.src=url;
 }
 function use(){
  const out=clone(draft);if(kind==='owner')out.player=(out.player||'').replace(/[<>]/g,'').trim();else out.name=nameNow();
  close(()=>o.done(out));
 }
 function close(then){
  if(!root)return;
  clearTimeout(faces.next);clearTimeout(render.late);root.remove();root=null;document.body.classList.remove('creating');document.removeEventListener('keydown',keys,true);
  for(const f of figures)f.removeFromParent(),f.dispatchEvent({type:'removed'});figures=[];
  FRONT.show(false);eye.clearViewOffset();[finishId,wallId,fabric,faceId,trimId,lampId]=was.look;styleRoom();drawRoom();
  if(!was.titled){clearStandIns();sceneAlive=false;setInside(was.inside)}else TITLE.scene();
  if(typeof resize==='function')resize();SIGN.read(engine.logo(),()=>{redress();then?.()});
 }
 function keys(e){if(!root)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close(o.back)}}
 function open(what,options){
  if(!real||root||sim&&!sim.done)return false;
  kind=what;o=options||{};draft=clone(o.draft)||{};page=0;tab='brand';pick=0;spin=0;problem='';
  if(what==='owner'){draft.owner=draft.owner&&bodyFits(draft.owner)?draft.owner:first();page=Math.max(0,Math.floor(FACES.findIndex(f=>f[0]===draft.owner.person)/4))}
  else{draft.brand=draft.brand||clone(PRESETS["Sunday's"]);draft.look=draft.look||clone(plan.look)||{}}
  was={titled:titleUp,inside,look:[finishId,wallId,fabric,faceId,trimId,lampId]};
  CAMERA.stop();crowd=null;company3();
  if(!inside)setInside(true);
  root=el('div','',null);root.id='creator';root.setAttribute('role','dialog');root.setAttribute('aria-label',what==='owner'?'Create your owner':'Create your restaurant');
  root.innerHTML='<section class="panel3"><div class="maker">'+CLOCHE+'<span>THE PASS</span><i></i></div><h2>Create Your '+(what==='owner'?'Owner':'Restaurant')+'</h2><div class="scroll"></div><div class="foot"><button class="use" data-act="use">Use this '+(what==='owner'?'owner':'design')+'</button><button class="link" data-act="back">Cancel</button></div></section>'+
   (what==='owner'?'<button class="turn" data-act="turn" aria-label="Turn around"><svg viewBox="0 0 40 32" aria-hidden="true"><path d="M5 13a15 9 0 0 1 28-2 M35 19a15 9 0 0 1-28 2 M33 3v8h-8 M7 29v-8h8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>':'')+
   '<div class="insets" hidden><img alt="Apron"><img alt="Menu cover"></div>'+(drawn?'':'<p class="plainroom">People and signs are drawn in full on a computer with 3D graphics.</p>');
  document.body.append(root);document.body.classList.add('creating');root.addEventListener('click',press);document.addEventListener('keydown',keys,true);
  SIGN.read(draft.logo||null,()=>{if(root)changed()});render();root.querySelector('.use').focus?.({preventScroll:true});return true;
 }
 /* ---- the game that is going, or the next one ---- */
 const kept=()=>{try{return JSON.parse(localStorage.getItem(KEEP))||{}}catch{return {}}};
 const keep=d=>{try{localStorage.setItem(KEEP,JSON.stringify(d))}catch{}};
 const act=(name,args)=>engine.do(name,args,'look-'+Date.now()+'-'+(++requestSeq));
 function wear(d,names=true){
  if(d.owner||d.player)act('setOwner',{look:d.owner||null,name:names?d.player:''});
  if(d.brand){if(d.logo)act('setLogo',{picture:d.logo});act('setBrand',{brand:d.brand,name:names?d.name:''})}
  if(d.look){const p=cloneLayout(plan);p.look={...p.look,...d.look};commitLayout(p);undoList.pop?.()}
 }
 function redress(){const c=engine.company(),r=c&&engine.restaurant();if(r&&!titleUp)FRONT.dress(r.brand,r.name);else FRONT.dress(null)}
 return Object.freeze({
  open,frame,opened:()=>!!root,kept,keep,redress,readLogo,
  /* A new game begins: what was made on the title goes with it. */
  begin(d,names){if(d&&(d.owner||d.brand||d.player)){SIGN.read(d.logo||null,()=>{wear(d,names);redress();keepLinked()})}else SIGN.read(engine.logo(),redress)},
  resume(){SIGN.read(engine.logo(),redress)},
  edit(what){
   const c=engine.company(),r=engine.restaurant();
   return open(what,{name:r.name,draft:{owner:c.owner,player:c.player||'',brand:r.brand,logo:engine.logo(),name:r.name,look:clone(plan.look)||{}},back:()=>showDesk(),
    done(d){if(what==='owner')wear({owner:d.owner,player:d.player});else wear({brand:d.brand,logo:d.logo,name:d.name,look:d.look});SIGN.read(engine.logo(),()=>{redress();keepLinked();showDesk()})}});
  }
 });
})();
