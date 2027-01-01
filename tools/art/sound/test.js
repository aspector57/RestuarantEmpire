// Web Audio test double: independent active-source accounting, PCM checks and real-time clock.
const soundCheck=(condition,message)=>{if(!condition)throw new Error(message)};
const fakeStorage=new Map(),docListeners={},browserListeners={};
Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>fakeStorage.get(k)||null,setItem:(k,v)=>fakeStorage.set(k,v)},configurable:true});
Object.defineProperty(globalThis,'navigator',{value:{userActivation:{isActive:false}},configurable:true});
Object.defineProperty(globalThis,'document',{value:{hidden:false,addEventListener:(k,f)=>docListeners[k]=f},configurable:true});
globalThis.addEventListener=(k,f)=>browserListeners[k]=f;
const param=(value=0)=>({value,cancelScheduledValues(){},setTargetAtTime(v){this.value=v},setValueAtTime(v){this.value=v}});
const audioNode=()=>({connect(){},disconnect(){},gain:param(),pan:param(),threshold:param(),knee:param(),ratio:param()});
let fakeAudio=null,actualPeak=0,bufferCount=0,pcmPeak=0;
class FakeAudio {
  constructor(){fakeAudio=this;this.currentTime=0;this.destination={};this.sources=new Set();this.state='suspended';}
  resume(){this.state='running';return Promise.resolve()}
  suspend(){this.state='suspended';return Promise.resolve()}
  createGain(){return audioNode()}
  createDynamicsCompressor(){return audioNode()}
  createStereoPanner(){return audioNode()}
  createBuffer(ch,len,sr){
    soundCheck(ch===1&&len>0&&sr===16000,'invalid buffer dimensions');
    const data=new Float32Array(len);return {duration:len/sr,getChannelData:()=>data,data};
  }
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
// TESTS BELOW
soundCheck(!SOUND.start()&&!fakeAudio,'audio before user activation');
navigator.userActivation.isActive=true;
soundCheck(SOUND.start()&&fakeAudio.state==='running','audio unlock');
navigator.userActivation.isActive=false;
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
for(const name of SOUND.names){fakeAudio.advance(2);audioOnly(()=>soundCheck(SOUND.play(name),'missing cue '+name));}
soundCheck(SOUND.stats().played>=before+SOUND.names.length,'every cue played');
for(const style of SOUND.styles){fakeAudio.advance(3);audioOnly(()=>SOUND.update({seated:48,cooking:9,speed:1,inside:true,style}));soundCheck(SOUND.stats().style===style,'music style '+style);}
soundCheck(bufferCount>=SOUND.names.length+SOUND.styles.length+2,'not all synthesized buffers exercised');
print('PASS: all '+SOUND.names.length+' cues, five music styles and two ambience buffers; finite PCM, peak '+pcmPeak.toFixed(3));
audioOnly(()=>{
  for(let j=0;j<1500;j++){
    fakeAudio.advance(.025);
    SOUND.update({seated:136,cooking:24,speed:12,inside:j%2===0,style:SOUND.styles[j%5]});
    for(let k=0;k<10;k++){SOUND.event({key:'flood-'+j+'-'+k,type:'plate_served'});SOUND.play(SOUND.names[(j+k)%SOUND.names.length]);}
  }
});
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
