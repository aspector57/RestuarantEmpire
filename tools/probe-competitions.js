/*
 * THE COMPETITION CIRCUIT: you can lose, and winning takes the whole restaurant.
 *
 * Aaron's design: "win a local cooking competition then regional then state, then national then
 * global... to win a competition you need to have a dish to put into the competition and the way to
 * uplevel dishes is by investing R&D." Plus the condition I set when he first pitched it: a real
 * mechanic, not a button that checks your Food score.
 *
 * So the things worth asserting are the DESIGN claims:
 *   - a day-one kitchen can lose the fair, and can never win the World's Table
 *   - every system feeds the score: supplier, brigade, machine, extras, development
 *   - development is what unlocks the top tiers -- an undeveloped plate cannot reach the global field
 *   - the fee is spent either way, the prize is real, the ladder latches on first win
 *   - a loss names your weakest component, because a loss you cannot act on is not allowed here
 *
 *     python3 tools/headless.py tools/probe-competitions.js
 */
function pad(s,n){ s=String(s); while(s.length<n) s+=" "; return s; }
var fails = 0;
function check(label, cond, detail){
  if(!cond) fails++;
  console.log("  " + pad(cond ? "PASS" : "FAIL",6) + pad(label,52) + (detail||""));
}
var sub = SITES.filter(function(s){return s.id==="suburban-high-street";})[0];

var COMP_SEED = 0xC0117;
// FIXED, VARYING-BY-TRIAL SEEDS, not start()'s. start() draws its seed from Date.now() for the
// real game session, which is correct there and wrong here: every open() reseeded G.rand() off
// the wall clock, so the win-rate counts below were pure noise across runs of this file -- the
// same probe reported 8%, 28%, 55%, 72% and 97% for the identical "endgame at the World's Table"
// cell on different invocations, with no code change between them.
//
// Reseeding to the SAME fixed constant every call has the opposite problem: all 60 "trials" would
// replay an identical draw and report either 0% or 100%, never a distribution. So open() takes an
// offset, and every loop below passes its own index -- deterministic across runs of the suite,
// and still sixty genuinely different nights within one run.
function open(offset){
  chosenChef="cook"; LAUNCH_SPEND=0; chosenHouse="";
  G = newGame(sub, COMP_SEED + (offset || 0));
  fitOutOpening(CONCEPTS.filter(function(c){return c.id==="neighborhood-standard";})[0]);
  G.rep.floor=0.6; G.rep.word=20000; G.rep.standing=0.65;
}
/* Build archetypes, worst to best, so the score ordering can be asserted. */
function dayOne(offset){ open(offset); }
function developed(offset){
  open(offset);
  rndState().level["margherita"] = 2;
  var h = EQUIPMENT.filter(function(e){return e.id==="oven-hearth";})[0];
  G.stations["oven"] = [{id:h.id,speed:h.speed,foot:h.foot,capacity:0,holds:h.holds}];
}
function endgame(offset){
  open(offset);
  G.supplier = "premium-harvest";
  G.cooks = [{id:"c0",name:"You",role:"cook",wage:0,skill:0.92,claim:0.92,potential:1}];
  rndState().level["margherita"] = 3;
  var h = EQUIPMENT.filter(function(e){return e.id==="oven-hearth";})[0];
  G.stations["oven"] = [{id:h.id,speed:h.speed,foot:h.foot,capacity:0,holds:h.holds}];
}

// ---------------------------------------------------------------- 0. the score reads everything
console.log("THE SCORE TASTES THE WHOLE RESTAURANT");
dayOne();
var s0 = compScore("margherita").total;
G.supplier = "premium-harvest";             var s1 = compScore("margherita").total;
G.cooks[0].skill = 0.92;                    var s2 = compScore("margherita").total;
var h = EQUIPMENT.filter(function(e){return e.id==="oven-hearth";})[0];
G.stations["oven"] = [{id:h.id,speed:h.speed,foot:h.foot,capacity:0,holds:h.holds}];
var s3 = compScore("margherita").total;
rndState().level["margherita"] = 3;         var s4 = compScore("margherita").total;
check("supplier, brigade, machine, development each lift it",
      s0 < s1 && s1 < s2 && s2 < s3 && s3 < s4,
      [s0,s1,s2,s3,s4].map(function(x){return x.toFixed(2);}).join(" -> "));

// --------------------------------------------------------------- 1. win rates follow the build
console.log("");
console.log("WIN RATES, 60 ENTRIES EACH  (the circuit is a ladder, not a lottery)");
console.log("  " + pad("build",14)+pad("plate",8)+pad("local",9)+pad("global",9));
var rates = {};
/* Enter inside the window, read the basket like an attentive cook, then jump to judgement day --
   the matrix measures the BUILD, so the play around it is held at competent. */
function enterAndJudge(tier){
  goalsOf().stars = 4;                               // gate open; skill under test, not stars
  G.cash = 80000;
  var c = COMPETITIONS.filter(function(x){return x.id===tier;})[0];
  G.day = compNextOn(c) - 10;                        // entries open ENTRY_WINDOW days out
  if(!enterCompetition(tier, "margherita")) return null;
  G.day = G.comps.entry.on - 1;
  revealBasket();
  var e = G.comps.entry, best = 0;
  for(var b=0;b<e.basket.length;b++)
    if(basketFit(e.basket[b], e.dishId, e.theme)){ best = b; break; }
  chooseBasket(best);
  G.day = e.on;
  return resolveCompetition();
}
[["day one", dayOne], ["developed", developed], ["endgame", endgame]].forEach(function(arch){
  var wins = { local:0, global:0 };
  ["local","global"].forEach(function(tier){
    for(var i=0;i<60;i++){
      arch[1](i);
      var r = enterAndJudge(tier);
      if(r && r.won) wins[tier]++;
    }
  });
  arch[1]();
  rates[arch[0]] = wins;
  console.log("  " + pad(arch[0],14) + pad(compScore("margherita").total.toFixed(2),8) +
    pad(Math.round(wins.local/60*100)+"%",9) + pad(Math.round(wins.global/60*100)+"%",9));
});
// COUNTS OF 60, not percents -- the first version compared 60 wins against "70" and failed a
// build that won every single time.
check("a day-one kitchen can lose the fair", rates["day one"].local < 33,
      Math.round(rates["day one"].local/60*100) + "% is a contest, not a coronation");
check("and can never win the World's Table", rates["day one"].global === 0);
check("development turns the fair winnable", rates["developed"].local >= 42,
      Math.round(rates["developed"].local/60*100) + "%");
check("the endgame build can win the global", rates["endgame"].global >= 15,
      Math.round(rates["endgame"].global/60*100) + "%");
check("but even that is not a coronation", rates["endgame"].global <= 54,
      Math.round(rates["endgame"].global/60*100) + "%");

// ------------------------------------------------------------------ 2. money and the ladder
console.log("");
console.log("THE FEE IS SPENT, THE PRIZE IS REAL, THE LADDER LATCHES");
developed(); goalsOf().stars = 0; G.cash = 10000;
var cLocal = COMPETITIONS[0];
check("outside the window the door is shut",
      (function(){ G.day = compNextOn(cLocal) - ENTRY_WINDOW - 20;
                   return !enterCompetition("local","margherita"); })(),
      "entries open " + ENTRY_WINDOW + " days out, no sooner");
G.day = compNextOn(cLocal) - 10;
var feeBefore = G.cash;
check("inside it, entering charges the fee",
      enterCompetition("local", "margherita") && G.cash === feeBefore - cLocal.fee,
      formatMoney(Math.round(G.cash)));
check("and the theme is announced at entry", !!G.comps.entry.theme && !!G.comps.entry.theme.label,
      "\u201c" + G.comps.entry.theme.label + "\u201d");
check("one entry at a time", !enterCompetition("local", "margherita"));
G.day = G.comps.entry.on;
var res = null; for(var t=0;t<40 && !(res && res.won);t++){
  res = resolveCompetition();
  if(!res || res.won) break;
  G.day = compNextOn(cLocal) - 10;
  enterCompetition("local", "margherita"); G.day = G.comps.entry.on;
}
check("a win eventually lands and pays", !!res && res.won && G.cash > feeBefore - cLocal.fee,
      res ? (res.won ? "won, " + formatMoney(Math.round(G.cash)) : "never won in 40 tries") : "no result");
check("the ladder latches the win", !!G.comps.won["local"], "day " + G.comps.won["local"]);
check("a win lifts the kitchen", (function(){
  var m = G.cooks[0].morale; return m == null || m > 0.5; })(), "pride is morale");
// A tier opens by winning the one before it, or by the stars of a group.
function tierOpens(i, won){
  const c = COMPETITIONS[i], was = G.comps.won; G.comps.won = won; G.day = compNextOn(c) - 10;
  const ok = !!enterCompetition(c.id, "margherita"); if(ok) G.comps.entry = null; G.comps.won = was; return ok;
}
G.comps.entry = null; G.cash += 100000;
check("no stars and nothing won: regional is shut", starsEarned() < 1 && !tierOpens(1, {}));
check("winning local opens regional", tierOpens(1, { local:1 }));
check("but not the one after it", starsEarned() < 2 && !tierOpens(2, { local:1 }));

// ------------------------------------------------- 2b. the basket is a reading test, not a coin
console.log("");
console.log("THE BASKET REWARDS READING THE PLATE  (mean score over 40 judgings each)");
function meanYours(mode){
  var sum = 0, n = 0;
  for(var i=0;i<40;i++){
    developed(i); goalsOf().stars = 4; G.cash = 80000;
    G.day = compNextOn(cLocal) - 10;
    enterCompetition("local", "margherita");
    G.day = G.comps.entry.on - 1;
    revealBasket();
    var e = G.comps.entry, fitIdx = -1, missIdx = -1;
    for(var b=0;b<e.basket.length;b++){
      if(basketFit(e.basket[b], e.dishId, e.theme)){ if(fitIdx<0) fitIdx = b; }
      else if(missIdx<0) missIdx = b;
    }
    if(mode === "fit") chooseBasket(fitIdx >= 0 ? fitIdx : 0);
    if(mode === "miss"){ if(missIdx < 0){ continue; } chooseBasket(missIdx); }
    // mode "none": walk past
    G.day = e.on;
    var r = resolveCompetition();
    if(r){ sum += r.yours; n++; }
  }
  return sum/Math.max(1,n);
}
var mFit = meanYours("fit"), mNone = meanYours("none"), mMiss = meanYours("miss");
console.log("  read it right " + mFit.toFixed(3) + "   walk past " + mNone.toFixed(3) +
            "   read it wrong " + mMiss.toFixed(3));
check("right beats timid beats wrong", mFit > mNone && mNone > mMiss);

// --------------------------------------------------------------------- 3. losses are legible
console.log("");
console.log("A LOSS NAMES THE WEAK LEG");
dayOne(); goalsOf().stars = 4; G.cash = 80000;
var lost = null;
for(var k=0;k<20 && !lost;k++){
  var rr = enterAndJudge("global");
  if(rr && !rr.won) lost = rr;
}
check("the verdict names a component", !!lost && !!lost.weakest, lost ? lost.weakest : "never lost?");
check("and shows the whole podium", !!lost && lost.podium.length === 5,
      lost ? lost.podium.map(function(x){return x.name;}).join(", ") : "");

console.log("");
console.log(fails === 0 ? "ALL CHECKS PASSED" : fails + " CHECK(S) FAILED");
