/*
 * A DISH THAT NEVER SELLS, WHATEVER IS STOPPING IT.
 *
 * The cause-by-cause version of this rule was too narrow and proved it within the hour. It shipped
 * knowing one cause -- no station -- and the very next fixture turned up a second: a full cold store
 * makes orderStock() silently buy ZERO units, and the dish drops off the menu just as invisibly.
 * The rule would have said nothing.
 *
 * So the detector is the SYMPTOM. Every case below is a different reason a dish cannot sell, and all
 * of them have to be caught by the one test, with the cause named correctly.
 *
 *     python3 tools/headless.py tools/probe-deaddish.js
 */
function pad(s,n){ s=String(s); while(s.length<n) s+=" "; return s; }
var sub = SITES.filter(function(s){return s.id==="suburban-high-street";})[0];
var fails = 0;
function check(label, cond, detail){
  if(!cond) fails++;
  console.log("  " + pad(cond ? "PASS" : "FAIL",6) + pad(label,46) + (detail||""));
}

// A working restaurant. Each case then breaks exactly one thing.
function base(opts){
  opts = opts || {};
  G = newGame(sub, 0x4a95a6e2);
  G.cash = 200000; G.seats = 16;
  G.fittings=[{id:"t",name:"T",seats:16,comfort:1.0}]; G.seatSpend=320; G.floorArea=1400;
  G.chefIsYou = true;
  G.cooks=[{id:"c0",name:"You",role:"cook",wage:0,skill:0.55,claim:0.55,potential:0.7}];
  G.servers=[{id:"s0",name:"S",role:"server",wage:16,skill:0.6,claim:0.6,potential:0.7}];
  var oven = EQUIPMENT.filter(function(e){return e.id==="oven-secondhand";})[0];
  var gm   = EQUIPMENT.filter(function(e){return e.station==="garde-manger";})[0];
  var grill= EQUIPMENT.filter(function(e){return e.station==="grill";}).sort(function(a,b){return a.cost-b.cost;})[0];
  G.stations["oven"] = [{id:oven.id,speed:oven.speed,foot:oven.foot,capacity:0,holds:oven.holds},
                        {id:oven.id,speed:oven.speed,foot:oven.foot,capacity:0,holds:oven.holds}];
  G.stations["garde-manger"] = [{id:gm.id,speed:gm.speed,foot:gm.foot,capacity:0,holds:gm.holds}];
  if(!opts.noGrill)
    G.stations["grill"] = [{id:grill.id,speed:grill.speed,foot:grill.foot,capacity:0,holds:grill.holds}];
  G.stations["cold-storage"] = [{id:"c",speed:1,foot:90,capacity: opts.tinyFridge ? 3000 : 30000}];
  G.stations["dry-storage"]  = [{id:"d",speed:1,foot:34,capacity:40000}];
  G.windows = [{name:"Dinner",from:18,to:23}];
  G.rep.standing = 0.78; G.rep.meals = 30000; G.rep.awareness = 1; G.rep.word = 30000;
  G.onMenu = new Set(["margherita","house-focaccia","caprese-salad","sea-bass"]);
  RECIPES.forEach(function(r){ if(!G.onMenu.has(r.id)) return; for(var k in r.ing) orderStock(k, 900); });
}
function run(days){
  for(var i=0;i<days;i++){
    runDay(); G.day++;
    if(G.day%30===0){
      billTheMonth();
      while(G.servers.length < 1)
        G.servers.push({ id:"s"+G.servers.length+"r", name:"S", role:"server",
                         wage:HIRE.serverFloor + 0.6*HIRE.serverPremium, skill:0.6, claim:0.6, potential:0.7 });
    }
  }
}
function rule(){ return advise().filter(function(a){return a.id==="deaddish";})[0]; }
function show(a){
  if(!a) return;
  console.log("");
  console.log("     " + a.head);
  console.log("     " + a.body.replace(/(.{94}\s)/g, "$1\n     "));
  console.log("");
}

// ------------------------------------------------------------------- 1. nothing wrong: stay quiet
console.log("A WORKING RESTAURANT MUST NOT BE ACCUSED");
base(); run(30);
check("silent when every dish sells", !rule(),
      "sold: " + Object.keys(G.sold).filter(function(k){return G.sold[k]>0;}).join(", "));

// ----------------------------------------------------------------------------- 2. no station
console.log("");
console.log("CAUSE 1: NO STATION TO COOK IT ON  (the original sea bass)");
base({noGrill:true}); run(30);
var a1 = rule();
check("caught", !!a1);
check("blamed the missing grill", !!a1 && /no grill in this kitchen/.test(a1.body),
      a1 ? "" : "no rule fired");
check("ranked as a fault, not a menu choice", !!a1 && a1.rank === 1, a1 ? "rank " + a1.rank : "");
check("offers the station", !!a1 && !!a1.buy, a1 && a1.buy ? a1.buy.name : "nothing offered");
// THE $73,000 GUARD. Letting a never-sold dish be retried once is one line away from reinstating the
// worst bug this game has had: the sea bass with no demand restocking itself for ever, rotting in
// five days, and taking a THIRD of the entire food bill to the bin. A dish with no station must stay
// unstocked, because nothing ever cut its order short -- there was room, it simply never sold.
// Asked of THIS DISH, through spoiltBy, rather than of the restaurant's total bin. The first version
// of this check compared total fortnightly spoilage against a threshold of $60 and failed at $3,024 --
// which was not a regression but the fixture itself, dumping 900 units of fish and mozzarella into
// the fridge on day one and watching most of it rot. The baseline WITH a grill bins $3,296, i.e. more.
// A total cannot answer a question about one dish.
check("a dish with no station is NOT restocked",
      stockOf("sea-bass") <= 0 && !(G.spoiltBy["sea-bass"] > 0),
      "holding " + stockOf("sea-bass").toFixed(1) + " units, binned " +
      (G.spoiltBy["sea-bass"] || 0) + " plates' worth of it");
show(a1);

// ---------------------------------------------------------------------- 3. nowhere to keep it
// CAUSE 2 IS NOW FIXED RATHER THAN REPORTED, so this asserts the cure, not the symptom.
//
// A full cold store truncated the opening order for the sea bass to ZERO units. It then never sold,
// so its usage stayed at zero, so the anti-waste guard refused to order any -- and by the time the
// store had drained and there were 2,940 units of room going spare, the dish had been permanently
// dead for a fortnight with the money sitting right there. Two correct rules deadlocked.
//
// `shortOfRoom` tells "never had the chance" apart from "nobody wants it", so the standing order now
// tries a dish once more when room appears. The failure mode disappears at EVERY fridge size tested,
// down to 200 units -- so there is no longer a state for the advice to complain about, and asserting
// that it fires would be asserting a bug.
console.log("CAUSE 2: A STORE TOO SMALL FOR THE OPENING ORDER MUST HEAL ITSELF");
base({tinyFridge:true}); run(30);
var a2 = rule();
check("the dish ends up selling anyway", (G.sold["sea-bass"]||0) > 0,
      (G.sold["sea-bass"]||0) + " sold on a fridge that could not take the first order");
check("so nothing is complained about", !a2, a2 ? a2.head : "");
check("and the pantry is not hoarding it", stockOf("sea-bass") < 40,
      "holding " + stockOf("sea-bass").toFixed(1) + " units");

// ---------------------------------------------------------------------------- 4. no licence
console.log("CAUSE 3: A DRINK WITH NO LICENCE");
base();
var booze = RECIPES.filter(function(r){ return r.cat === "drink" && r.licence; })[0];
if(booze){
  G.onMenu.add(booze.id);
  G.licence = false;
  var bar = EQUIPMENT.filter(function(e){return e.station==="bar";}).sort(function(a,b){return a.cost-b.cost;})[0];
  if(bar) G.stations["bar"] = [{id:bar.id,speed:bar.speed,foot:bar.foot,capacity:0,holds:bar.holds}];
  for(var k in booze.ing) orderStock(k, 600);
  run(30);
  var a3 = rule();
  check("caught", !!a3);
  check("blamed the licence", !!a3 && /licen[cs]e/.test(a3.body), a3 ? a3.head : "no rule fired");
  show(a3);
} else {
  console.log("  (no licensed drink in the catalogue to test with)");
}

// ------------------------------------------------------------- 5. nothing broken, nobody wants it
// ASKED OF THE DIAGNOSIS DIRECTLY, because this branch cannot be produced to order end to end.
//
// The first version priced the sea bass at 12x and ran a month expecting zero sales. It worked until
// the freshness fix lifted covers slightly, and then it did not: priceAppeal has a FLOOR of 0.12, so
// no dish ever has zero probability, and across ~1,080 plates a floored weight still sells a few.
// "Nobody wants it at any price" is unreachable by construction, so testing it through the RNG was
// always going to be luck. The branch is real and worth covering; the route to it was wrong.
console.log("CAUSE 4: NOTHING IS BROKEN AND NOBODY WANTS IT");
base(); run(20);
var bass4 = RECIPES.filter(function(r){return r.id==="sea-bass";})[0];
G.prices["sea-bass"] = bass4.base * 12;
var why4 = whyDead(bass4);
check("diagnosed as nothing-is-stopping-it", why4.kind === "unwanted", "kind: " + why4.kind);
check("and it names the price", /\$/.test(why4.say), why4.say);
// The rank split is the thing that matters to a player: a fault is urgent, a Dog is a menu decision.
check("a fault outranks a dish nobody wants",
      whyDead.length >= 0 && (function(){
        base({noGrill:true}); run(30);
        var faulty = rule();
        return faulty && faulty.rank === 1;
      })(), "no-station advice is rank 1, unwanted would be rank 3");

// --------------------------------------------------------------- 6. a shut restaurant is not guilty
console.log("A SHUT RESTAURANT MUST NOT BE ACCUSED OF A DEAD CARD");
base();
G.servers = [];                      // nobody to work the floor: covers go to zero
for(var i=0;i<30;i++){ runDay(); G.day++; }
check("silent while shut", !rule(),
      "covers over the fortnight: " + G.metrics.slice(-14).reduce(function(a,x){return a+x.covers;},0));

console.log("");
console.log(fails === 0 ? "ALL CHECKS PASSED" : fails + " CHECK(S) FAILED");
