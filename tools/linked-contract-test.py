"""Run the actual offline linked edition in JavaScriptCore (macOS) or Node.
The scene uses the real software renderer, with a minimal browser DOM stub.
Optional --previews writes raw RGBA frames, not fabricated screenshots.
"""
from pathlib import Path
import argparse, re, shutil, subprocess, tempfile
ROOT=Path(__file__).resolve().parents[1]
args=argparse.ArgumentParser()
args.add_argument('--previews', action='store_true')
opts=args.parse_args()
subprocess.run(['python3',str(ROOT/'tools/build-room.py')],check=True)
subprocess.run(['python3',str(ROOT/'tools/build-linked.py')],check=True)
html=(ROOT/'web/DinnerLinked.html').read_text()
assert 'script src=' not in html
stub="""
const elements={},ctx={createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),putImageData(img){this.image=img}};
const testCanvas={clientWidth:690,clientHeight:520,getContext:t=>t==='2d'?ctx:null};
const document={getElementById:id=>elements[id]??={children:[]},querySelector:()=>testCanvas};
const window={addEventListener(){}},ResizeObserver=class{observe(){}},requestAnimationFrame=()=>{},devicePixelRatio=1,location={hash:'#software'};
const storage=new Map(),localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
"""
test="""
function check(x,m){if(!x)throw Error(m)}
function capture(tag){
 renderWorld(1000);check(ctx.image.data.some((v,i)=>i%4===3&&v),'render is blank');
 if(PREVIEWS) print('FRAME',tag,ctx.image.width,ctx.image.height,Uint8Array.from(ctx.image.data).toBase64())
}
check(engine.version==='1.0.0','public engine version');
check(plan.tables.reduce((n,t)=>n+t.seats,0)===restaurant.seats,'owned seats');
check(plan.stations.length===restaurant.machines.length,'owned machines');
check(!restaurant.floorProblems.length,'floor validation');
capture('before');
const startingFunds=engineCash();
for(const t of restaurant.small){
 buyLinked(t.id);
 check(engine.restaurant().small.find(x=>x.id===t.id).have,'ownership '+t.id);
 check(touchGroup.children.some(g=>g.name===t.id&&g.children.length), 'physical prop '+t.id);
}
check(engineCash()===startingFunds-1410,'actual $1,410 purchase total');
buyLinked('board');check(engineCash()===startingFunds-1410,'duplicate purchase blocked');
capture('after');print('Six improvements, costs, duplicate refusal and actual rendered scene PASS');
let dishes=0,decisions=0,restored=false;
for(let d=1;d<=7;d++){
 linkedOpen();let n=0;
 while(!sim.done&&n++<10000){
  linkedTick();
  if(pending){decisions++;chooseLinked(pending.safe??pending.choices[0].index,pending.uid)}
  if(!sim.done&&n%20===0){
   paint(true);
   const party=sim.parties.find(p=>p.state==='eat'&&p.food);
   if(party){
    dishes++;
    if(dishes===1)capture('service');
    if(!restored){
     const snapshot=engine.room(), save=engine.save(), before=engineCash();
     const result=engine.load(save);check(result.ok,'save load');
     restoreLinked(result.room);check(engineCash()===before,'cash on reload');
     check(engine.room().minute===snapshot.minute,'minute on reload');
     check(engine.room().parties.length===snapshot.parties.length,'parties on reload');
     restored=true;
    }
   }
  }
 }
 check(sim.done,'dinner finish '+d);
 check(engineDay()===d+1,'day advances exactly once');
 check(sim.served>0,'covers '+d);
 check($('panel').innerHTML.includes(cash(engineCash())),'authoritative cash display');
 print('Dinner',d,'PASS: covers',sim.served,'cash',engineCash());
}
check(restored&&decisions&&dishes,'recovery, questions, food all exercised');
print('PASS: seven dinners, critical choices, meals, save restoration, six purchases and software rendering');
"""
jsc=Path('/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc')
node=shutil.which('node')
if not jsc.exists() and not node: raise SystemExit('Install Node or run on macOS with JavaScriptCore.')
prefix='const PREVIEWS='+str(opts.previews).lower()+';\n'
if node and not jsc.exists():
    prefix+='const print=(...args)=>console.log(...args);\n'
else:
    prefix+='const console={warn(){},log(){},error(){}};\n'
with tempfile.TemporaryDirectory() as tmp:
    script=Path(tmp)/'test.js'
    script.write_text(prefix+stub+'\n'+'\n'.join(re.findall(r'<script>(.*?)</script>',html,re.S))+'\n'+test)
    subprocess.run([str(jsc) if jsc.exists() else node,str(script)],check=True)
