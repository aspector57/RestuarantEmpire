/* What only the screen knows: which page of the office is open, what somebody looked at, where a thing is on the glass.
   It tells the rules, which decide whether a tutorial step or an aim has been done. It draws one thing, and only when
   it must: that the game could not be saved. GAME.tutorial (door.js) is how a tutorial screen uses it. */
const NOTICE=(()=>{
 let tab=null,alarm=null;
 const tell=args=>{if(engine.tutorial())engine.do('tutorialNotice',args)};
 function look(){
  if(titleUp||!engine.back.entered())return;
  const now=engine.back.tab();
  if(now&&now!==tab&&engine.story())engine.do('storySaw',{tab:now});        // also when they change page inside the office
  tab=now;tell({tab});
 }
 /* Said once for as long as it goes on, and where it can be seen whatever is open. */
 function saved(fine){
  if(fine){alarm?.remove();alarm=null;return}
  if(alarm||typeof document.body?.append!=='function')return;
  alarm=document.createElement('div');alarm.id='unsaved';alarm.setAttribute('role','alert');
  alarm.innerHTML='<b>Your restaurant is not being saved.</b> '+(GAME.isApp()?'Check that there is room on this computer.':'This browser has no room left. Delete a restaurant you no longer play, or save a copy of this one from Load game.')+' <button type="button">Hide</button>';
  alarm.querySelector('button').onclick=()=>{alarm.hidden=true};
  document.body.append(alarm);
 }
 const box=r=>r&&r.width&&r.height?{x:r.left,y:r.top,width:r.width,height:r.height}:null;
 /* Where a place is on the page now: a selector ('#start', or '#cash' in the office) or anything the camera knows. Null if it cannot be seen. */
 function spot(p){
  if(!p)return null;
  if(typeof p==='string'&&/^[#.[]/.test(p)){
   const at=engine.back.shown()?engine.back.find(p):document.querySelector(p);
   return at?box(at.getBoundingClientRect()):null;
  }
  if(engine.back.shown()||titleUp)return null;
  const at=CAMERA.place(p);if(!at)return null;
  const eyes=inside?eye:cam;eyes.updateMatrixWorld();
  const v=new T.Vector3(...at).project(eyes),r=canvas.getBoundingClientRect();
  if(Math.abs(v.x)>1||Math.abs(v.y)>1||Math.abs(v.z)>1)return null;
  return {x:r.left+(v.x+1)/2*r.width-32,y:r.top+(1-v.y)/2*r.height-32,width:64,height:64};
 }
 /* Bring what the step is about onto the screen. */
 function show(){
  const s=engine.tutorial();if(!s)return;
  if(s.where&&engine.back.tab()!==s.where)toOffice(s.where);
  const at=typeof s.point==='string'&&/^[#.[]/.test(s.point)&&(engine.back.shown()?engine.back.find(s.point):document.querySelector(s.point));
  if(at&&at.scrollIntoView){const tall=at.getBoundingClientRect().height>innerHeight*.5;at.style.scrollMarginTop='84px';at.scrollIntoView({block:tall?'start':'center'})}
  look();
 }
 if(typeof setInterval==='function')setInterval(look,300)?.unref?.();
 return Object.freeze({look,saved,spot,show,what:w=>tell({what:w})});
})();
