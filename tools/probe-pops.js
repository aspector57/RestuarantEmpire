/*
 * THE MID-SERVICE DECISIONS.
 *
 * Aaron: "we want to get fairly creative with these... we need a lot of these so the screen pops
 * don't get overly repetitive and again we don't want there to be fires every night, and they should
 * smooth out to some degree as you get better... like a celebrity just randomly showed up, what do
 * you want to do? And if you pick something stupid it can impact you."
 *
 * Three things have to hold, and they pull against each other:
 *
 *   NOT EVERY NIGHT. A good restaurant is left alone. Fires read real state, so a kitchen that does
 *   not run dry is never asked about running dry -- the fading-out is the mechanism, not a setting.
 *
 *   THEY CHANGE CHARACTER AS YOU IMPROVE. Opportunities are gated on your name, so nobody famous
 *   walks into an unknown diner. Early nights are firefighting; later ones are chances.
 *
 *   NEVER A MESS. Two a night, an hour apart, whatever else is going wrong.
 *
 *     python3 tools/headless.py tools/probe-pops.js
 */
function pad(s,n){ s=String(s); while(s.length<n) s+=" "; return s; }
var sub = SITES.filter(function(s){return s.id==="suburban-high-street";})[0];
var fails = 0;
function check(label, cond, detail){
  if(!cond) fails++;
  console.log("  " + pad(cond ? "PASS" : "FAIL",6) + pad(label,48) + (detail||""));
}

function build(opts){
  opts = opts || {};
  G = newGame(sub, opts.seed || 0x4a95a6e2);
  G.cash=200000; G.seats=16; G.fittings=[{id:"t",name:"T",seats:16,comfort:1.0}]; G.seatSpend=320; G.floorArea=1400;
  G.chefIsYou=true;
  G.cooks=[{id:"c0",name:"You",role:"cook",wage:0,skill:opts.badCook?0.08:0.55,claim:0.55,potential:0.7}];
  G.servers=[{id:"s0",name:"S",role:"server",wage:16,skill:opts.badCook?0.08:0.6,claim:0.6,potential:0.7}];
  var oven=EQUIPMENT.filter(function(e){return e.id===(opts.slowKitchen?"oven-secondhand":"oven-hearth");})[0];
  var gm=EQUIPMENT.filter(function(e){return e.station==="garde-manger";})[0];
  var grill=EQUIPMENT.filter(function(e){return e.station==="grill";}).sort(function(a,b){return a.cost-b.cost;})[0];
  G.stations["oven"]=[{id:oven.id,speed:oven.speed,foot:oven.foot,capacity:0,holds:oven.holds}];
  if(!opts.slowKitchen) G.stations["oven"].push({id:oven.id,speed:oven.speed,foot:oven.foot,capacity:0,holds:oven.holds});
  G.stations["garde-manger"]=[{id:gm.id,speed:gm.speed,foot:gm.foot,capacity:0,holds:gm.holds}];
  G.stations["grill"]=[{id:grill.id,speed:grill.speed,foot:grill.foot,capacity:0,holds:grill.holds}];
  G.stations["cold-storage"]=[{id:"c",speed:1,foot:90,capacity:9000}];
  G.stations["dry-storage"]=[{id:"d",speed:1,foot:34,capacity:9000}];
  G.windows=[{name:"Dinner",from:18,to:23}];
  G.rep.standing = opts.standing == null ? 0.78 : opts.standing;
  G.rep.meals=30000; G.rep.word = opts.word == null ? 30000 : opts.word;
  G.onMenu=new Set(["margherita","house-focaccia","caprese-salad","sea-bass"]);
  if(opts.cheapStock) G.supplier = "budget-wholesale";
  RECIPES.forEach(function(r){ if(!G.onMenu.has(r.id)) return; for(var k in r.ing) orderStock(k,400); });
}

// `noChance` suppresses the nightly opportunity roll so a test about FIRES is only about fires. The
// two tiers share one pacing budget, so an opportunity turning up would otherwise occasionally eat
// the slot the fire wanted and the test would fail once in a while for the right reasons.
function openDoors(noChance){
  var from=null,to=null;
  for(var m=0;m<1440;m++){ if(!isOpenAt(Math.floor(m/60))) continue; if(from===null) from=m; to=m+1; }
  LIVE = { S: beginService(), before: forecastDay(), endM: to, startM: from,
           speed:1, acc:0, last:0, fired:{}, popped:0, lastPopAt:null,
           seen:{covers:0,walkouts:0,noTable:0,remakes:0,balkedWait:0,balkedPrice:0}, feed:[] };
  LIVE.S.m = from;
  LIVE.S.agenda = [];        // house events are tested in probe-events.js
  LIVE.chance = noChance ? null : rollTonightsOpportunity();
  return { from: from, to: to };
}
// Step the night exactly as the clock does, collecting pops. `answer` picks an option by index.
function watchTheNight(answer, noChance){
  var span = openDoors(noChance), pops = [];
  while(LIVE.S.m < span.to){
    runMinutes(LIVE.S, LIVE.S.m, Math.min(span.to, LIVE.S.m + 1));
    var pop = checkServicePops(LIVE.S);
    if(pop){
      pops.push({ at: LIVE.S.m, pop: pop });
      if(answer != null && pop.acts[answer]) pop.acts[answer].fn();
    }
  }
  var d = finishService(LIVE.S);
  LIVE = null;
  return { pops: pops, d: d };
}
function hhmm(m){ return String(Math.floor(m/60)%24).padStart(2,"0")+":"+String(m%60).padStart(2,"0"); }
function show(pop){
  console.log("");
  console.log("     " + pop.title);
  console.log("     " + pop.body.replace(/(.{92}\s)/g, "$1\n     "));
  if(pop.why) console.log("     why: " + pop.why.replace(/(.{88}\s)/g, "$1\n          "));
  pop.acts.forEach(function(a,i){ console.log("       " + (i+1) + ". " + a.label); });
  console.log("");
}

// ------------------------------------------------------------------ 0. the content is well formed
console.log("EVERY POP IS WELL FORMED  (" + POPS.length + " in the registry)");
var fires = POPS.filter(function(p){return p.tier==="fire";});
var chances = POPS.filter(function(p){return p.tier==="opportunity";});
console.log("  " + fires.length + " fires:         " + fires.map(function(p){return p.id;}).join(", "));
console.log("  " + chances.length + " opportunities: " + chances.map(function(p){return p.id;}).join(", "));
check("every id is unique", new Set(POPS.map(function(p){return p.id;})).size === POPS.length);
check("every entry is a fire or an opportunity",
      POPS.every(function(p){ return p.tier==="fire" || p.tier==="opportunity"; }));
check("every entry has when() and build()",
      POPS.every(function(p){ return typeof p.when==="function" && typeof p.build==="function"; }));

// ---------------------------------------------------- 1. a restaurant with nothing wrong, unknown
// Standing low on purpose: this is the night that must be SILENT, so neither tier may fire.
console.log("");
console.log("A GOOD NIGHT AT A RESTAURANT NOBODY KNOWS MUST BE LEFT ALONE");
build({ standing: 0.30, word: 200 }); var quiet = watchTheNight();
check("not interrupted at all", quiet.pops.length === 0,
      quiet.d.covers + " covers, " + quiet.pops.length + " pop(s)");

// ----------------------------------------------------------------------- 2. genuinely running out
// Well stocked on everything EXCEPT the fish: the pop asks whether a dish will see the night out,
// which needs it selling steadily and short -- not merely a small opening order. An earlier version
// of this test opened on nine units of everything and never fired anything, because nine units of a
// 0.22-portion fish is forty plates, i.e. plenty.
console.log("");
console.log("RUNNING DRY  (a busy night, plenty of everything except the fish)");
build();                                              // standing 0.78: the fish actually moves
G.pantry["sea-bass"] = [{ qty: 1.5, day: G.day }];    // about seven plates against a full night
var dry = watchTheNight(null, true);
var d1 = dry.pops.filter(function(p){return p.pop.kind==="dryingup";})[0];
check("raised", !!d1, d1 ? "at " + hhmm(d1.at) : "kinds: " + dry.pops.map(function(p){return p.pop.kind;}).join(","));
check("fires once, not every minute",
      dry.pops.filter(function(p){return p.pop.kind==="dryingup";}).length === 1);
check("offers three options", !!d1 && d1.pop.acts.length === 3,
      d1 ? d1.pop.acts.length + " options" : "");
if(d1) show(d1.pop);

// Three early sales used to be stretched over the whole night: 46 of 49 warnings were wrong.
var fish = RECIPES.filter(function(r){return r.id==="sea-bass";})[0], eggs = RECIPES.filter(function(r){return r.id==="eggs-benedict";})[0];
G.dishHistory["sea-bass"] = [8,8,8,8,8,8];
check("a quick start is weighed against the usual", willWantOf(fish, 4, 45, 255) <= 10, willWantOf(fish, 4, 45, 255) + " more, usually 8 a night");
check("a truly mad night still counts", willWantOf(fish, 20, 120, 180) >= 10, willWantOf(fish, 20, 120, 180) + " more after 20 sold");
check("a breakfast dish has no evening", minutesOnOffer(eggs, 17*60, 23*60) === 0 && minutesOnOffer(eggs, 8*60, 23*60) < 6*60, minutesOnOffer(eggs, 8*60, 23*60) + " minutes on offer all day");

// ----------------------------------------------------- 3. the decision has to change the night
console.log("86ING IT MUST ACTUALLY DO SOMETHING");
build();
G.pantry["sea-bass"] = [{ qty: 1.5, day: G.day }];
var span3 = openDoors(true), checked = false;
while(LIVE.S.m < span3.to){
  runMinutes(LIVE.S, LIVE.S.m, Math.min(span3.to, LIVE.S.m+1));
  var pp = checkServicePops(LIVE.S);
  if(pp && pp.kind === "dryingup"){
    pp.acts[0].fn();
    check("the dish comes off the card mid-service",
          menuFor("dinner").map(function(r){return r.id;}).indexOf("sea-bass") < 0,
          "pulled: [" + (G.pulledTonight||[]).join(", ") + "]");
    checked = true;
  }
}
finishService(LIVE.S); LIVE = null;
if(!checked) check("the dish comes off the card mid-service", false, "the pop never fired");
check("and the card is whole again next morning", (G.pulledTonight||[]).length === 0,
      "pulledTonight after the night: [" + (G.pulledTonight||[]).join(", ") + "]");

// ------------------------------------------------------------------- 4. a room that outruns a pass
//
// NOT the same as a slow kitchen, which is what an earlier version of this tried. One second-hand
// oven on sixteen seats produced FEWER give-ups than two hearth ovens, because a slow oven throttles
// the whole night and nobody is kept waiting by a restaurant that never fills. To make the pass the
// problem it has to be fed faster than it can cook.
console.log("");
console.log("A ROOM THAT OUTRUNS ITS KITCHEN  (40 seats, 3 servers, one second-hand oven)");
build({ slowKitchen: true, standing: 0.30, word: 200 });
G.seats=40; G.fittings=[{id:"t",name:"T",seats:40,comfort:1.0}]; G.seatSpend=800;
G.servers=[]; for(var si=0;si<3;si++) G.servers.push({id:"s"+si,name:"S",role:"server",wage:16,skill:0.6,claim:0.6,potential:0.7});
var slow = watchTheNight(null, true);
var d2 = slow.pops.filter(function(p){return p.pop.kind==="gaveup";})[0];
check("people giving up is raised", !!d2, d2 ? "at " + hhmm(d2.at) :
      "kinds: " + (slow.pops.map(function(p){return p.pop.kind;}).join(",")||"none"));
if(d2) show(d2.pop);

// --------------------------------------------------------------------------- 5. a bad service
console.log("A SERVICE GOING BADLY  (a brigade that cannot cook, on the cheapest stock)");
build({ badCook: true, cheapStock: true, standing: 0.30, word: 200 });
var bad = watchTheNight(null, true);
var d3 = bad.pops.filter(function(p){return p.pop.kind==="badnight";})[0];
check("the bad night is raised", !!d3, d3 ? "at " + hhmm(d3.at) :
      "kinds: " + (bad.pops.map(function(p){return p.pop.kind;}).join(",")||"none"));
if(d3) show(d3.pop);

// ------------------------------------------------------- 6. opportunities arrive with your name
console.log("OPPORTUNITIES ONLY HAPPEN ONCE THERE IS A NAME TO VISIT");
function chanceRate(standing, word, runs){
  build({ standing: standing, word: word });
  var span = openDoors(), seen = 0;
  for(var i=0;i<runs;i++) if(rollTonightsOpportunity()) seen++;
  LIVE = null;
  return seen/runs;
}
var unknown = chanceRate(0.25, 300, 400);
var known   = chanceRate(0.95, 40000, 400);
check("never at a restaurant nobody has heard of", unknown === 0,
      (unknown*100).toFixed(0) + "% of nights");
check("sometimes once you are the best in town", known > 0.05,
      (known*100).toFixed(0) + "% of nights");
check("and it stays the rarer thing, not the nightly one", known <= 0.40,
      (known*100).toFixed(0) + "% of nights");

// The celebrity's three answers have to lead somewhere genuinely different, which is the whole point
// of Aaron's example: the TEMPTING option is the wrong one.
console.log("");
console.log("THE CELEBRITY — THREE ANSWERS, THREE OUTCOMES");
var celeb = POPS.filter(function(p){return p.id==="celebrity";})[0];
build({ standing: 0.90, word: 40000 });
openDoors();
runMinutes(LIVE.S, LIVE.S.m, LIVE.S.m + 90);
var ctx = { elapsed:90, minutesLeft:210, left:0.7, onNow:menuFor("dinner") };
var built = celeb.build(LIVE.S, ctx, celeb.when(LIVE.S, ctx));
show(built);
var outcomes = [];
built.acts.forEach(function(a){
  var before = { standing: G.rep.standing, word: G.rep.word, cash: G.cash };
  a.fn();
  outcomes.push({ label: a.label,
                  standing: +(G.rep.standing - before.standing).toFixed(3),
                  word: Math.round((G.rep.word||0) - (before.word||0)),
                  cash: Math.round(G.cash - before.cash) });
  G.rep.standing = before.standing; G.rep.word = before.word; G.cash = before.cash;
});
LIVE = null;
console.log("  " + pad("answer",44)+pad("standing",11)+pad("word of mouth",16)+"cash");
outcomes.forEach(function(o){
  console.log("  " + pad(o.label,44) + pad((o.standing>=0?"+":"")+o.standing,11) +
              pad((o.word>=0?"+":"")+o.word,16) + (o.cash ? formatMoney(o.cash) : "—"));
});
check("the photo is a trap", outcomes[0].standing < 0);
check("doing the right thing pays best",
      outcomes[2].standing === Math.max.apply(null, outcomes.map(function(o){return o.standing;})));
check("all three outcomes differ",
      new Set(outcomes.map(function(o){return o.standing+"/"+o.word+"/"+o.cash;})).size === 3);

// ------------------------------------------------------------------------------- 7. never a mess
console.log("");
console.log("NEVER A MESS, HOWEVER BADLY IT GOES");
build({ badCook: true, cheapStock: true, slowKitchen: true, standing: 0.95, word: 40000 });
G.seats=40; G.fittings=[{id:"t",name:"T",seats:40,comfort:1.0}]; G.seatSpend=800;
G.servers=[]; for(var sj=0;sj<3;sj++) G.servers.push({id:"s"+sj,name:"S",role:"server",wage:16,skill:0.5,claim:0.5,potential:0.7});
G.pantry["sea-bass"] = [{ qty: 2.2, day: G.day }];
var messy = watchTheNight(2);
check("at most two a night", messy.pops.length <= SERVICE_POPS.maxPerNight,
      messy.pops.length + " pop(s): " + messy.pops.map(function(p){return p.pop.kind+"@"+hhmm(p.at);}).join(", "));
var gaps = [];
for(var gi=1; gi<messy.pops.length; gi++) gaps.push(messy.pops[gi].at - messy.pops[gi-1].at);
check("never two inside an hour", gaps.every(function(g){ return g >= SERVICE_POPS.minGapMinutes; }),
      gaps.length ? "gaps: " + gaps.join(", ") + " min" : "only one pop");

console.log("");
console.log(fails === 0 ? "ALL CHECKS PASSED" : fails + " CHECK(S) FAILED");
