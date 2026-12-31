/*
 * TROUBLE DURING A SERVICE: running out, people giving up on the wait, a bad night.
 *
 * Three things have to hold, and they pull against each other:
 *   ONLY WHEN IT IS TRUE. A good restaurant is left alone, so trouble fades as you improve.
 *   EACH CHOICE CHANGES THE NIGHT IT IS MADE IN.
 *   NEVER A MESS. At most one piece of trouble a night, and never two questions at once.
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
  G.day = 3;      // an ordinary night, not the quietest of the week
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

// One night, minute by minute, keeping what was asked. `answer` picks a choice. `only` leaves out the chance events.
function watchTheNight(answer, only){
  G.interrupt = null; setPrefs({ pause:"all" });
  openNight(); if(only) LIVE.S.agenda = [];
  var S = LIVE.S, asked = [];
  while(LIVE.S.m < LIVE.endM){
    var x = stepNight(LIVE.S.m + 1).decision;
    if(!x) continue;
    asked.push({ at:LIVE.S.m, x:x, open:S.open.length });
    if(answer != null) x.acts[Math.min(answer, x.acts.length - 1)].fn();
  }
  var pulled = (G.pulledTonight || []).slice();
  closeNight();
  return { asked:asked, S:S, pulled:pulled, d:G.metrics[G.metrics.length-1] };
}
function hhmm(m){ return String(Math.floor(m/60)%24).padStart(2,"0")+":"+String(m%60).padStart(2,"0"); }
function find(night, id){ return night.asked.filter(function(a){ return a.x.kind === id; })[0]; }
function kinds(night){ return "asked: " + (night.asked.map(function(a){ return a.x.kind + "@" + hhmm(a.at); }).join(", ") || "nothing"); }
function crowd(seats, servers, skill){
  G.seats=seats; G.fittings=[{id:"t",name:"T",seats:seats,comfort:1.0}]; G.seatSpend=seats*20; G.servers=[];
  for(var i=0;i<servers;i++) G.servers.push({id:"s"+i,name:"S",role:"server",wage:16,skill:skill,claim:skill,potential:0.7});
}

console.log("A GOOD NIGHT IS LEFT ALONE");
build({ standing:0.30, word:200 });
var quiet = watchTheNight(null, true);
check("no trouble when nothing is wrong", quiet.asked.length === 0, quiet.d.covers + " covers, " + kinds(quiet));

console.log("\nRUNNING DRY  (a busy night, plenty of everything except the fish)");
var fish = dishOf("sea-bass"), eggs = dishOf("eggs-benedict");
function short(answer){ build(); G.pantry["sea-bass"] = [{ qty:1.5, day:G.day }]; return watchTheNight(answer, true); }
var dry = short(null), d1 = find(dry, "running-out");
check("raised, once", dry.asked.filter(function(a){ return a.x.kind === "running-out"; }).length === 1, kinds(dry));
if(d1){
  check("about the dish that is short", d1.x.dish === "sea-bass", d1.x.title);
  var more = short(0), less = short(1), fishOf = function(n){ return n.S.parties.reduce(function(a,p){ return a + p.plates.filter(function(x){ return x.dish === "sea-bass"; }).length; }, 0); };
  check("sending out for more sells more of it", fishOf(more) > fishOf(less), fishOf(more) + " plates against " + fishOf(less));
}
// Three early sales used to be stretched over the whole night: 46 of 49 warnings were wrong.
G.dishHistory["sea-bass"] = [8,8,8,8,8,8];
check("a quick start is weighed against the usual", willWantOf(fish, 4, 45, 255) <= 10, willWantOf(fish, 4, 45, 255) + " more, usually 8 a night");
check("a truly mad night still counts", willWantOf(fish, 20, 120, 180) >= 10, willWantOf(fish, 20, 120, 180) + " more after 20 sold");
check("a breakfast dish has no evening", minutesOnOffer(eggs, 17*60, 23*60) === 0 && minutesOnOffer(eggs, 8*60, 23*60) < 6*60, minutesOnOffer(eggs, 8*60, 23*60) + " minutes on offer all day");

// NOT the same as a slow kitchen: a slow oven alone throttles the night and nobody waits for a
// restaurant that never fills. The pass has to be fed faster than it can cook.
console.log("\nA ROOM THAT OUTRUNS ITS KITCHEN  (40 seats, 3 servers, one second-hand oven)");
function swamped(answer){ build({ slowKitchen:true, standing:0.30, word:200 }); crowd(40, 3, 0.6); return watchTheNight(answer, true); }
var slow = swamped(null), d2 = find(slow, "gave-up");
check("people giving up is raised", !!d2, kinds(slow));
if(d2){
  var off = swamped(0);
  check("taking the slow dish off takes it off", off.pulled.length === 1 && off.S.parties.filter(function(p){ return p.at > d2.at; }).every(function(p){ return p.plates.every(function(x){ return x.dish !== off.pulled[0]; }); }), off.pulled.join());
  check("and it is back in the morning", G.pulledTonight.length === 0);
}

console.log("\nA SERVICE GOING BADLY  (a brigade that cannot cook, on the cheapest stock)");
function awful(answer){ build({ badCook:true, cheapStock:true, standing:0.30, word:200 }); return watchTheNight(answer, true); }
var bad = awful(null), d3 = find(bad, "bad-night");
check("the bad night is raised", !!d3, kinds(bad));
if(d3){ var mended = awful(0); check("doing something about it lifts the night", mended.d.sat > bad.d.sat, mended.d.sat + " against " + bad.d.sat); }

console.log("\nNEVER A MESS, HOWEVER BADLY IT GOES");
var most = 0, close = 999, trouble = 0, atOnce = 0;
for(var n=0;n<12;n++){
  build({ badCook:true, cheapStock:true, slowKitchen:true, standing:0.95, word:40000, seed:900+n }); crowd(40, 3, 0.5); G.day = 40;
  G.pantry["sea-bass"] = [{ qty:2.2, day:G.day }];
  var messy = watchTheNight(null);
  most = Math.max(most, messy.asked.length); atOnce = Math.max.apply(null, [atOnce].concat(messy.asked.map(function(a){ return a.open; })));
  trouble = Math.max(trouble, messy.asked.filter(function(a){ return eventById(a.x.kind).trouble; }).length);
  for(var g=1; g<messy.asked.length; g++) close = Math.min(close, messy.asked[g].at - messy.asked[g-1].at);
}
check("at most four questions, one of them trouble", most <= EVENTS_PACE.asks + 1 && trouble === 1, most + " at most");
check("never more than two open, or two within a quarter of an hour", atOnce <= EVENTS_PACE.most && close >= EVENTS_PACE.gap, atOnce + " open, " + close + " minutes apart");

console.log("");
console.log(fails === 0 ? "ALL CHECKS PASSED" : fails + " CHECK(S) FAILED");
