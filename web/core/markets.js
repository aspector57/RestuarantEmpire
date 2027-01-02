/* Expansion desk. District IDs retain the game's customer mixes. A market ID
   separates different cities using the same district template. All geography
   and offer figures are fictional game tuning. No real estate data feeds. */
"use strict";
const MARKETS = [
  {id:"jc",name:"Jersey City",tag:"Across the river",cost:1,flow:[1.14,1,.99,.9],streets:["Grove St","Hudson St","Central Ave","Newark Ave"],pitch:"Commuters buy early. There’s room for a slower dinner off the main route."},
  {id:"ny",name:"New York",tag:"The rush",cost:1.48,flow:[1.3,1.54,1.32,1.39],streets:["Broadway","Lexington Ave","Columbus Ave","Orchard St"],pitch:"Long lunch lines and expensive corners. A kitchen that clears the rush can earn the premium."},
  {id:"chi",name:"Chicago",tag:"The dinner crowd",cost:1.08,flow:[.86,1.05,1.35,1.03],streets:["State St","Wacker Dr","Lincoln Ave","Milwaukee Ave"],pitch:"Dinner draws the largest crowd. Can your menu turn a second sitting?"},
  {id:"mia",name:"Miami",tag:"After sunset",cost:1.19,flow:[.77,.97,1.18,1.65],streets:["Flagler Way","Brickell Ave","Coral Way","Ocean Dr"],pitch:"Quiet mornings give way to a long night. Late service has a shot at a second rush."}
];
const PROPERTIES = [
  {label:"Side street",area:540,rent:.42,key:.6,flow:.71,landlord:"I can wait for the right rent. I’ll take less up front."},
  {label:"Transit corner",area:970,rent:1.08,key:1,flow:1.38,landlord:"Pay more now and I can move on the monthly minimum."},
  {label:"Former hall",area:2180,rent:1.62,key:1.4,flow:1.14,landlord:"It’s been empty since spring. I’ll trade the first payment for higher rent."},
  {label:"Trading business",area:1430,rent:.93,key:1,flow:1.02,landlord:"I’m selling the business with the lease. I’ll consider a credit for a documented problem."}
];
const marketBand = h => h<5 || h>=22 ? 3 : h<11 ? 0 : h<17 ? 1 : 2;

/* The same kind of street, in another city: what its people, rent and key money come to there. */
function districtIn(market, district){
  const city = MARKETS.find(m => m.id === market);
  return !city ? district : {...district, market, name:city.name+" · "+district.name, rent:Math.round(district.rent*city.cost), key:Math.round(district.key*city.cost),
    traffic:district.traffic.map((x,h)=>x*city.flow[marketBand(h)])};
}
function marketListing(code){
  const [i,j,k] = String(code).split("-").map(Number);
  const city=MARKETS[i], district=SITES[j], space=PROPERTIES[k];
  if(!city || !district || !space || code!==[i,j,k].join("-")) return null;
  const buy=k===3, id=city.id+"-"+j+"-"+k;
  const concept=CONCEPTS[(i*3+j+2)%CONCEPTS.length];
  const seller=["Bell Street Kitchen","The Copper Pot","Rose & Rye","Last Call"][j]+" · "+city.name;
  const flaw=Object.keys(FLAWS)[Math.floor(fated("building/"+id)*Object.keys(FLAWS).length)];
  const area=space.area, address=(104+i*53+j*27+k*18)+" "+city.streets[j];
  const site={...district,market:city.id,address,property:id,city:city.name,
    name:city.name+" · "+address,maxArea:area,
    rent:Math.round(district.rent*city.cost*space.rent/25)*25,
    key:Math.round(district.key*city.cost*space.key/50)*50,
    traffic:district.traffic.map((x,h)=>x*space.flow*city.flow[marketBand(h)])};
  const records=G.career.markets||{};
  return {code,city,district,space,site,buy,seller,concept,flaw,
    inspected:records[id]?.inspected!=null, sold:!!records[id]?.signed || G.sites.some(s=>s.site.property===id)};
}
function marketRecord(id){
  const records=G.career.markets ||= {};
  return records[id] ||= {};
}
function marketTerms(list,offer){
  const {site,buy,concept,inspected}=list;
  const credit={kit:9,crew:6,card:4,name:10}[list.flaw];
  const months=list.space===PROPERTIES[2]?16:list.space===PROPERTIES[1]?10:12;
  const asking=buy?Math.round(takeoverPrice(site,concept)*TAKEOVER.askShare*(perk("investor") ? .88 : 1)*comesWith("deals")/100)*100:siteKey(site);
  // What moves between today and later is a monthly sum of its own. On the minimum it did nothing: after a year every lease tested paid a share of sales.
  let key=site.key, extra=0, price=asking, accepted=true, reply="I can sign on those terms.";
  if(buy){
    if(offer==="credit" && inspected){price=Math.round(asking*(1-credit/100));reply=credit+"% off. The work is yours to do.";}
    else if(offer!=="ask"){accepted=false;reply=inspected?"That’s too low. I can come down "+credit+"% with your inspection.":"Bring me an inspection before we talk about a credit.";}
  }else if(offer==="defer"){
    key=Math.round(key*.40); extra=Math.ceil((asking-siteKey({...site,key}))/months);
    reply="Less today. You pay "+formatMoney(extra)+" on top of every month’s rent for as long as you stay.";
  }else if(offer==="advance"){
    key+=Math.round(site.key*.8);extra=-Math.floor((siteKey({...site,key})-asking)/(months+6));
    reply="More today. Every month’s rent is "+formatMoney(-extra)+" lower for as long as you stay.";
  }else if(offer!=="ask"){accepted=false;reply="I won’t cut both. Offer more up front for a lower rent.";}
  const terms={...site,key,...(extra?{extra}:{})};
  if(!buy)price=siteKey(terms);
  return {site:terms,asking,price,accepted,reply};
}
// Preview with separate accounts, staff, random streams and kitchen. Existing
// restaurants supply reputation and customer overlap, never mutable preview state.
function marketEstimate(list,terms,c){
  const real=G, launch=LAUNCH_SPEND;
  try{
    const site=terms.site;
    G=newGame(site,real.seed);
    for(const k of ["grower","goals","day","difficulty","staffSeq","chapter","career","comps","rival","streets","secrets","story","tax","prefs","policies","loan","name","background"])
      if(real[k]!==undefined) G[k]=JSON.parse(JSON.stringify(real[k]));
    G.rand.restore(real.rand.state());G.cash=1e7;
    G.sites=real.sites.map(s=>({...s,rep:{...s.rep}}));G.active=real.active;
    const had=G.cash;
    if(list.buy){
      takeOver(site,c,terms.price,list.seller,.35);
      G.active=G.sites.length-1;
      if(list.inspected)FLAWS[list.flaw].make();
    }else{
      G.sites.push(newSite(site,"quote")); G.active=G.sites.length-1;
      bankIt("keymoney",-terms.price);
      fitOutBranch(c);
    }
    G.floorArea=site.maxArea;
    const fc=forecastDay(), rate=rentShare(), rent=rentDue(fc.revenue*30);
    G.metrics=Array.from({length:30},()=>({covers:fc.covers,labor:fc.labor,revenue:fc.revenue}));
    const running=runningCosts().total, cost=Math.round((had-G.cash)*100)/100;
    const hours=site.traffic.map((v,h)=>isOpenAt(h)?passing(h):0);
    const stress=costFactor=>{
      const n=Math.min(fc.covers*costFactor,Math.max(fc.covers,Math.min(fc.seatCeil,fc.kitchenCeil))), scale=fc.covers?n/fc.covers:0;
      const revenue=fc.revenue*scale;
      G.metrics=Array.from({length:30},()=>({covers:n,labor:fc.labor,revenue}));
      return Math.round(30*((fc.revenue-fc.food)*scale-fc.labor)-runningCosts().total-rentDue(30*revenue));
    };
    return {cost,rate,rent,low:stress(.8),high:stress(1.2),area:usedArea(),seats:G.seats,covers:Math.round(fc.covers),demand:Math.round(fc.demand),
      peak:hours.indexOf(Math.max(...hours)),traffic:Math.round(hours.reduce((a,b)=>a+b,0)),
      gross:Math.round(fc.gross*30-rent-running),sales:Math.round(fc.revenue*30),
      food:Math.round(fc.food*30),payroll:Math.round(fc.labor*30),running:Math.round(running),
      constraint:fc.constraint,hours:G.windows.map(w=>w.from+"–"+w.to).join(", ")};
  }finally{G=real;LAUNCH_SPEND=launch;}
}
function marketQuote(a){
  const l=marketListing(a.code);
  if(!l)return null;
  const c=l.buy?l.concept:conceptById(a.concept);
  if(!c)return null;
  const offer=a.offer||"ask", terms=marketTerms(l,offer), est=marketEstimate(l,terms,c);
  const site=terms.site, gap=Math.round((G.cash-est.cost)*100)/100;
  const why=l.sold?"Off the market.":!terms.accepted?terms.reply:
    !siteUnlocked(l.district)?"Requires "+Math.round(GATES.siteKnown*100)+"% awareness. You have "+Math.round(bestKnown()*100)+"%.":
    est.area>site.maxArea?"This kitchen and seating need "+est.area+" sq ft.":
    gap<0?"Short by "+formatMoney(-gap)+".":null;
  const repair=l.buy&&l.inspected?({
    kit:"Budget for replacements. Check machine condition before starting a dinner rush.",
    crew:"Keep payroll in reserve. Training and retention come before a bigger dining room.",
    card:"Compare menu prices with costs. Test a lower price before buying ads.",
    name:"High awareness can coexist with low standing. Rebuild trust through repeat visits."
  })[l.flaw]:null;
  const token=JSON.stringify([G.seed,G.day,G.sites[G.active].id,a.code,c.id,offer,est.cost,site.rent,site.extra||0,est.rate,l.inspected,G.cash]);
  return {code:a.code,concept:c.id,offer,property:site,price:terms.price,asking:terms.asking,reply:terms.reply,
    inspected:l.inspected,buy:l.buy,sold:l.sold,condition:l.buy?(l.inspected?FLAWS[l.flaw].truth:FLAWS[l.flaw].sign):null,
    name:l.buy?l.seller:l.space.label,estimate:est,gap,why,token,repair};
}
const MARKET_ACTIONS={
  inspectProperty:a=>{
    const l=marketListing(a.code);
    if(!l?.buy || l.sold)return "Choose an available business.";
    if(l.inspected)return "The report is on file.";
    if(G.cash<300)return "An inspection costs $300.";
    bankIt("events",-300);marketRecord(l.site.property).inspected=G.day;
    didThat("Inspected "+l.seller+" for $300. "+FLAWS[l.flaw].truth);
  },
  signProperty:a=>{
    const q=marketQuote(a);
    if(!q || q.why)return q?.why||"Check the property and concept.";
    if(a.token!==q.token)return "The quote changed. Review the current terms first.";
    const l=marketListing(q.code), c=conceptById(q.concept),from=G.sites[G.active];
    let s;
    if(q.buy){
      s=takeOver(q.property,c,q.price,q.name,.35);
      G.active=G.sites.indexOf(s);
      s.takenOver.flaw=l.flaw;FLAWS[l.flaw].make();
      offerKeys(from,s);
      didThat("Bought "+q.name+" for "+formatMoney(q.price)+". "+FLAWS[l.flaw].truth);
    }else s=openSite(q.property,c);
    if(!s)return "This opening no longer qualifies.";
    s.floorArea=q.property.maxArea;
    s.contract={day:G.day,code:q.code,offer:q.offer,concept:q.concept,cost:q.estimate.cost,base:q.property.rent};
    marketRecord(q.property.property).signed=s.id;
  }
};
