/*
 * CAN A PLAYER WHO IS TRYING ACTUALLY LOSE?
 *
 * probe-canyoulose.js asks whether SABOTAGE hurts: fire everyone, gut the kitchen, lie about the
 * stock. probe-closing.js proves the closing machinery works, but it gets there by deleting every
 * server, which is not play. Neither answers Aaron's question, which is the one that matters:
 *
 *     "is it possible to not make money yet? we had that situation where everything you did made
 *      money no matter what"
 *
 * So every row below is a PLAUSIBLE mistake made from a cold open -- the kind of thing a real player
 * does on purpose, believing it is the right move. Overhire because the advisor used to say so. Buy
 * the best ingredients without charging for them. Spend the opening cash on the big oven. Open a
 * second restaurant before the first one can carry it. None of these is self-destruction; all of them
 * are wrong.
 *
 * A game where none of these loses money is the game Aaron is describing, and it is not a game.
 *
 *     python3 tools/headless.py tools/probe-canyoulose2.js
 */
function pad(s,n){ s=String(s); while(s.length<n) s+=" "; return s; }
var sub = SITES.filter(function(s){return s.id==="suburban-high-street";})[0];
var concept = CONCEPTS.filter(function(c){return c.id==="neighborhood-standard";})[0];

function open(){
  G = newGame(sub, 0x8a215a04);
  fitOutOpening(concept);
}
function hire(role, skill, n){
  for(var i=0;i<n;i++){
    var wage = role === "cook" ? HIRE.cookFloor + skill*HIRE.cookPremium
                               : HIRE.serverFloor + skill*HIRE.serverPremium;
    (role === "cook" ? G.cooks : G.servers).push({
      id: role+G.day+"_"+i, name:"X", role:role, wage:wage, skill:skill, claim:skill, potential:0.9 });
  }
}
// A YEAR, and the staff are kept at the level the player chose -- otherwise this measures attrition
// rather than the decision, which is the trap written at the top of probe-canyoulose.js.
function play(days, want){
  var lowest = G.cash;
  for(var i=0;i<days;i++){
    advance(1, false);
    if(G.cash < lowest) lowest = G.cash;
    if(isClosed()) break;
    if(G.day % 30 === 0){
      while(G.cooks.length < want.cooks) hire("cook", 0.55, 1);
      while(G.servers.length < want.servers) hire("server", 0.6, 1);
    }
  }
  return lowest;
}

var cases = [
  ["nothing at all — just open and wait", function(){ return { cooks:1, servers:1 }; }],

  ["staff up like the old advice said", function(){
    hire("cook", 0.55, 1); hire("server", 0.6, 1);
    return { cooks:2, servers:2 };
  }],

  ["buy the best stock, keep the same prices", function(){
    G.supplier = "premium-harvest";
    return { cooks:1, servers:1 };
  }],

  ["spend the opening cash on the big oven", function(){
    var h = EQUIPMENT.filter(function(e){return e.id==="oven-hearth";})[0];
    buyEquipSilent("oven-hearth"); buyEquipSilent("oven-hearth");
    return { cooks:1, servers:1 };
  }],

  ["fill the room with seats you cannot work", function(){
    var f = FURNITURE.filter(function(x){return x.id==="standard";})[0];
    for(var k=0;k<4;k++){ G.seats += 10; G.seatSpend += f.foot*10; G.cash -= f.perSeat*10;
      G.fittings.push({seats:10, comfort:f.comfort, installedOn:G.day}); }
    return { cooks:1, servers:1 };
  }],

  ["price it like somewhere famous", function(){
    RECIPES.forEach(function(r){ if(G.onMenu.has(r.id)) G.prices[r.id] = r.base*2.2; });
    return { cooks:1, servers:1 };
  }],

  ["everything at once, confidently", function(){
    G.supplier = "premium-harvest";
    hire("cook", 0.55, 1); hire("server", 0.6, 1);
    buyEquipSilent("oven-hearth");
    var f = FURNITURE.filter(function(x){return x.id==="walnut";})[0];
    for(var k=0;k<2;k++){ G.seats += 10; G.seatSpend += f.foot*10; G.cash -= f.perSeat*10;
      G.fittings.push({seats:10, comfort:f.comfort, installedOn:G.day}); }
    return { cooks:2, servers:2 };
  }]
];

console.log("ONE YEAR FROM A COLD OPEN, each row a mistake a real player makes on purpose");
console.log("  " + pad("what you did",42)+pad("cash after",13)+pad("lowest point",14)+
            pad("loan?",8)+pad("covers",8)+"outcome");

var lost = 0;
cases.forEach(function(c){
  open();
  var want = c[1]();
  var low = play(360, want);
  var m = G.metrics.slice(-30);
  var cov = m.length ? m.reduce(function(a,x){return a+x.covers;},0)/m.length : 0;
  var outcome = isClosed() ? "CLOSED day " + G.closed.day
              : G.loan ? "owes " + formatMoney(Math.round(loanOwed()))
              : "survived";
  if(isClosed() || G.loan) lost++;
  console.log("  " + pad(c[0],42) + pad(formatMoney(Math.round(G.cash)),13) +
    pad(formatMoney(Math.round(low)),14) + pad(G.loan||isClosed() ? "yes" : "—",8) +
    pad(cov.toFixed(0),8) + outcome);
});

console.log("");
console.log("  " + lost + " of " + cases.length + " plausible mistakes cost real money.");
console.log(lost >= 3
  ? "  A player who gets it wrong can lose. That is the answer Aaron was asking for."
  : "  STILL TOO FORGIVING: most wrong decisions are survivable, which is the old problem.");
