// Run with tools/headless.py. Isolate these checks from existing player saves.
{
 let checks=0;
 function check(b,why){if(!b)throw Error(why);checks++;}
 function fund(){
   SIM.start({seed:43});G.cash+=500000;G.books.opened+=500000;G.rep.floor=1;
 }
 const q=(code,offer="ask",concept="coffee-counter")=>SIM.marketQuote({code,offer,concept});
 fund();
 const before=JSON.stringify(SIM.save());
 for(let city=0;city<4;city++)for(let street=0;street<4;street++)for(let type=0;type<4;type++){
   const code=[city,street,type].join("-");
   for(const c of CONCEPTS){
     const plan=q(code,"ask",c.id),e=plan.estimate;
     check(e.cost>0 && Number.isFinite(e.gross) && e.low<=e.gross && e.gross<=e.high,"estimate "+code+c.id);
   }
 }
 check(JSON.stringify(SIM.save())===before,"research changed a save or random stream");
 check(q("0-2-0","ask","fine-dining").why,"oversized concept");
 check(q("1-1-1").estimate.covers!==q("1-1-0").estimate.covers,"different premises");
 check(q("2-1-1","defer").price<q("2-1-1").price && q("2-1-1","defer").property.extra>0,"deferral");
 check(q("2-1-1","advance").price>q("2-1-1").price && q("2-1-1","advance").property.extra<0,"prepayment");
 check(q("2-1-1","defer").estimate.gross<q("2-1-1").estimate.gross && q("2-1-1","advance").estimate.gross>q("2-1-1").estimate.gross,"what was traded reaches the rent, whichever way it is worked out");
 check(!SIM.do("signProperty",q("1-2-0","low")).ok,"unaccepted offer");
 const stale=q("0-2-1");G.cash--;
 check(!SIM.do("signProperty",stale).ok,"expired quote");G.cash++;
 check(!SIM.do("signProperty",{code:"8-0-1"}).ok,"bad address");
 for(const code of ["0-2-0","1-2-1","2-2-2","3-2-3"]){
   const buy=code.endsWith("3");
   if(buy){
     check(q(code,"credit").why,"undocumented credit");
     const receipt=SIM.do("inspectProperty",{code});
     check(receipt.ok&&receipt.cash===-300,"inspection");
     check(!SIM.do("inspectProperty",{code}).ok,"duplicate inspection");
     check(SIM.load(SIM.save()).ok&&q(code).inspected,"inspection persistence");
   }
   const plan=q(code,buy?"credit":code==="0-2-0"?"advance":"defer"),n=G.sites.length;
   const result=SIM.do("signProperty",plan);
   check(result.ok && G.sites.length===n+1 && G.site.address===plan.property.address,"sign "+code+" "+result.why);
   check(Math.abs(result.cash+plan.estimate.cost)<.01,"quote differed "+code);
   check(Math.abs(reconcile().off)<.01,"books");
   check(!SIM.do("signProperty",plan).ok,"duplicate signature");
   check(restaurantValue(G.sites.length-1).total<=plan.estimate.cost,"signing and selling the same day makes money "+code);
   check(SIM.load(SIM.save()).ok && G.site.rent===plan.property.rent && G.site.extra===plan.property.extra && q(code).sold,"rent and inventory reload");
   check(G.floorArea===plan.property.maxArea,"space");
   if(buy)check(G.sites[G.active].takenOver.flaw && plan.price<plan.asking,"takeover defect");
   if(code==="1-2-1")check(shareOfTheStreet()===1,"different cities");
 }
 SIM.skip(1);check(G.sites.every(s=>s.metrics.length>0),"multi-site service");
 fund();let cheap=q("0-2-0");G.cash=1;check(!SIM.do("signProperty",q("0-2-0")).ok,"insufficient cash");
 fund();const during=q("0-2-1");SIM.open();check(!SIM.do("signProperty",during).ok,"no signing during service");
 print(checks+" market checks passed");
}
{
 SIM.start({seed:14});G.cash=500000;G.rep.floor=1;TAB="build";
 const oldCreate=document.createElement;
 let view;
 document.createElement=t=>{
   const el={dataset:{},appendChild(){},querySelector(){return null}};
   Object.defineProperty(el,"className",{set(v){if(v==="mk")view=el}});
   return el;
 };
 const again=()=>expansionPanel();
 const orig=render;render=again;
 const click=val=>{
   if(!view.innerHTML.includes('data-market="'+val+'"'))throw Error('Missing '+val);
   view.onclick({target:{closest:()=>({dataset:{market:val}})}});
 };
 try{
   again();click("next");click("prev");click("focus-3");
   if(!view.innerHTML.includes("Scout Miami"))throw Error("city preview");
   click("focus-2");for(const v of ["city-2","pin-2-2-0","pin-2-2-1","compare","jump-1","terms","offer-defer","review","sign"])click(v);
   if(G.sites.length!==2)throw Error("lease signing");
   for(const v of ["open-3","inspect","terms","offer-credit","review","sign"])click(v);
   if(G.sites.length!==3||!G.sites[2].takenOver)throw Error("purchase");
   print("Both screen flows passed");
 }finally{document.createElement=oldCreate;render=orig;}
}
