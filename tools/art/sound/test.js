// Recording-loader contract test: independent source accounting and controlled clock.
// The fixture buffers are test doubles only, never game audio or proof of real recordings.
const soundCheck=(condition,message)=>{if(!condition)throw new Error(message)};
const fakeStorage=new Map(),docListeners={},browserListeners={};
Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>fakeStorage.get(k)||null,setItem:(k,v)=>fakeStorage.set(k,v)},configurable:true});
Object.defineProperty(globalThis,'navigator',{value:{userActivation:{isActive:false}},configurable:true});
Object.defineProperty(globalThis,'document',{value:{hidden:false,addEventListener:(k,f)=>docListeners[k]=f},configurable:true});
globalThis.addEventListener=(k,f)=>browserListeners[k]=f;
const param=(value=0)=>({value,cancelScheduledValues(){},setTargetAtTime(v){this.value=v},setValueAtTime(v){this.value=v}});
const audioNode=()=>({connect(){},disconnect(){},gain:param(),pan:param(),threshold:param(),knee:param(),ratio:param(),playbackRate:param(1),delayTime:param()});
let fakeAudio=null,actualPeak=0,bufferCount=0,pcmPeak=0;
class FakeAudio {
  constructor(config){soundCheck(config.sampleRate===48000,'not requesting 48kHz audio');fakeAudio=this;this.currentTime=0;this.destination={};this.sources=new Set();this.state='suspended';}
  resume(){this.state='running';return Promise.resolve()}
  suspend(){this.state='suspended';return Promise.resolve()}
  createGain(){return audioNode()}
  createDynamicsCompressor(){return audioNode()}
  createStereoPanner(){return audioNode()}
  createDelay(){return audioNode()}
  decodeAudioData(f){return Promise.resolve({duration:f.duration,sampleRate:48000,data:new Float32Array([.01,.05,-.02,.01])})}
  createBufferSource(){
    const ctx=this,n=audioNode();
    n.start=()=>{
      soundCheck(n.buffer&&n.buffer.data.length,'missing PCM');
      if(!n.buffer.checked){
        let max=0,energy=0;
        for(const x of n.buffer.data){soundCheck(Number.isFinite(x),'non-finite PCM');max=Math.max(max,Math.abs(x));energy+=x*x}
        soundCheck(max>0.001&&max<=1&&energy>0,'empty or clipped PCM');
        n.buffer.checked=true;bufferCount++;pcmPeak=Math.max(pcmPeak,max);
      }
      ctx.sources.add(n);actualPeak=Math.max(actualPeak,ctx.sources.size);
      soundCheck(ctx.sources.size<=24,'more than 24 audio sources running');
      n.end=n.loop?Infinity:ctx.currentTime+n.buffer.duration;
    };
    n.stop=(t=ctx.currentTime)=>{n.end=Math.min(n.end??Infinity,t);if(n.end<=ctx.currentTime)ctx.end(n);};
    return n;
  }
  end(n){if(this.sources.delete(n))n.onended?.()}
  advance(dt){if(this.state==='running')this.currentTime+=dt;for(const n of [...this.sources])if(n.end<=this.currentTime)this.end(n);}
}
globalThis.AudioContext=FakeAudio;
globalThis.TextDecoder=class {decode(x){return x}};
const fixtureGroups={};
const fixtureFiles=[];
const fixtureKeys=['door','chair','cutlery','chop','oven','pass','ticket','order','food','paid','walkout','pickup','putdown','wall_build','wall_remove','alert','opening','closing','good_night','bad_night','purchase','refused','glass','plate','crowd_quiet','crowd_medium','crowd_full','sizzle','roomtone','music_trattoria','music_bistro','music_diner','music_fine-dining','music_coffee'];
for(const key of fixtureKeys){
  const long=key.startsWith('crowd_')||key.startsWith('music_'),n=key.startsWith('music_')?3:long||['roomtone','sizzle'].includes(key)?1:4;
  fixtureGroups[key]=Array.from({length:n},(_,i)=>key+'_'+i+'.ogg');
  for(const name of fixtureGroups[key])fixtureFiles.push({name,arrayBuffer:async()=>({byteLength:100,duration:long?90:['roomtone','sizzle'].includes(key)?10:.5,slice(){return this}})});
}
fixtureFiles.push({name:'manifest.json',arrayBuffer:async()=>JSON.stringify({version:1,groups:fixtureGroups})});
// TESTS BELOW
(async()=>{
soundCheck(!SOUND.start()&&!fakeAudio,'audio before user activation');
navigator.userActivation.isActive=true;
soundCheck(SOUND.start({files:fixtureFiles})&&fakeAudio.state==='running','audio unlock');
navigator.userActivation.isActive=false;
for(let i=0;i<10000&&SOUND.stats().loading;i++)await Promise.resolve();
soundCheck(SOUND.stats().files===fixtureFiles.length-1&&!SOUND.stats().missing.length,'fixture loading, coverage');
for(let k=0;k<5;k++)await Promise.resolve();
const initialSettings=SOUND.stats().settings;
const oldRandom=Math.random;
function audioOnly(fn){
  Math.random=()=>{throw Error('audio touched shared Math.random')};
  try{return fn()}finally{Math.random=oldRandom}
}
const seedStart=SIM.start({seed:57,street:'suburban-high-street',concept:'neighborhood-standard',difficulty:'standard'});
const initial=SIM.save();
function dinner(on){
  soundCheck(SIM.load(initial).ok,'initial restore');
  audioOnly(()=>SOUND.reset());
  const room=SIM.open();soundCheck(room,'open');
  const events=[], decisions=[];
  if(on)audioOnly(()=>SOUND.play('opening'));
  let step, guard=0;
  do {
    soundCheck(++guard<3000,'night did not finish');
    step=SIM.step(SIM.room().minute+6);
    const snapshot=SIM.room();
    events.push(...step.events);
    if(on){
      const oldJSON=JSON.stringify(step.events);
      fakeAudio.advance(.5);
      audioOnly(()=>{
        for(const e of step.events){SOUND.event(e);SOUND.event(e);}
        const parties=snapshot.parties||[];
        SOUND.update({seated:parties.filter(p=>p.stage!=='arriving').reduce((n,p)=>n+p.size,0),cooking:parties.flatMap(p=>p.plates).filter(p=>p.state==='cooking').length,speed:guard%2?3:12,paused:!!step.stopped,inside:true,style:'trattoria'});
      });
      soundCheck(JSON.stringify(step.events)===oldJSON,'audio mutated event data');
    }
    if(step.stopped){decisions.push(step.stopped.uid);const r=SIM.answer(step.stopped.uid,step.stopped.safe??0);soundCheck(r.ok,'answer failed');}
  }while(!step.done);
  const end=SIM.close();soundCheck(end.day.covers>0,'test dinner had no guests');
  if(on)audioOnly(()=>{end.events.forEach(SOUND.event);SOUND.play('closing');SOUND.update({seated:0,cooking:0,speed:0,paused:true,style:'trattoria'})});
  return JSON.stringify({events,decisions,end,save:SIM.save()});
}
const off=dinner(false),on=dinner(true);
if(off!==on){
  const a=JSON.parse(off),b=JSON.parse(on);
  print('Differing keys:',Object.keys(a).filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k])).join(', '));
  throw Error('SIM night diverged with sound enabled');
}
print('PASS: identical complete events, decisions, end report and save (same real SIM seed)');
const before=SOUND.stats().played;
let prev=null; for(let i=0;i<12;i++){fakeAudio.advance(3);SOUND.play('cutlery');const current=SOUND.stats().activeFiles.find(f=>f?.startsWith('cutlery_'));soundCheck(current&&current!==prev,'repeat cutlery variation');prev=current;}
print('PASS: 12 consecutive clinks use different takes');
for(const name of SOUND.names){fakeAudio.advance(2);audioOnly(()=>soundCheck(SOUND.play(name),'missing cue '+name));}
soundCheck(SOUND.stats().played>=before+SOUND.names.length,'every cue played');
for(const style of SOUND.styles){fakeAudio.advance(3);audioOnly(()=>SOUND.update({seated:48,cooking:9,speed:1,inside:true,style}));for(let k=0;k<5;k++)await Promise.resolve();soundCheck(SOUND.stats().style===style,'music style '+style);}
// Coffee was the last style above, so its first song is already playing: that one and the next two are the whole list.
const musicSet=new Set([SOUND.stats().track]);
for(let k=0;k<2;k++){fakeAudio.advance(3);await SOUND.play('music_coffee');musicSet.add(SOUND.stats().track);}
soundCheck(musicSet.size===3,'music playlist repeated before cycling all tracks');
print('PASS: three-track music playlist cycles without repeats');
// A room eating: a fork now and then from one table, many from a full room, none while it is paused.
const clinksIn=(seated,paused)=>{fakeAudio.advance(5);audioOnly(()=>SOUND.update({seated,cooking:0,speed:paused?0:1,paused,inside:true,style:'coffee'}));const from=SOUND.stats().played;
  for(let k=0;k<240;k++){fakeAudio.advance(.5);audioOnly(()=>SOUND.update({seated,cooking:0,speed:paused?0:1,paused,inside:true,style:'coffee'}));}return SOUND.stats().played-from;};
const few=clinksIn(2,false),many=clinksIn(48,false),none=clinksIn(48,true);
soundCheck(few>=5&&few<=60&&many>100&&many<300&&none<=3,'table sounds do not follow the room: '+[few,many,none]);
print('PASS: table sounds in two minutes: '+few+' from two guests, '+many+' from forty-eight, '+none+' while paused');
soundCheck(bufferCount>=SOUND.names.length+SOUND.styles.length+2,'not all fixture buffers exercised');
print('PASS: all '+SOUND.names.length+' cues, five music styles and ambience fixture buffers; finite test PCM, peak '+pcmPeak.toFixed(3));
for(let j=0;j<1500;j++){
  audioOnly(()=>{
    fakeAudio.advance(.025);
    SOUND.update({seated:136,cooking:24,speed:12,inside:j%2===0,style:SOUND.styles[j%5]});
    for(let k=0;k<10;k++){SOUND.event({key:'flood-'+j+'-'+k,type:'plate_served'});SOUND.play(SOUND.names[(j+k)%SOUND.names.length]);}
  });
  await Promise.resolve();
}
soundCheck(actualPeak<=24&&SOUND.stats().peak<=24&&SOUND.stats().dropped>0,'polyphony or rate limiting');
soundCheck(actualPeak===SOUND.stats().peak,'voice accounting differs');
print('PASS: 15,000 rapid sim events + 15,000 UI cues, peak '+actualPeak+' / 24, '+SOUND.stats().dropped+' rate limited');
fakeAudio.advance(3);SOUND.settings({music:.11,room:0,effects:.3,mute:false});soundCheck(!SOUND.play('cutlery'),'room slider independent of effects');
soundCheck(SOUND.play('purchase'),'effects slider independent of room');
SOUND.settings({room:.65,effects:0});fakeAudio.advance(2);soundCheck(!SOUND.play('purchase'),'effects zero');soundCheck(SOUND.play('cutlery'),'room audible with effects zero');
SOUND.settings({mute:true});soundCheck(!SOUND.play('door'),'mute');
const saved=JSON.parse(fakeStorage.get('restaurant-3d:audio:v1'));soundCheck(saved.mute&&saved.music===.11,'localStorage persistence');
SOUND.settings(initialSettings);document.hidden=true;docListeners.visibilitychange();
soundCheck(fakeAudio.state==='suspended'&&!SOUND.play('door'),'hidden silence');
document.hidden=false;docListeners.visibilitychange();soundCheck(fakeAudio.state==='running','return from hidden tab');
print('PASS: gesture gate, independent sliders, mute, localStorage, hidden-tab suspension and resume');
print('ALL SOUND CONTRACT CHECKS PASS');
})().catch(e=>{print('FAIL: '+e.stack);if(typeof quit==='function')quit(1);else if(typeof process!=='undefined')process.exitCode=1;});
