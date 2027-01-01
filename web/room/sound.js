// Offline, presentation-only sound. No SIM reference or shared random number generator.
// All audio, including original instrumental loops, is synthesized locally.
const SOUND = (() => {
  'use strict';
  const SR = 16000, LIMIT = 24, KEY = 'restaurant-3d:audio:v1';
  const defaults = { music: .22, room: .65, effects: .7, mute: false };
  const prefs = {...defaults};
  const clamp = (n, lo=0, hi=1) => Math.max(lo, Math.min(hi, Number.isFinite(+n) ? +n : lo));
  try {
    const old = JSON.parse(globalThis.localStorage?.getItem(KEY) || '{}');
    for (const k of ['music','room','effects']) if (typeof old[k] === 'number') prefs[k] = clamp(old[k]);
    if (typeof old.mute === 'boolean') prefs.mute = old.mute;
  } catch (_) {}
  let rng = 0x5f32ab19;
  const random = () => { rng ^= rng << 13; rng ^= rng >>> 17; rng ^= rng << 5; return (rng >>> 0) / 4294967296; };
  const noise = () => random()*2-1;
  const tau = Math.PI*2, sin = Math.sin;
  let ctx, master, buses, unlocked = false, hidden = !!globalThis.document?.hidden;
  let roomState = {seated:0,cooking:0,speed:1,paused:false,inside:true,style:'bistro'};
  const voices = new Set(), cache = new Map(), cooled = new Map(), keys = new Set(), situations = new Set();
  let peak = 0, played = 0, dropped = 0, nextTable = 0, nextKitchen = 0;
  let crowd, stove, song, songStyle, lastStyleSwitch=-Infinity;
  const musicCache = new Map();
  const now = () => ctx?.currentTime || 0;
  const savePrefs = () => { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(prefs)); } catch (_) {} };
  const fade = (param, value, seconds=.25) => {
    const t = now(); param.cancelScheduledValues(t);
    param.setTargetAtTime(value,t,Math.max(.015,seconds/3));
  };
  const syncMix = () => {
    if (!ctx) return;
    for (const k of ['music','room','effects']) fade(buses[k].gain,prefs[k],.15);
    fade(master.gain,hidden || prefs.mute ? 0 : .78,.15);
  };
  function stop(v, delay=0) {
    if (!v || v.stopping) return;
    v.stopping = true;
    if(delay) fade(v.gain.gain,0,delay*.65);
    try { v.source.stop(now()+delay); } catch (_) {}
  }
  function clearVoice(v) {
    voices.delete(v);
    try { v.source.disconnect(); v.gain.disconnect(); v.pan?.disconnect(); } catch (_) {}
  }
  function start() {
    if (unlocked) return true;
    // In browsers, only a real user activation can unlock audio.
    if (globalThis.navigator?.userActivation && !globalThis.navigator.userActivation.isActive) return false;
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return false;
    try {
      ctx = new Audio();
      master = ctx.createGain(); master.gain.value = 0;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value=-12; compressor.knee.value=12; compressor.ratio.value=3;
      master.connect(compressor); compressor.connect(ctx.destination);
      buses = {};
      for (const k of ['music','room','effects']) { buses[k]=ctx.createGain(); buses[k].gain.value=prefs[k]; buses[k].connect(master); }
      unlocked = true;
      syncMix();
      if (!hidden) Promise.resolve(ctx.resume()).catch(()=>{});
      update(roomState);
      return true;
    } catch (_) { unlocked=false; try { ctx?.close(); } catch (_) {} ctx=null; return false; }
  }
  function visibility() {
    hidden = !!globalThis.document?.hidden;
    if (!ctx) return;
    if (hidden) {
      master.gain.cancelScheduledValues(now()); master.gain.setValueAtTime(0,now());
      for(const v of voices) if(!v.loop) stop(v);
      Promise.resolve(ctx.suspend()).catch(()=>{});
    } else {
      // No backlog or accelerated playback after returning.
      Promise.resolve(ctx.resume()).then(()=>{ if(!hidden) {syncMix();update(roomState);} else {master.gain.setValueAtTime(0,now());ctx.suspend();} }).catch(()=>{});
    }
  }
  globalThis.document?.addEventListener?.('visibilitychange',visibility);
  globalThis.addEventListener?.('pagehide',()=>{ if(ctx){master.gain.setValueAtTime(0,now());Promise.resolve(ctx.suspend()).catch(()=>{});} });
  globalThis.addEventListener?.('pageshow',visibility);

  // Short original physical-sound patches. Decaying inharmonic modes imitate ceramic,
  // glass, wood and metal; colored noise adds impacts, friction and steam.
  const specs = {
    door:[.65,[[95,.22,.15],[190,.14,.1],[540,.12,.07]],.33,240,.19],
    chair:[.52,[[105,.1,.15],[220,.08,.09]],.42,650,.24],
    cutlery:[.32,[[1450,.29,.11],[2350,.17,.08],[3610,.13,.06]],.19,3500,.035],
    chop:[.22,[[140,.28,.04],[350,.2,.035]],.46,1350,.045],
    oven:[.57,[[78,.33,.16],[156,.14,.12],[490,.12,.09]],.30,850,.13],
    pass:[.48,[[710,.29,.13],[1260,.23,.15],[2360,.17,.1]],.16,2700,.045],
    ticket:[.42,[[1100,.3,.17],[1660,.16,.11],[2300,.09,.08]],.08,3500,.025],
    order:[.32,[[260,.12,.07],[490,.1,.05]],.25,1900,.11],
    food:[.49,[[420,.21,.10],[820,.16,.12],[1370,.15,.09]],.20,1800,.055],
    paid:[.55,[[740,.17,.13],[990,.16,.17],[1480,.13,.18]],.08,4500,.05],
    walkout:[.65,[[100,.28,.18],[180,.12,.16],[72,.15,.27]],.26,520,.17],
    pickup:[.24,[[240,.18,.06],[520,.14,.06]],.23,900,.06],
    putdown:[.30,[[108,.37,.09],[280,.2,.08]],.32,720,.06],
    wall_build:[.43,[[85,.32,.12],[170,.15,.09],[320,.12,.07]],.45,1100,.10],
    wall_remove:[.58,[[61,.28,.18],[122,.20,.14],[210,.12,.1]],.50,1800,.18]
  };
  const motifs = {
    alert:[[62,0,.22],[69,.18,.30]],
    opening:[[60,0,.32],[67,.17,.40],[72,.36,.64]],
    closing:[[72,0,.3],[67,.18,.35],[60,.40,.65]],
    good_night:[[60,0,.3],[64,.14,.35],[67,.28,.4],[74,.49,.65]],
    bad_night:[[65,0,.4],[61,.25,.5],[57,.50,.65]],
    purchase:[[64,0,.16],[71,.12,.25],[76,.24,.42]],
    refused:[[48,0,.21],[46,.11,.35]]
  };
  function buffer(samples) { const b=ctx.createBuffer(1,samples.length,SR);b.getChannelData(0).set(samples);return b; }
  function patch(name) {
    if(cache.has(name)) return cache.get(name);
    let a;
    if (specs[name]) {
      const [len,modes,rough,cut,decay]=specs[name];a=new Float32Array(Math.ceil(SR*len));
      let lp=0;
      for(let i=0;i<a.length;i++){
        const t=i/SR;lp+=(noise()-lp)*(1-Math.exp(-tau*cut/SR));
        let v=rough*lp*Math.exp(-t/decay);
        for(const [f,g,d] of modes)v+=g*sin(tau*f*t)*Math.exp(-t/d);
        if(name==='chop'||name==='wall_build'||name==='wall_remove'){const u=t-.085; if(u>0)v+=rough*.4*lp*Math.exp(-u/.045);}
        a[i]=v*Math.min(1,t/.004,(len-t)/.025);
      }
    } else if(motifs[name]) {
      a=new Float32Array(Math.ceil(SR*1.25));
      for(const [m,t,d] of motifs[name]) note(a,m,t,d,.27,'keys');
    } else return null;
    const b=buffer(a);cache.set(name,b);return b;
  }
  function note(a,midi,start,dur,gain,kind) {
    const f=440*Math.pow(2,(midi-69)/12),s=Math.round(start*SR),n=Math.ceil(dur*SR);
    for(let i=0;i<n;i++){
      const t=i/SR, p=tau*f*t, left=(n-i)/SR;
      const env=Math.min(1,t/(kind==='pad'?.09:.009),left/.045)*Math.exp(-t/(kind==='bass'?.25:kind==='pluck'?.19:kind==='pad'?1.1:.65));
      let v;
      if(kind==='pluck')v=sin(p)+.40*sin(2*p)*Math.exp(-t/.13)+.19*sin(3*p)*Math.exp(-t/.08)+.11*sin(4*p)*Math.exp(-t/.045);
      else if(kind==='bass')v=sin(p)+.20*sin(p*2);
      else if(kind==='pad')v=.67*sin(p)+.16*sin(p*1.003)+.10*sin(p*2);
      else v=sin(p)+.20*sin(p*2.004)*Math.exp(-t/.18)+.09*sin(p*3.01)*Math.exp(-t/.08);
      a[(s+i)%a.length]+=v*env*gain;
    }
  }
  function ambience(name) {
    if(cache.has(name))return cache.get(name);
    const len=name==='crowd'?7:4,a=new Float32Array(len*SR);
    if(name==='crowd'){
      // Layered unintelligible, softly voiced formant-like syllables; no speech recordings.
      for(let v=0;v<11;v++){
        let t=random()*.5;
        while(t<len){
          const d=.12+random()*.38,f=100+random()*125, vowel=350+random()*720,phase=random()*tau;
          const n=Math.ceil(d*SR),s=Math.floor(t*SR);
          let lp=0;
          for(let i=0;i<n;i++){
            const u=i/SR, e=Math.pow(Math.max(0,sin(Math.PI*u/d)),1.4),p=tau*f*u+.7*sin(u*7+phase),q=tau*vowel*u;
            lp+=(noise()-lp)*.11;
            a[(s+i)%a.length]+=.034*e*(.48*sin(p)+.22*sin(2*p)+.11*sin(3*p)+.09*sin(q)*sin(p)+.27*lp);
          }
          t+=d+.04+random()*.43;
        }
      }
    }else{
      let lo=0,hi=0;
      for(let i=0;i<a.length;i++){
        const n=noise();lo+=(n-lo)*.04;hi+=(n-hi)*.36;
        a[i]=(.23*(hi-lo)+.075*lo)*(0.85+.15*sin(tau*i/a.length*3));
        if(random()<.002)a[i]+=.21*noise();
      }
    }
    // Crossfade endpoints rather than leave a loop-boundary click.
    const n=Math.floor(.07*SR);for(let i=0;i<n;i++){const w=i/n;const x=a[i],y=a[a.length-n+i];a[i]=x*w+y*(1-w);a[a.length-n+i]=y;}
    const b=buffer(a);cache.set(name,b);return b;
  }
  const arrangements = {
    trattoria:{bpm:96,kind:'pluck',chords:[[55,59,62,67],[53,57,60,65],[52,55,60,64],[50,57,60,65],[55,59,62,67],[48,55,59,64],[53,57,62,65],[50,57,60,66]],pattern:[0,.75,1.5,2.25,3,3.5]},
    bistro:{bpm:84,kind:'keys',chords:[[53,57,60,64],[50,53,57,60],[55,59,62,65],[48,52,55,59],[53,57,60,67],[54,57,60,64],[55,58,62,65],[48,52,55,62]],pattern:[0,1.5,2.5,3.5]},
    diner:{bpm:110,kind:'pluck',chords:[[48,52,55,57],[48,52,55,60],[53,57,60,62],[53,57,60,64],[48,52,55,57],[45,52,55,60],[50,53,57,60],[55,59,62,65]],pattern:[0,.5,1,2,2.5,3]},
    'fine-dining':{bpm:72,kind:'keys',chords:[[50,57,60,64],[55,59,62,66],[48,55,59,62],[45,52,55,59],[50,53,57,64],[53,57,60,64],[55,59,62,65],[48,52,55,59]],pattern:[0,1,2.5,3.25]},
    coffee:{bpm:82,kind:'keys',chords:[[52,55,59,62],[48,52,55,57],[50,53,57,60],[55,58,62,65],[52,55,59,67],[48,52,55,62],[45,52,55,59],[50,57,60,65]],pattern:[0,.75,2,3.25]}
  };
  const styleOf = s => {
    s=String(s||'').toLowerCase();
    if(arrangements[s])return s;
    if(/pizza|italian|trattoria/.test(s))return 'trattoria';
    if(/fine|salon|luxury/.test(s))return 'fine-dining';
    if(/coffee|cafe|counter/.test(s))return 'coffee';
    if(/cheap|diner/.test(s))return 'diner';
    return 'bistro';
  };
  function musicBuffer(style) {
    if(musicCache.has(style)){const found=musicCache.get(style);musicCache.delete(style);musicCache.set(style,found);return found;}
    const r=arrangements[style],beat=60/r.bpm,a=new Float32Array(Math.round(32*beat*SR));
    r.chords.forEach((ch,bar)=>{
      const t=bar*4*beat;
      note(a,ch[0]-12,t,beat*1.8,.11,'bass');
      note(a,ch[1]-12,t+2*beat,beat*1.8,.07,'bass');
      if(style==='fine-dining')for(const m of ch.slice(1))note(a,m,t,beat*3.9,.025,'pad');
      r.pattern.forEach((b,j)=>{
        const m=ch[(j+bar)%ch.length]+(j%3===2?12:0);
        note(a,m,t+b*beat,beat*(r.kind==='pluck'?.85:1.36),.063,r.kind);
        if(j===0||j===3)note(a,ch[2],t+b*beat+.027,beat*1.42,.034,r.kind);
      });
      if(style!=='fine-dining')for(const b of [1,3]){
        const start=Math.floor((t+b*beat)*SR);
        let lp=0;for(let i=0;i<SR*.12;i++){lp+=(noise()-lp)*.38;a[(start+i)%a.length]+=.035*lp*Math.exp(-i/(SR*.025))*Math.min(1,i/60);}
      }
    });
    const b=buffer(a);musicCache.set(style,b);if(musicCache.size>2)musicCache.delete(musicCache.keys().next().value);return b;
  }
  function voice(b,bus,gain,loop=false,pan=0) {
    if(!ctx||hidden||!unlocked||!b||voices.size>=LIMIT){dropped++;return null;}
    const source=ctx.createBufferSource(), g=ctx.createGain();
    source.buffer=b;source.loop=loop;g.gain.value=loop?0:gain;source.connect(g);
    let p=null;
    if(ctx.createStereoPanner){p=ctx.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(buses[bus]);}else g.connect(buses[bus]);
    const v={source,gain:g,pan:p,loop,bus,stopping:false};
    voices.add(v);peak=Math.max(peak,voices.size);source.onended=()=>clearVoice(v);
    try{source.start();if(loop)fade(g.gain,gain,1);played++;return v;}
    catch(_){clearVoice(v);return null;}
  }
  function play(name) {
    if(!unlocked||hidden||prefs.mute)return false;
    if(!specs[name]&&!motifs[name])return false;
    const t=now(),speed=Math.max(1,roomState.speed),ambient=['chair','cutlery','chop'].includes(name);
    if(prefs[ambient?'room':'effects']===0)return false;
    const gap=(ambient?.18:name==='alert'?.7:.27)*Math.min(3,Math.sqrt(speed));
    if(t-(cooled.get(name)??-Infinity)<gap){dropped++;return false;}
    // Shared transient budget and per-cue debounce, even during event floods.
    const transient=[...voices].filter(v=>!v.loop).length;
    if(transient>=Math.min(18,speed>=3?9:15)){dropped++;return false;}
    cooled.set(name,t);
    return !!voice(patch(name),ambient?'room':'effects',ambient?.30:.48,false,ambient?(random()-.5)*.65:0);
  }
  function event(e) {
    if(!e||typeof e.type!=='string')return;
    if(e.key!=null){if(keys.has(e.key))return;keys.add(e.key);if(keys.size>4096)keys.delete(keys.values().next().value);}
    if(e.type==='house_event'){
      if(e.asked!==false && e.choices?.length && ['interactive','critical'].includes(e.category)){
        const uid=e.uid;if(uid!=null){if(situations.has(uid))return;situations.add(uid);if(situations.size>512)situations.delete(situations.values().next().value);}
        play('alert');
      }
      return;
    }
    const map={arrived:'door',seated:'chair',ordered:'order',plate_ready:'pass',plate_served:'food',drink_served:'cutlery',paid:'paid',guest_walked_out:'walkout',party_left:'chair',table_free:'cutlery'};
    if(e.type==='cook_started'){
      play('ticket');
      if(e.station==='oven')play('oven');else if(e.station==='garde-manger')play('chop');return;
    }
    if(map[e.type])play(map[e.type]);
  }
  function update(state={}) {
    roomState={seated:clamp(state.seated,0,500),cooking:clamp(state.cooking,0,100),speed:clamp(state.speed,0,48),paused:!!state.paused,inside:state.inside!==false,style:styleOf(state.style)};
    if(!unlocked||hidden)return;
    const {seated,cooking,speed,paused,inside,style}=roomState,quiet=paused?.28:1, perspective=inside?1:.48;
    const crowdLevel=seated?Math.min(.65,.12*Math.sqrt(seated))*quiet*perspective:0;
    const stoveLevel=cooking?Math.min(.45,.12*Math.sqrt(cooking))*quiet*perspective:0;
    if(!crowd&&crowdLevel)crowd=voice(ambience('crowd'),'room',crowdLevel,true,-.12);
    if(!stove&&stoveLevel)stove=voice(ambience('sizzle'),'room',stoveLevel,true,.25);
    if(crowd)fade(crowd.gain.gain,crowdLevel,.65);
    if(stove)fade(stove.gain.gain,stoveLevel,.65);
    if(!song || (songStyle!==style && now()-lastStyleSwitch>=1.4)){
      // Only one incoming and one outgoing music source. Rapid style changes cannot pile up.
      for(const v of voices)if(v.loop&&v.bus==='music'&&v!==song)stop(v);
      if(voices.size<LIMIT){if(song)stop(song,1.15);song=voice(musicBuffer(style),'music',.36,true);songStyle=song?style:null;lastStyleSwitch=now();}
    }
    const t=now();
    if(!paused&&speed>0&&!prefs.mute){
      if(seated&&t>=nextTable){play(random()<.77?'cutlery':'chair');nextTable=t+Math.max(1.1,7/Math.sqrt(seated))*(.8+random()*.6);}
      if(cooking&&t>=nextKitchen){play('chop');nextKitchen=t+Math.max(1.1,4/Math.sqrt(cooking))*(.8+random()*.5);}
    }
  }
  function settings(changes) {
    if(changes && typeof changes==='object'){
      for(const k of ['music','room','effects'])if(typeof changes[k]==='number')prefs[k]=clamp(changes[k]);
      if(typeof changes.mute==='boolean')prefs.mute=changes.mute;
      if(prefs.mute)for(const v of voices)if(!v.loop)stop(v);
      syncMix();savePrefs();return {...prefs};
    }
    // Native accessible controls that can be mounted from a menu; no dependency on game DOM.
    const doc=globalThis.document;
    if(!doc?.createElement)return {...prefs};
    const existing=doc.getElementById('restaurant-sound-settings');if(existing){existing.focus();return existing;}
    const node=doc.createElement('dialog');node.id='restaurant-sound-settings';
    node.style.cssText='max-width:320px;width:85%;padding:22px;border:1px solid #b8996c;border-radius:14px;background:#201e1b;color:#fff;font:16px system-ui';
    const h=doc.createElement('h2');h.textContent='Sound';node.append(h);
    for(const k of ['music','room','effects']){
      const row=doc.createElement('label');row.style.cssText='display:flex;align-items:center;gap:12px;margin:14px 0';
      const title=doc.createElement('span');title.textContent=k[0].toUpperCase()+k.slice(1);title.style.width='70px';
      const input=doc.createElement('input');input.type='range';input.min='0';input.max='100';input.value=Math.round(prefs[k]*100);input.setAttribute('aria-label',title.textContent);
      const value=doc.createElement('output');value.textContent=input.value+'%';
      input.addEventListener('input',()=>{settings({[k]:+input.value/100});value.textContent=input.value+'%';});row.append(title,input,value);node.append(row);
    }
    const label=doc.createElement('label'),mute=doc.createElement('input');mute.type='checkbox';mute.checked=prefs.mute;mute.addEventListener('change',()=>settings({mute:mute.checked}));label.append(mute,' Mute all');node.append(label);
    const done=doc.createElement('button');done.textContent='Done';done.style.cssText='display:block;margin:20px 0 0 auto;padding:8px 18px';done.onclick=()=>node.close();node.append(done);
    node.addEventListener('close',()=>node.remove());doc.body.append(node);
    if(node.showModal)node.showModal();else{node.open=true;done.onclick=()=>node.remove();}
    return node;
  }
  // Extra read-only telemetry for the demo/tests. Reset event history on a new or restored night.
  function reset() {keys.clear();situations.clear();cooled.clear();for(const v of voices)if(!v.loop)stop(v);nextTable=nextKitchen=now()+1;}
  function stats(){return {active:voices.size,peak,played,dropped,unlocked,hidden,style:songStyle,settings:{...prefs},seated:roomState.seated,cooking:roomState.cooking};}
  return Object.freeze({start,event,update,play,settings,reset,stats,names:Object.freeze([...Object.keys(specs),...Object.keys(motifs)]),styles:Object.freeze(Object.keys(arrangements))});
})();
