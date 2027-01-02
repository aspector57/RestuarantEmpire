/*
 * SOMEBODY IS TRYING TO TAKE YOUR STAFF.
 *
 * Aaron, after a long run: "when I simmed, chefs were getting poached left and right. I also think
 * you should hear that a chef is getting poached and if the chef is somewhat happy or very happy you
 * should have the ability to match the rival's offer."
 *
 * Two separate faults behind that. The roll was `0.012 + skill*0.03 + underpaid*0.35`, so a 5.0/5
 * server on $17.28 against an $18.00 market had a 5.6% chance a month -- about even odds across a
 * year -- and MORALE, which the game already tracks and already feeds into how well people work, had
 * no say in it at all. A well-paid, well-treated cook was exactly as takeable as a miserable one.
 * And it resolved instantly: they were simply gone, with no warning and no move. That is not a
 * mechanic, it is weather.
 *
 *     python3 tools/headless.py tools/probe-poaching.js
 */
function pad(s,n){ s=String(s); while(s.length<n) s+=" "; return s; }
var fails = 0;
function check(label, cond, detail){
  if(!cond) fails++;
  console.log("  " + pad(cond ? "PASS" : "FAIL",6) + pad(label,50) + (detail||""));
}
var sub = SITES.filter(function(s){return s.id==="suburban-high-street";})[0];

function open(seed){
  G = newGame(sub, seed || 0x8a215a04);
  fitOutOpening(CONCEPTS.filter(function(c){return c.id==="neighborhood-standard";})[0]);
}
function hire(skill, mult){
  var w = (HIRE.serverFloor + skill*HIRE.serverPremium) * mult;
  G.servers = [{id:"s0",name:"Priya",role:"server",wage:+w.toFixed(2),
                skill:skill,claim:skill,potential:0.95,trait:"ambitious"}];   // a loyal one is rarely approached
}
/* Run until somebody is approached, up to a limit. Returns the person, or null. */
function untilApproached(limit){
  for(var i=0;i<(limit||1080);i++){
    advance(1,false);
    var p = G.servers.filter(function(x){return x.offer;})[0];
    if(p) return p;
    if(!G.servers.length) return null;      // lost before we saw it, which is the old bug
  }
  return null;
}

/* About an even chance in a year, so one game can go three years without it. Ask a few. */
function anApproach(){ for(var n=0;n<5;n++){ open(0x8a215a04 + n*977); hire(1.0, 0.88); var who = untilApproached(360); if(who) return who; } return null; }

// --------------------------------------------------------- 1. an approach is a WARNING, not a loss
console.log("AN APPROACH IS A WARNING, NOT A RESIGNATION");
var p = anApproach();
check("somebody gets approached", !!p, p ? "on day " + G.day : "nobody in five games of a year");
check("and they are still working for you", !!p && G.servers.indexOf(p) >= 0,
      p ? G.servers.length + " server(s) on the floor" : "");
check("with a deadline to answer", !!p && p.offer.by > G.day,
      p ? (p.offer.by - G.day) + " days" : "");
check("and an offer above what you pay", !!p && p.offer.wage > p.wage,
      p ? "$" + p.wage.toFixed(2) + " -> $" + p.offer.wage.toFixed(2) : "");

// ------------------------------------------------------------------- 2. matching keeps them
console.log("");
// NOT A CERTAINTY, which is the point. Aaron: "they might not always accept but you should have
// pretty good odds if they are happy and you match and very very good odds if you beat the offer."
console.log("WHAT AN ANSWER IS WORTH — and it is never certain");
if(p){
  var mood0 = p.morale == null ? moraleTarget(p) : p.morale;
  var mAll = keepChance(p, p.offer.wage), bAll = keepChance(p, p.offer.wage*(1+KEEP.beatBy));
  check("matching is good odds, not a guarantee", mAll > 0.6 && mAll < 0.9,
        Math.round(mAll*100) + "% at morale " + mood0.toFixed(2));
  check("beating it is much better", bAll > mAll + 0.1,
        Math.round(bAll*100) + "% against " + Math.round(mAll*100) + "%");
  check("and nothing is a sure thing", bAll <= KEEP.ceiling,
        "capped at " + Math.round(KEEP.ceiling*100) + "%");

  var happy = { name:"H", role:"server", wage:16, skill:1, claim:1, morale:0.95,
                offer:{ wage:19.8, by:0, mood:0.95 } };
  var sad   = { name:"S", role:"server", wage:16, skill:1, claim:1, morale:0.20,
                offer:{ wage:19.8, by:0, mood:0.20 } };
  check("how they feel changes the odds",
        keepChance(happy, 19.8) > keepChance(sad, 19.8) + 0.15,
        "happy " + Math.round(keepChance(happy,19.8)*100) + "% against unhappy " +
        Math.round(keepChance(sad,19.8)*100) + "%");

  var was = p.wage, offered = p.offer.wage;
  var stayed = beatOffer(p);
  check("answering resolves it either way", stayed ? !p.offer : G.servers.length === 0,
        stayed ? "stayed at $" + p.wage.toFixed(2) + "/hr (was $" + was.toFixed(2) + ")"
               : "went anyway, which is allowed");
  if(stayed) check("and the raise beats what they were offered", p.wage > offered,
                   "$" + p.wage.toFixed(2) + " against their $" + offered.toFixed(2));
}

// --------------------------------------------------------- 3. ignoring it loses them on the deadline
console.log("");
console.log("IGNORING IT LOSES THEM, ON THE DAY IT SAID");
var p2 = anApproach();
if(p2){
  var due = p2.offer.by;
  while(G.day < due) advance(1,false);
  check("gone on the deadline", G.servers.length === 0, "deadline was day " + due + ", now day " + G.day);
} else check("gone on the deadline", false, "nobody was approached");

// ----------------------------------------------------- 4. letting them go is a choice you can make
console.log("");
console.log("PASSING IS A DECISION, NOT ONLY A FAILURE TO ACT");
open(); hire(1.0, 0.88);
var p3 = untilApproached();
if(p3){
  check("there is an explicit way to decline", letThemGo(p3) && G.servers.length === 0);
} else check("there is an explicit way to decline", false, "nobody was approached");

// --------------------------------------------------------------- 5. morale is what keeps people
console.log("");
console.log("BEING TREATED WELL IS WHAT KEEPS PEOPLE");
console.log("  " + pad("pay",20)+pad("morale",10)+pad("approached in 10y",19)+"lost if ignored");
var rates = {};
[["15% under market",0.85],["at market",1.00]].forEach(function(c){
  // Ten restaurants for a year each: one of them for three years is a handful of approaches, and luck.
  var offers = 0, lost = 0, mood = 0;
  for(var seed=0;seed<10;seed++){ open(901 + seed); hire(1.0, c[1]);
  for(var i=0;i<360;i++){
    advance(1,false);
    var q = G.servers[0];
    if(q){ mood = q.morale == null ? moraleTarget(q) : q.morale;
           if(q.offer && q.offer.by === G.day + 10) offers++; }
    if(!G.servers.length){ lost++; hire(1.0, c[1]); }
  } }
  rates[c[0]] = offers;
  console.log("  " + pad(c[0],20) + pad(mood.toFixed(2),10) + pad(offers,19) + lost);
});
console.log("");
console.log("AND MORALE SAYS WHY, not just how much");
["pay","hours","house"].forEach(function(want){
  open();
  if(want === "pay")   G.servers[0].wage *= 0.70;
  if(want === "hours") G.windows = [{name:"All day",from:10,to:23}];
  if(want === "house"){ G.supplier = "budget-wholesale"; G.cooks[0].skill = 0.08; }
  // Clear any approach as it arrives: a server underpaid enough to prove the PAY cause is also
  // underpaid enough to be poached before sixty days are up, which is correct behaviour and a bad
  // test. The cause is what is being read here, not whether they survive it.
  for(var k=0;k<60 && G.servers.length;k++){
    advance(1,false);
    if(G.servers[0] && G.servers[0].offer) G.servers[0].offer = null;
  }
  var q = G.servers[0];
  var w = q ? moraleWhy(q) : null;
  check("a " + want + " problem is named as " + want, !!w && w.cause === want,
        w ? w.cause + " — " + w.say : "the server was lost before it could be read");
});

console.log("");
// The ten years above hold about five approaches against two, which luck can turn round. So the same monthly
// roll is made 4,000 times at each wage, with the spirits that wage really leads to.
var monthly = [0.85, 1.00].map(function(pay){
  open(901); hire(1.0, pay);
  var n = 0;
  for(var i=0;i<4000;i++){
    G.servers[0].offer = null; G.servers[0].morale = moraleTarget(G.servers[0]);
    maybeSomebodyLeaves(); if(G.servers[0].offer) n++;
  }
  return n;
});
check("underpaying gets you approached more often, clearly", monthly[0] > monthly[1] * 1.5, monthly[0] + " against " + monthly[1] + " in 4,000 months");

console.log("");
console.log(fails === 0 ? "ALL CHECKS PASSED" : fails + " CHECK(S) FAILED");
