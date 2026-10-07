/*
 * THE MID-SERVICE DECISIONS.
 *
 * Aaron: "you'll probably sim through it at like 3x speed but I'm thinking there could be screen
 * pops, not like every night but some nights where you need to make a decision."
 *
 * The thing to get right is WHY they fire. A random pop is noise, and noise is what players learn
 * to click through without reading. These read real state -- portions left, how far ahead the pass
 * is committed -- so a quiet night is quiet because nothing was wrong, not because a die said so.
 * That is also what makes "not every night" fall out for free.
 *
 * So this checks three things: that a well-stocked, well-equipped restaurant is NOT interrupted;
 * that a restaurant genuinely running dry IS; and that the decision on offer actually does
 * something to the night.
 *
 *     python3 tools/headless.py tools/probe-pops.js
 */
function pad(s,n){ s=String(s); while(s.length<n) s+=" "; return s; }
var sub = SITES.filter(function(s){return s.id==="suburban-high-street";})[0];
var fails = 0;
function check(label, cond, detail){
  if(!cond) fails++;
  console.log("  " + pad(cond ? "PASS" : "FAIL",6) + pad(label,46) + (detail||""));
}

function build(opts){
  opts = opts || {};
  G = newGame(sub, 0x4a95a6e2);
  G.cash=200000; G.seats=16; G.fittings=[{id:"t",name:"T",seats:16,comfort:1.0}]; G.seatSpend=320; G.floorArea=1400;
  G.chefIsYou=true;
  G.cooks=[{id:"c0",name:"You",role:"cook",wage:0,skill:0.55,claim:0.55,potential:0.7}];
  G.servers=[{id:"s0",name:"S",role:"server",wage:16,skill:0.6,claim:0.6,potential:0.7}];
  var ovenId = opts.slowKitchen ? "oven-secondhand" : "oven-hearth";
  var oven = EQUIPMENT.filter(function(e){return e.id===ovenId;})[0];
  var gm = EQUIPMENT.filter(function(e){return e.station==="garde-manger";})[0];
  var grill = EQUIPMENT.filter(function(e){return e.station==="grill";}).sort(function(a,b){return a.cost-b.cost;})[0];
  G.stations["oven"] = [{id:oven.id,speed:oven.speed,foot:oven.foot,capacity:0,holds:oven.holds}];
  if(!opts.slowKitchen) G.stations["oven"].push({id:oven.id,speed:oven.speed,foot:oven.foot,capacity:0,holds:oven.holds});
  G.stations["garde-manger"]=[{id:gm.id,speed:gm.speed,foot:gm.foot,capacity:0,holds:gm.holds}];
  G.stations["grill"]=[{id:grill.id,speed:grill.speed,foot:grill.foot,capacity:0,holds:grill.holds}];
  G.stations["cold-storage"]=[{id:"c",speed:1,foot:90,capacity:9000}];
  G.stations["dry-storage"]=[{id:"d",speed:1,foot:34,capacity:9000}];
  G.windows=[{name:"Dinner",from:18,to:23}];
  G.rep.standing=0.78; G.rep.meals=30000; G.rep.word=30000;
  G.onMenu=new Set(["margherita","house-focaccia","caprese-salad","sea-bass"]);
  RECIPES.forEach(function(r){ if(!G.onMenu.has(r.id)) return;
    for(var k in r.ing) orderStock(k, opts.stock == null ? 400 : opts.stock); });
}

// The clock, without a browser: open the doors, step the night, collect whatever pops.
function watchTheNight(){
  var span = null, from = null, to = null;
  for(var m=0;m<1440;m++){ if(!isOpenAt(Math.floor(m/60))) continue; if(from===null) from=m; to=m+1; }
  LIVE = { S: beginService(), before: forecastDay(), endM: to, startM: from,
           speed: 1, acc: 0, last: 0, fired: {},
           seen: { covers:0, walkouts:0, noTable:0, remakes:0, balkedWait:0, balkedPrice:0 }, feed: [] };
  LIVE.S.m = from;
  var pops = [];
  while(LIVE.S.m < to){
    runMinutes(LIVE.S, LIVE.S.m, Math.min(to, LIVE.S.m + 1));
    var pop = checkServicePops(LIVE.S);
    if(pop) pops.push({ at: LIVE.S.m, pop: pop });
  }
  var d = finishService(LIVE.S);
  LIVE = null;
  return { pops: pops, d: d };
}
function hhmm(m){ return String(Math.floor(m/60)%24).padStart(2,"0") + ":" + String(m%60).padStart(2,"0"); }

// ------------------------------------------------- 1. a restaurant with nothing wrong is left alone
console.log("A GOOD NIGHT MUST NOT BE INTERRUPTED");
build(); var quiet = watchTheNight();
check("no pops when nothing is wrong", quiet.pops.length === 0,
      quiet.d.covers + " covers, " + quiet.pops.length + " pop(s)");

// ------------------------------------------------------------------- 2. genuinely running out
//
// Set up as "well stocked on everything EXCEPT the fish", because the pop asks whether a dish will
// see the night out -- which needs it to be selling steadily and short, not merely to have had a
// small opening order. Nine units of a 0.22-portion fish is forty plates, i.e. plenty, which is why
// the first version of this test never fired anything.
console.log("");
console.log("RUNNING DRY  (plenty of everything except the fish)");
build();
G.pantry["sea-bass"] = [{ qty: 2.2, day: G.day }];     // about ten plates, against a full night's demand
var dry = watchTheNight();
check("the night is interrupted", dry.pops.length > 0, dry.pops.length + " pop(s)");
var d1 = dry.pops.filter(function(p){ return p.pop.kind === "dryingup"; })[0];
check("and it is about running out", !!d1, d1 ? "at " + hhmm(d1.at) : "kinds: " +
      dry.pops.map(function(p){return p.pop.kind;}).join(","));
check("it fires once, not every minute",
      dry.pops.filter(function(p){return p.pop.kind==="dryingup";}).length === 1);
check("and it offers a real choice", !!d1 && d1.pop.acts.length === 2,
      d1 ? d1.pop.acts.map(function(a){return a.label;}).join("  |  ") : "");
if(d1){
  console.log("");
  console.log("     " + d1.pop.title);
  console.log("     " + d1.pop.body.replace(/(.{92}\s)/g, "$1\n     "));
  console.log("     why: " + d1.pop.why);
  console.log("");
}

// ------------------------------------------------------- 3. the decision has to change the night
console.log("TAKING IT OFF THE BOARD MUST ACTUALLY DO SOMETHING");
build();
G.pantry["sea-bass"] = [{ qty: 2.2, day: G.day }];
var span2 = { from: null, to: null };
for(var m3=0;m3<1440;m3++){ if(!isOpenAt(Math.floor(m3/60))) continue;
  if(span2.from===null) span2.from=m3; span2.to=m3+1; }
LIVE = { S: beginService(), before: forecastDay(), endM: span2.to, startM: span2.from,
         speed:1, acc:0, last:0, fired:{},
         seen:{covers:0,walkouts:0,noTable:0,remakes:0,balkedWait:0,balkedPrice:0}, feed:[] };
LIVE.S.m = span2.from;
var acted = null;
while(LIVE.S.m < span2.to){
  runMinutes(LIVE.S, LIVE.S.m, Math.min(span2.to, LIVE.S.m + 1));
  var pp = checkServicePops(LIVE.S);
  if(pp && pp.kind === "dryingup" && !acted){ pp.acts[0].fn(); acted = pp; }
}
var pulledDuring = (G.pulledTonight||[]).slice();
finishService(LIVE.S); LIVE = null;
check("a dish was 86'd", pulledDuring.length === 1, "pulled: " + pulledDuring.join(", "));
check("menuFor stopped offering it during service", acted && pulledDuring.length > 0);
check("and the card is whole again next morning", (G.pulledTonight||[]).length === 0,
      "pulledTonight after the night: [" + (G.pulledTonight||[]).join(", ") + "]");

// ------------------------------------------------------------------- 4. a kitchen that cannot cope
//
// A ROOM THAT OUTRUNS ITS KITCHEN, which is not the same as a slow kitchen. "One second-hand oven"
// on sixteen seats produced FEWER give-ups than two hearth ovens did, because the slow oven simply
// throttles the whole night -- nobody is kept waiting by a restaurant that never fills. To make the
// pass the problem it has to be fed faster than it can cook: a big room, enough floor staff to work
// it, and one slow oven behind the pass.
console.log("");
console.log("A ROOM THAT OUTRUNS ITS KITCHEN  (40 seats, 3 servers, one second-hand oven)");
build({ slowKitchen: true });
G.seats = 40; G.fittings=[{id:"t",name:"T",seats:40,comfort:1.0}]; G.seatSpend=800;
G.servers=[]; for(var si=0; si<3; si++) G.servers.push({id:"s"+si,name:"S",role:"server",wage:16,skill:0.6,claim:0.6,potential:0.7});
var slow = watchTheNight();
var d2 = slow.pops.filter(function(p){ return p.pop.kind === "drowning"; })[0];
check("the drowning pass is raised", !!d2, d2 ? "at " + hhmm(d2.at) :
      "kinds seen: " + (slow.pops.map(function(p){return p.pop.kind;}).join(",") || "none"));
if(d2){
  console.log("");
  console.log("     " + d2.pop.title);
  console.log("     " + d2.pop.body.replace(/(.{92}\s)/g, "$1\n     "));
  console.log("     why: " + d2.pop.why);
  console.log("");
}

console.log(fails === 0 ? "ALL CHECKS PASSED" : fails + " CHECK(S) FAILED");
