// Offline, presentation-only sound. No SIM reference or shared random number generator.
// Recording-only mixer. Missing assets remain silent, never substitute synthesized audio.
const SOUND = (() => {
  'use strict';
  const SR = 48000, LIMIT = 24, KEY = 'restaurant-3d:audio:v1';
  const defaults = { music: .4, room: .65, effects: .42, mute: false };
  const prefs = {...defaults};
  const clamp = (n, lo=0, hi=1) => Math.max(lo, Math.min(hi, Number.isFinite(+n) ? +n : lo));
  try {
    const old = JSON.parse(globalThis.localStorage?.getItem(KEY) || '{}');
    for (const k of ['music','room','effects']) if (typeof old[k] === 'number') prefs[k] = clamp(old[k]);
    if (typeof old.mute === 'boolean') prefs.mute = old.mute;
  } catch (_) {}
  let rng = 0x5f32ab19;
  const random = () => { rng ^= rng << 13; rng ^= rng >>> 17; rng ^= rng << 5; return (rng >>> 0) / 4294967296; };
  
  let ctx, master, buses, unlocked = false, hidden = !!globalThis.document?.hidden;
  let roomState = {seated:0,cooking:0,speed:1,paused:false,inside:true,style:'bistro',solo:false};
  const voices = new Set(), cooled = new Map(), keys = new Set(), situations = new Set();
  let peak = 0, played = 0, dropped = 0, nextTable = 0, nextKitchen = 0, routineAt=-Infinity;
  let song, songStyle, lastStyleSwitch=-Infinity;
  const beds=new Map(), previous=new Map(), bags=new Map(), recordings=new Map(), musicBytes=new Map(), available=new Map();
  let pendingMusic=null;
  let loading=false, generation=0, packError='', reverb, attempts=[], missing=[];
  const cueNames=['door','chair','cutlery','chop','oven','pass','ticket','order','food','paid','walkout','pickup','putdown','wall_build','wall_remove','alert','opening','closing','good_night','bad_night','purchase','refused','glass','plate'];
  const styles=['trattoria','bistro','diner','fine-dining','coffee'];
  const bedNames=['crowd_quiet','crowd_medium','crowd_full','sizzle','roomtone'];
  const groups=[...cueNames,...bedNames,...styles.map(s=>'music_'+s)];
  const minCount=k=>cueNames.includes(k)?4:k.startsWith('music_')?3:1;
  const maxCount=k=>cueNames.includes(k)?6:k.startsWith('music_')?8:2;
  const filesFor=k=>available.get(k)||[];
  const lookup=k=>recordings.get(k);
  function chooseFile(key,requested){
    const list=filesFor(key);
    if(!list.length)return null;
    if(requested){if(!list.includes(requested))return null;previous.set(key,requested);bags.delete(key);return requested;}
    let bag=bags.get(key);
    if(!bag?.length){
      bag=list.slice();
      for(let i=bag.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}
      if(bag.length>1&&bag[bag.length-1]===previous.get(key))[bag[0],bag[bag.length-1]]=[bag[bag.length-1],bag[0]];
      bags.set(key,bag);
    }
    const file=bag.pop();previous.set(key,file);return file;
  }
  function choose(key,requested){
    const file=chooseFile(key,requested);
    return file&&lookup(file)?{file,buffer:lookup(file)}:null;
  }
  // A short, low-level early reflection network; no generated audible source.
  function createRoomReverb(){
    if(!ctx.createDelay)return;
    const wet=ctx.createGain();wet.gain.value=.13;wet.connect(master);
    for(const [time,amount] of [[.023,.40],[.047,.29],[.081,.16],[.117,.08]]){
      const d=ctx.createDelay(.2),g=ctx.createGain();d.delayTime.value=time;g.gain.value=amount;
      d.connect(g);g.connect(wet);buses.room.connect(d);buses.effects.connect(d);
    }
    return wet;
  }
  // The finished game carries its recordings inside itself (tools/build-linked.py), so it plays from a plain file.
  // Without them: relative, bundled files only; local directory import also supports file://.
  // The manifest maps sound names to distinct recorded filenames. No external URLs.
  async function loadPack(files){
    const token=++generation;loading=true;packError='';attempts=[];missing=[];
    const local=new Map(Array.from(files||[],f=>[f.name,f]));
    try{
      const inside=!local.size&&globalThis.document?.getElementById?.('sound-pack')?.textContent;
      if(inside)for(const [name,text] of Object.entries(JSON.parse(inside)))
        local.set(name,{arrayBuffer:async()=>{
          const raw=atob(text),out=new Uint8Array(raw.length);
          for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
          return out.buffer;
        }});
      const base=local.size?null:new URL('room/sound/',globalThis.document.baseURI);
      const read=async name=>{
        if(local.size){const f=local.get(name);if(!f)throw Error('File missing: '+name);return f.arrayBuffer();}
        const r=await fetch(new URL(name,base));if(!r.ok)throw Error('HTTP '+r.status);return r.arrayBuffer();
      };
      const manifest=JSON.parse(new TextDecoder().decode(await read('manifest.json')));
      if(manifest.version!==1||!manifest.groups)throw Error('Unsupported sound manifest');
      const next=new Map(), decoded=new Map(), compressed=new Map(), packAttempts=[], packMissing=[];let totalBytes=0;
      // Short sounds and crowds open side by side. Songs inside the game were checked when it was built and are opened when
      // their turn comes: fifteen of them at once would keep the room silent for seconds.
      const open=new Map();
      for(const key of groups)for(const file of Array.isArray(manifest.groups[key])?manifest.groups[key]:[]){
        const job=(async()=>{
          const bytes=await read(file),size=bytes.byteLength,isMusic=key.startsWith('music_');
          return {bytes,size,b:isMusic&&inside?null:await ctx.decodeAudioData(isMusic?bytes.slice(0):bytes)};
        })();
        job.catch(()=>{});open.set(file,job);
      }
      for(const key of groups){
        const names=manifest.groups[key]||[];
        if(!Array.isArray(names)||names.length>maxCount(key)||new Set(names).size!==names.length)throw Error('Invalid variations for '+key);
        const valid=[];
        for(const file of names){
          if(typeof file!=='string'||!/^[-a-zA-Z0-9_]+\.(ogg|mp3|wav|m4a)$/i.test(file))throw Error('Unsafe filename: '+file);
          try{
            const isMusic=key.startsWith('music_');
            if(decoded.has(file)||compressed.has(file))throw Error('File already assigned to another group');
            const {bytes,size,b}=await open.get(file);
            totalBytes+=size;
            if(totalBytes>40_000_000)throw Error('Pack exceeds 40 MB');
            if(isMusic&&inside){compressed.set(file,bytes);valid.push(file);continue;}
            if(!b||!b.duration||b.sampleRate<44100)throw Error('Invalid decoded audio');
            if(key.startsWith('crowd_')&&b.duration<60)throw Error('Crowd recording shorter than 60 seconds');
            if(isMusic&&b.duration<30)throw Error('Music shorter than 30 seconds');
            if(isMusic)compressed.set(file,bytes);else decoded.set(file,b);
            valid.push(file);
          }catch(e){packAttempts.push(file+': '+e.message);}
        }
        next.set(key,valid);
        if(valid.length<minCount(key))packMissing.push(key+' ('+valid.length+'/'+minCount(key)+')');
      }
      if(token!==generation)return;
      const oldVoices=[...voices];beds.clear();song=null;songStyle=null;pendingMusic=null;lastStyleSwitch=-Infinity;
      for(const v of oldVoices)stop(v);previous.clear();bags.clear();recordings.clear();musicBytes.clear();available.clear();attempts=packAttempts;missing=packMissing;
      for(const [k,v] of decoded)recordings.set(k,v);
      for(const [k,v] of compressed)musicBytes.set(k,v);
      for(const [k,v] of next)available.set(k,v);
    }catch(e){if(token===generation)packError=e.message;}
    finally{if(token===generation){loading=false;update(roomState);}}
  }
  const now = () => ctx?.currentTime || 0;
  const savePrefs = () => { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(prefs)); } catch (_) {} };
  const fade = (param, value, seconds=.25) => {
    const t = now(); param.cancelScheduledValues(t);
    param.setTargetAtTime(value,t,Math.max(.015,seconds/3));
  };
  const syncMix = () => {
    if (!ctx) return;
    for (const k of ['music','room','effects']) fade(buses[k].gain,roomState.solo&&k!=='room'?0:prefs[k],.15);
    fade(master.gain,hidden || prefs.mute ? 0 : 1.5,.15);
  };
  function stop(v, delay=0) {
    if (!v || v.stopping) return;
    v.stopping = true;
    if(delay) fade(v.gain.gain,0,delay*.65);
    try { v.source.stop(now()+delay); } catch (_) {}
  }
  function clearVoice(v) {
    voices.delete(v);
    try { v.source.disconnect(); v.gain.disconnect(); v.pan?.disconnect(); v.air?.disconnect(); } catch (_) {}
  }
  function start(options={}) {
    if (unlocked) {if(options.files)loadPack(options.files);return true;}
    // In browsers, only a real user activation can unlock audio.
    if (globalThis.navigator?.userActivation && !globalThis.navigator.userActivation.isActive) return false;
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return false;
    try {
      ctx = new Audio({sampleRate:SR});
      master = ctx.createGain(); master.gain.value = 0;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value=-12; compressor.knee.value=12; compressor.ratio.value=3;
      master.connect(compressor); compressor.connect(ctx.destination);
      buses = {};
      for (const k of ['music','room','effects']) { buses[k]=ctx.createGain(); buses[k].gain.value=prefs[k]; buses[k].connect(master); }
      reverb=createRoomReverb();
      unlocked = true;
      syncMix();
      if (!hidden) Promise.resolve(ctx.resume()).catch(()=>{});
      update(roomState);
      loadPack(options.files);
      return true;
    } catch (_) { unlocked=false; try { ctx?.close(); } catch (_) {} ctx=null; return false; }
  }
  function visibility() {
    hidden = !!globalThis.document?.hidden;
    if (!ctx) return;
    if (hidden) {
      master.gain.cancelScheduledValues(now()); master.gain.setValueAtTime(0,now());
      for(const v of voices) if(!v.loop&&v.bus!=='music') stop(v);
      Promise.resolve(ctx.suspend()).catch(()=>{});
    } else {
      // No backlog or accelerated playback after returning.
      Promise.resolve(ctx.resume()).then(()=>{ if(!hidden) {syncMix();update(roomState);} else {master.gain.setValueAtTime(0,now());ctx.suspend();} }).catch(()=>{});
    }
  }
  globalThis.document?.addEventListener?.('visibilitychange',visibility);
  globalThis.addEventListener?.('pagehide',()=>{ if(ctx){master.gain.setValueAtTime(0,now());Promise.resolve(ctx.suspend()).catch(()=>{});} });
  globalThis.addEventListener?.('pageshow',visibility);

  function styleOf(s){
    s=String(s||'').toLowerCase();
    if(styles.includes(s))return s;
    if(/pizza|italian|trattoria/.test(s))return 'trattoria';
    if(/fine|salon|luxury/.test(s))return 'fine-dining';
    if(/coffee|cafe|counter/.test(s))return 'coffee';
    if(/cheap|diner/.test(s))return 'diner';
    return 'bistro';
  }
  function voice(b,bus,gain,loop=false,pan=0,rate=1,filename=null,delay=0,far=0) {
    if(!ctx||hidden||!unlocked||!b||voices.size>=LIMIT){dropped++;return null;}
    const source=ctx.createBufferSource(), g=ctx.createGain();
    source.buffer=b;source.loop=loop;
    // A loop file repeats its own first .4 s at the end: turning inside that hides the silence an MP3 adds.
    if(loop&&b.duration>2){source.loopStart=.2;source.loopEnd=.2+Math.floor(b.duration);}
   source.playbackRate.value=rate;g.gain.value=loop||bus==='music'?0:gain;
    // Across the room a fork has lost its edge.
    const air=far&&ctx.createBiquadFilter?ctx.createBiquadFilter():null;
    if(air){air.type='lowpass';air.frequency.value=7000-4800*far;source.connect(air);air.connect(g);}else source.connect(g);
    let p=null;
    if(ctx.createStereoPanner){p=ctx.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(buses[bus]);}else g.connect(buses[bus]);
    const v={source,gain:g,pan:p,air,loop,bus,filename,stopping:false};
    voices.add(v);peak=Math.max(peak,voices.size);source.onended=()=>{clearVoice(v);if(song===v){song=null;if(!hidden)update(roomState);}};
    try{if(delay)source.start(now()+delay);else source.start();if(loop||bus==='music')fade(g.gain,gain,1);played++;return v;}
    catch(_){clearVoice(v);return null;}
  }
  async function requestMusic(style,requested=null){
    if(pendingMusic||hidden||loading||voices.size>=LIMIT)return false;
    const key='music_'+style,file=chooseFile(key,requested);
    if(!file){if(song&&songStyle!==style){const old=song;song=null;songStyle=null;stop(old,1.2);}return false;}
    const data=musicBytes.get(file);if(!data)return false;
    const token={generation,style};pendingMusic=token;
    try {
      const b=await ctx.decodeAudioData(data.slice(0));
      if(pendingMusic!==token||generation!==token.generation||hidden||roomState.style!==style||voices.size>=LIMIT)return false;
      const outgoing=song;song=null;if(outgoing)stop(outgoing,1.2);
      song=voice(b,'music',.6,false,0,1,file);songStyle=song?style:null;lastStyleSwitch=now();
      if(song){song.endAt=now()+b.duration;return true;}
      return false;
    } catch(e){attempts.push(file+': '+e.message);return false;}
    finally{if(pendingMusic===token)pendingMusic=null;}
  }
  // One small sound from some table. Many together are a room eating, so these skip the
  // one-at-a-time rule for events, but never fill the budget the events need.
  function clink(name,delay=0){
    if(!unlocked||hidden||loading||prefs.mute||roomState.solo||prefs.room===0)return false;
    if([...voices].filter(v=>!v.loop).length>=7){dropped++;return false;}
    const selected=choose(name);if(!selected)return false;
    const far=roomState.inside?random():.4+.6*random();
    return !!voice(selected.buffer,'room',.19*10**(-.4*far)*(.85+.3*random()),false,(random()-.5)*1.6,.94+.12*random(),selected.file,delay,far);
  }
  function play(name, scale=1, take=null) {
    if(typeof name==='string'&&name.startsWith('music_')&&unlocked&&!hidden&&!loading&&!prefs.mute){
      const style=name.slice(6);if(!styles.includes(style))return false;
      roomState.style=style;return requestMusic(style,take);
    }
    if(!unlocked||hidden||loading||prefs.mute||roomState.solo)return false;
    if(!cueNames.includes(name))return false;
    const t=now(),speed=Math.max(1,roomState.speed),ambient=['chair','cutlery','chop','glass','plate'].includes(name);
    if(prefs[ambient?'room':'effects']===0)return false;
    const gap=(ambient?.8:name==='alert'?.7:name==='pass'||name==='paid'?8:.55)*Math.min(3,Math.sqrt(speed));
    if(t-(cooled.get(name)??-Infinity)<gap){dropped++;return false;}
    // Shared transient budget and per-cue debounce, even during event floods.
    const transient=[...voices].filter(v=>!v.loop).length;
    if(transient>=Math.min(18,speed>=3?9:15)){dropped++;return false;}
    cooled.set(name,t);
    const priority=['alert','opening','closing','good_night','bad_night','purchase','refused','walkout'].includes(name);
    const selected=choose(name,take);if(!selected)return false;
    const gain=(name==='alert'?.55:ambient?.13:priority?.32:.22)*clamp(scale)*(.89+.22*random());
    return !!voice(selected.buffer,ambient?'room':'effects',gain,false,ambient?(random()-.5)*.65:0,.975+.05*random(),selected.file);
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
    // A single foreground detail at a time. Plate/cook events can arrive in batches;
    // keep the room bed continuous instead of replaying every impact at high speed.
    if(e.type==='guest_walked_out'){play('walkout');return;}
    const map={arrived:'door',seated:'chair',ordered:'order',plate_ready:'pass',plate_served:'food',drink_served:'cutlery',paid:'paid',party_left:'chair',table_free:'cutlery'};
    const name=e.type==='cook_started'?(e.station==='oven'?'oven':e.station==='garde-manger'?'chop':'ticket'):map[e.type];
    if(!name||roomState.solo||!unlocked||hidden||prefs.mute)return;
    const t=now(),gap=1.45*Math.min(2.5,Math.sqrt(Math.max(1,roomState.speed)));
    if(t-routineAt<gap){dropped++;return;}
    if(play(name,.72))routineAt=t;
  }
  function update(state={}) {
    const oldSolo=roomState.solo;
    roomState={seated:clamp(state.seated,0,500),cooking:clamp(state.cooking,0,100),speed:clamp(state.speed,0,48),paused:!!state.paused,inside:state.inside!==false,style:styleOf(state.style),solo:!!state.solo};
    if(!unlocked||hidden)return;
    if(oldSolo!==roomState.solo)syncMix();
    if(loading)return;
    const {seated,cooking,speed,paused,inside,style,solo}=roomState,quiet=paused?.46:1,perspective=inside?1:.62;
    // Crossfade independently recorded quiet, medium and full rooms. Never fake
    // a crowd with filtered noise or by multiplying a single recording.
    const occupancy=Math.min(1,seated/48),mix=quiet*perspective;
    const targets={
      crowd_quiet:seated?(.53*Math.min(1,seated/6)*Math.max(0,1-occupancy*2))*mix:0,
      crowd_medium:.60*Math.max(0,1-Math.abs(occupancy-.5)*2)*mix,
      crowd_full:.68*Math.max(0,occupancy*2-1)*mix,
      sizzle:cooking?Math.min(.18,.04*Math.sqrt(cooking))*mix:0,
      roomtone:(seated||cooking?.09:.035)*mix
    };
    // A partial audition still stays audible at high occupancy, using the nearest
    // available recording at its own level. Missing density remains visible in stats.
    for(const [key,fallbacks] of [['crowd_full',['crowd_medium','crowd_quiet']],['crowd_medium',['crowd_quiet','crowd_full']],['crowd_quiet',['crowd_medium','crowd_full']]]){
      if(!filesFor(key).length&&targets[key]>0){
        const fallback=fallbacks.find(k=>filesFor(k).length);
        if(fallback)targets[fallback]=Math.min(.68*mix,targets[fallback]+targets[key]);
        targets[key]=0;
      }
    }
    for(const [key,value] of Object.entries(targets)){
      let v=beds.get(key);
      if(!v&&value>.001){
        const selected=choose(key);
        if(selected){v=voice(selected.buffer,'room',value,true,key==='sizzle'?.25:0,1,selected.file);if(v)beds.set(key,v);}
      }
      if(v)fade(v.gain.gain,value,1.2);
    }
    if(!pendingMusic&&(!song||songStyle!==style||song.endAt-now()<=1.5)&&now()-lastStyleSwitch>=1.4)requestMusic(style);
    const t=now();
    if(!paused&&speed>0&&!prefs.mute&&!solo){
      // Forks and plates: one every seven seconds from a single table, nearly two a second from a full room.
      // Set a little ahead and never on the beat of this update, which comes twice a second.
      if(nextTable<t)nextTable=t;
      for(let i=0;seated&&i<4&&nextTable<t+.6;i++){
        const roll=random();clink(roll<.52?'cutlery':roll<.76?'plate':roll<.95?'glass':'chair',nextTable-t);
        nextTable+=.12-Math.log(1-random()*.98)*Math.max(.5,14/(1+seated));
      }
      if(cooking&&t>=nextKitchen){if(t-routineAt>2&&play('chop',.48))routineAt=t;nextKitchen=t+7+random()*10;}
    }
  }
  function settings(changes) {
    if(changes && typeof changes==='object'){
      for(const k of ['music','room','effects'])if(typeof changes[k]==='number')prefs[k]=clamp(changes[k]);
      if(typeof changes.mute==='boolean')prefs.mute=changes.mute;
      if(prefs.mute)for(const v of voices)if(!v.loop&&v.bus!=='music')stop(v);
      syncMix();savePrefs();return {...prefs};
    }
    // Native accessible controls that can be mounted from a menu; no dependency on game DOM.
    const doc=globalThis.document;
    if(!doc?.createElement)return {...prefs};
    const existing=doc.getElementById('restaurant-sound-settings');if(existing){existing.focus();return existing;}
    const node=doc.createElement('dialog');node.id='restaurant-sound-settings';
    node.style.cssText='max-width:320px;width:85%;padding:22px;border:1px solid #ba9359;border-radius:14px;background:#fff9ec;color:#193e36;accent-color:#1c5246;font:16px system-ui';
    const h=doc.createElement('h2');h.textContent='Sound';node.append(h);
    for(const k of ['music','room','effects']){
      const row=doc.createElement('label');row.style.cssText='display:flex;align-items:center;gap:12px;margin:14px 0';
      const title=doc.createElement('span');title.textContent=k[0].toUpperCase()+k.slice(1);title.style.width='70px';
      const input=doc.createElement('input');input.type='range';input.min='0';input.max='100';input.value=Math.round(prefs[k]*100);input.setAttribute('aria-label',title.textContent);
      const value=doc.createElement('output');value.textContent=input.value+'%';
      input.addEventListener('input',()=>{settings({[k]:+input.value/100});value.textContent=input.value+'%';});row.append(title,input,value);node.append(row);
    }
    const label=doc.createElement('label'),mute=doc.createElement('input');mute.type='checkbox';mute.checked=prefs.mute;mute.addEventListener('change',()=>settings({mute:mute.checked}));label.append(mute,' Mute all');node.append(label);
    const thanks=doc.createElement('p');thanks.style.cssText='font-size:12px;line-height:1.4;opacity:.7;margin:18px 0 0';thanks.textContent='Piano: Salamander Grand by Alexander Holm. Guitar: tonejs-instruments by N. P. Brosowsky. Both CC BY 3.0.';node.append(thanks);
    const done=doc.createElement('button');done.textContent='Done';done.style.cssText='display:block;margin:18px 0 0 auto;padding:10px 22px;background:#1c5246;color:#fff9ec;border:0;border-radius:8px;font-weight:600';done.onclick=()=>node.close();node.append(done);
    node.addEventListener('close',()=>node.remove());doc.body.append(node);
    if(node.showModal)node.showModal();else{node.open=true;done.onclick=()=>node.remove();}
    return node;
  }
  // Extra read-only telemetry for the demo/tests. Reset event history on a new or restored night.
  function reset() {keys.clear();situations.clear();cooled.clear();routineAt=-Infinity;for(const v of voices)if(!v.loop&&v.bus!=='music')stop(v);nextTable=nextKitchen=now()+1;}
  function stats(){return {active:voices.size,peak,played,dropped,unlocked,hidden,style:songStyle,settings:{...prefs},seated:roomState.seated,cooking:roomState.cooking,loading,packError,missing:[...missing],errors:[...attempts],files:recordings.size+musicBytes.size,tracks:Object.fromEntries(groups.map(k=>[k,filesFor(k).slice()])),groups:Object.fromEntries(groups.map(k=>[k,filesFor(k).length])),track:song?.filename||null,activeFiles:[...voices].map(v=>v.filename)};}
  return Object.freeze({start,event,update,play,settings,reset,stats,names:Object.freeze(cueNames),styles:Object.freeze(styles)});
})();
