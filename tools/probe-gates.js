/*
 * ARE THE TWO GATES ACTUALLY REACHABLE, AND HOW LONG DO THEY TAKE?
 *
 * The dear pitches want 60% awareness; the premium supplier wants a standing of 70. Both were set
 * from the recorded curves rather than measured against a running restaurant, and THIS PROJECT HAS
 * SHIPPED AN UNREACHABLE GATE BEFORE: the national distributor's minimum weekly volume was set to
 * 3,000 when six restaurants shift about 1,600, so it was dead content until it was measured. A gate
 * nobody can reach is worse than no gate, because it reads as a promise.
 *
 * It also answers the opposite question. A gate reached in a fortnight is not a gate either.
 *
 * Run well means: mid-tier stock (which is ungated, so this is the honest path to the premium
 * account), a correctly staffed kitchen, and the room kept ahead of the pass.
 *
 *     python3 tools/headless.py tools/probe-gates.js
 */
function pad(s,n){ s=String(s); while(s.length<n) s+=" "; return s; }
function rpad(s,n){ s=String(s); while(s.length<n) s=" "+s; return s; }
var sub = SITES.filter(function(s){return s.id==="suburban-high-street";})[0];

/* SEEDED EXPLICITLY, because `start()` is not. It takes its seed from `Date.now()`, which is right
 * for real play -- a new game should be a new street -- but makes any probe built on it report a
 * different number every run. The first version of this file used `start()` and moved the measured
 * crossing from d202 to d189 between two identical runs, which cannot pin anything. Determinism is a
 * hard requirement in this project and the browser build only honours it when the seed is given.
 *
 * The day figures below are therefore specific to this seed. What is being asserted is reachability
 * and ordering, which hold across seeds; treat the exact days as one sample, not a constant. */
var SEED = 20240802;

/* A restaurant run competently and left alone, so the curves are the subject rather than a policy. */
function wellRun(supplierId, campaignOn){
  chosenChef="cook"; LAUNCH_SPEND=0; chosenHouse="";
  G = newGame(sub, SEED);
  G.concept = "neighborhood-standard";
  fitOutOpening(conceptById("neighborhood-standard"));
  G.cash = 400000;                     // capital is not what is being measured
  G.supplier = supplierId;
  G.seats = 40;
  G.fittings = [{id:"t", name:"Tables", seats:40, comfort:0.6}];
  G.cooks = [];
  for(var i=0;i<3;i++)
    G.cooks.push({id:"c"+i,name:"C",role:"cook",wage:16,skill:0.6,claim:0.6,potential:0.6});
  G.servers = [];
  for(var j=0;j<3;j++)
    G.servers.push({id:"s"+j,name:"S",role:"server",wage:12,skill:0.6,claim:0.6,potential:0.6});
  var oven = EQUIPMENT.filter(function(e){ return e.id === "oven-secondhand"; })[0];
  G.stations.oven = [{id:oven.id,speed:oven.speed,foot:oven.foot,capacity:0},
                     {id:oven.id,speed:oven.speed,foot:oven.foot,capacity:0},
                     {id:oven.id,speed:oven.speed,foot:oven.foot,capacity:0}];
  // A VALID CHANNEL AND A SAFE CLAIM, and the first version of this had neither. It passed
  // `claim:"cooking"`, which is not one of the five keys, so campaign() returned null and the
  // campaign never ran at all -- while still being billed monthly, which is why the "with
  // advertising" column came out SLOWER rather than identical. A fixture that half-configures a
  // system measures the billing and not the system.
  //
  // `value` is the safe claim at designed prices: an overclaim costs satisfaction, and word of
  // mouth is weighted by satisfaction, so a lie would slow the very thing being measured here.
  if(campaignOn) G.campaign = { channel:"coupons", claim:"value", on:1 };
}

/* Advances a day at a time and records when each threshold is first crossed. */
function firstCrossings(supplierId, campaignOn, cap, priceAt){
  wellRun(supplierId, campaignOn);
  if(priceAt) RECIPES.forEach(function(r){ G.prices[r.id] = +(r.base * priceAt).toFixed(2); });
  var out = { known60:null, stand70:null, known50:null, stand55:null, days:0 };
  for(var d=0; d<cap; d++){
    advance(1, false);
    // Replacing somebody who quit is opening the doors, not a strategy: without it this measured
    // a restaurant that ran out of servers.
    for(const p of staffWithOffers()) matchOffer(p);
    while(G.cooks.length < 3) G.cooks.push(makeStaff("cook", 0.6));
    while(G.servers.length < 3) G.servers.push(makeStaff("server", 0.6));
    if(out.known50 === null && bestKnown()  >= 0.50) out.known50 = G.day;
    if(out.known60 === null && bestKnown()  >= GATES.siteKnown) out.known60 = G.day;
    if(out.stand55 === null && bestStanding() >= 0.55) out.stand55 = G.day;
    if(out.stand70 === null && bestStanding() >= GATES.supplierStanding) out.stand70 = G.day;
    if(out.known60 !== null && out.stand70 !== null) break;
  }
  out.days = G.day;
  out.known = bestKnown();
  out.standing = bestStanding();
  return out;
}

function show(label, r){
  console.log("  " + pad(label, 32) +
              rpad(r.known50 === null ? "—" : "d"+r.known50, 11) +
              rpad(r.known60 === null ? "—" : "d"+r.known60, 13) +
              rpad(r.stand70 === null ? "—" : "d"+r.stand70, 15) +
              "   ended " + Math.round(r.known*100) + "% known, standing " +
              Math.round(r.standing*100));
}

/* The headers read the live constants rather than hardcoding them, so they cannot go stale the way
   the first version's did -- it printed "GATE 70" after the gate had moved to 55, which is the
   wrong-readout failure this project keeps catching in the game itself. */
console.log("WHEN DOES EACH GATE OPEN, for a restaurant run competently and left alone");
console.log("  " + pad("", 32) + rpad("50% known", 11) +
            rpad("PITCHES " + Math.round(GATES.siteKnown*100) + "%", 13) +
            rpad("SUPPLIER " + Math.round(GATES.supplierStanding*100), 15));

var CAP = 900;
var mid    = firstCrossings("valley-produce", false, CAP);
var midAd  = firstCrossings("valley-produce", true,  CAP);
// A CHEAP OPERATOR CHARGES LIKE ONE. The neighborhood card opens dearer than cheap stock can carry.
var CHEAP = conceptById("cheap-and-cheerful").pricePosition;
var budget = firstCrossings("budget-wholesale", false, CAP, CHEAP);
var budgetKnown = budget.known60, budgetStanding = budget.standing;
firstCrossings("budget-wholesale", false, 90, conceptById("neighborhood-standard").pricePosition);
var toldToLower = advise().some(function(a){ return a.id === "aheadofname" && a.priceAll; });

show("mid-tier stock", mid);
show("mid-tier + the food press", midAd);
show("budget stock", budget);

console.log("");
var verdict = 0;
function check(label, cond, detail){
  if(!cond) verdict++;
  console.log("  " + pad(cond ? "PASS" : "FAIL",6) + pad(label,50) + (detail||""));
}

/* THE PREMIUM ACCOUNT MUST BE REACHABLE ON UNGATED STOCK, or the gate is a deadlock: you would
 * need premium standing to buy the ingredients that produce premium standing. */
check("the premium account is reachable on mid-tier stock", mid.stand70 !== null,
      mid.stand70 ? "opens on day " + mid.stand70 : "NEVER — this is a deadlock");

/* And it must not be instant, or it is decoration. */
check("and it is not handed over in a fortnight",
      mid.stand70 === null || mid.stand70 > 60,
      mid.stand70 ? "day " + mid.stand70 : "");

check("the dear pitches are reachable", mid.known60 !== null,
      mid.known60 ? "opens on day " + mid.known60 : "NEVER — dead content");

/* Advertising is the lever the tooltip points at, so it had better actually move it. */
check("advertising genuinely brings the pitch forward",
      midAd.known60 !== null && mid.known60 !== null && midAd.known60 < mid.known60,
      midAd.known60 && mid.known60 ? "d" + midAd.known60 + " against d" + mid.known60 : "");

/* The point of keying sites on awareness rather than standing: a cheap operator still expands. */
check("budget stock still gets you known", budget.known60 !== null,
      budget.known60 ? "opens on day " + budget.known60
                     : "NEVER — a cheap concept could not expand");
check("but budget stock does NOT get the premium account", budget.stand70 === null,
      "standing ended at " + Math.round(budget.standing*100));

check("and cheap stock priced dear is told to come down", toldToLower);

console.log("");
console.log(verdict === 0 ? "BOTH GATES ARE REACHABLE AND EARNED"
                          : verdict + " PROBLEM(S) WITH THE GATES");
