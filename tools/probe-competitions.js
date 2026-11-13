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

function open(){
  chosenChef="cook"; LAUNCH_SPEND=0; chosenHouse="";
  start(sub, "neighborhood-standard");
  G.rep.floor=0.6; G.rep.word=20000; G.rep.standing=0.65;
}
/* Build archetypes, worst to best, so the score ordering can be asserted. */
function dayOne(){ open(); }
function developed(){
  open();
  rndState().level["margherita"] = 2;
  var h = EQUIPMENT.filter(function(e){return e.id==="oven-hearth";})[0];
  G.stations["oven"] = [{id:h.id,speed:h.speed,foot:h.foot,capacity:0,holds:h.holds}];
}
function endgame(){
  open();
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
[["day one", dayOne], ["developed", developed], ["endgame", endgame]].forEach(function(arch){
  var wins = { local:0, global:0 };
  ["local","global"].forEach(function(tier){
    for(var i=0;i<60;i++){
      arch[1]();
      goalsOf().stars = 4;                           // gate open; skill under test, not stars
      G.cash = 50000;
      var c = COMPETITIONS.filter(function(x){return x.id===tier;})[0];
      enterCompetition(tier, "margherita");
      G.day = G.comps.entry.on;                      // straight to judgement day
      var r = resolveCompetition();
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
var feeBefore = G.cash;
check("entering charges the fee", enterCompetition("local", "margherita") && G.cash === feeBefore - 400,
      money(Math.round(G.cash)));
check("one entry at a time", !enterCompetition("local", "margherita"));
G.day = G.comps.entry.on;
var res = null; for(var t=0;t<40 && !(res && res.won);t++){
  res = resolveCompetition();
  if(!res || res.won) break;
  enterCompetition("local", "margherita"); G.day = G.comps.entry.on;
}
check("a win eventually lands and pays", !!res && res.won && G.cash > feeBefore - 400,
      res ? (res.won ? "won, " + money(Math.round(G.cash)) : "never won in 40 tries") : "no result");
check("the ladder latches the win", !!G.comps.won["local"], "day " + G.comps.won["local"]);
check("regional stays shut at zero stars", !enterCompetition("regional", "margherita"));

// --------------------------------------------------------------------- 3. losses are legible
console.log("");
console.log("A LOSS NAMES THE WEAK LEG");
dayOne(); goalsOf().stars = 4; G.cash = 50000;
var lost = null;
for(var k=0;k<20 && !lost;k++){
  enterCompetition("global", "margherita");
  G.day = G.comps.entry.on;
  var rr = resolveCompetition();
  if(rr && !rr.won) lost = rr;
}
check("the verdict names a component", !!lost && !!lost.weakest, lost ? lost.weakest : "never lost?");
check("and shows the whole podium", !!lost && lost.podium.length === 5,
      lost ? lost.podium.map(function(x){return x.name;}).join(", ") : "");

console.log("");
console.log(fails === 0 ? "ALL CHECKS PASSED" : fails + " CHECK(S) FAILED");
