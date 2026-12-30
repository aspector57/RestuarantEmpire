/*
 * THE FIRST WEEK, WHICH NOBODY HAD EVER LOOKED AT.
 *
 * Every probe and harness in this repo starts from a mid-game fixture: a stocked pantry, a known
 * name, thirty days of history. Aaron's first cold-open playthrough found in five days what none of
 * them could, because the defect only exists at the start:
 *
 *   His cash rose every single day -- 19,122 to 20,228 -- and the advisor told him his ingredients
 *   were eating 128% of revenue and his prime cost was 146%. Both numbers were false, and both were
 *   alarming enough to make a new player gut a perfectly good supplier.
 *
 * The cause is that food leaves the bank ON DELIVERY, so on day five G.ledger.food is almost
 * entirely the opening pantry -- a fortnight of stock weighed against five days of takings. Food
 * cost percentage means the cost of what you actually SERVED.
 *
 * So this plays the opening rather than assuming it, and asks the only question that matters: does
 * what the game TELLS a new player agree with what is happening to their money?
 *
 *     python3 tools/headless.py tools/probe-firstweek.js
 */
function pad(s,n){ s=String(s); while(s.length<n) s+=" "; return s; }
var fails = 0;
function check(label, cond, detail){
  if(!cond) fails++;
  console.log("  " + pad(cond ? "PASS" : "FAIL",6) + pad(label,50) + (detail||""));
}

// A GENUINE COLD OPEN: whatever newGame plus the concept gives a new player, and nothing else.
// No hand-placed stock, no seeded reputation, no fixture generosity.
var sub = SITES.filter(function(s){return s.id==="suburban-high-street";})[0];
G = newGame(sub, 0x8a30d92d);
var concept = CONCEPTS.filter(function(c){return c.id==="neighborhood-standard";})[0];
// THE REAL OPENING, not a hand-built approximation of it. A raw newGame has no seats, no kitchen and
// no pantry -- the setup flow builds all of that, which is precisely the stretch of the game no probe
// had ever executed. fitOutOpening() is what the player's first click actually runs.
fitOutOpening(concept);

console.log("DAY ZERO, AS A NEW PLAYER FINDS IT");
console.log("  cash " + formatMoney(G.cash) + "   seats " + G.seats + "   standing " +
            Math.round(G.rep.standing*100) + "/100   known " + Math.round(awareness()*100) + "%");
console.log("  menu " + [...G.onMenu].join(", "));
console.log("  pantry " + (Object.keys(G.pantry).length ? "stocked" : "EMPTY"));

var startCash = G.cash;
console.log("");
console.log("THE FIRST FIVE NIGHTS");
console.log("  " + pad("day",5)+pad("covers",8)+pad("revenue",10)+pad("kept",9)+pad("cash",11)+
            pad("ledger food",13)+"food served");
for(var i=0;i<5;i++){
  advance(1, false);
  var m = G.metrics[G.metrics.length-1];
  var tr = recentTrade(30);
  console.log("  " + pad(i,5) + pad(m.covers,8) + pad(formatMoney(m.revenue),10) + pad(formatMoney(m.profit),9) +
              pad(formatMoney(Math.round(G.cash)),11) + pad(formatMoney(Math.round(G.ledger.food)),13) +
              formatMoney(Math.round(tr.food)));
}

var tr = recentTrade(30);
console.log("");
console.log("WHAT THE BOOKS SAY AGAINST WHAT THE BANK SAYS");
console.log("  cash:            " + formatMoney(startCash) + "  ->  " + formatMoney(Math.round(G.cash)) +
            "   (" + (G.cash >= startCash ? "up" : "DOWN") + " " + formatMoney(Math.round(Math.abs(G.cash-startCash))) + ")");
console.log("  food BOUGHT:     " + formatMoney(Math.round(G.ledger.food)) + "  (cash out the door on deliveries)");
console.log("  food SERVED:     " + formatMoney(Math.round(tr.food)) + "  (the cost of the plates that went out)");
console.log("  revenue:         " + formatMoney(Math.round(tr.revenue)));
console.log("  food cost, the wrong way:  " + Math.round(G.ledger.food/tr.revenue*100) + "%");
console.log("  food cost, the right way:  " + Math.round(tr.food/tr.revenue*100) + "%");

// THE ACTUAL ASSERTION. A restaurant whose bank balance is rising must not be told it is dying.
var ids = advise().map(function(a){return a.id;});
console.log("");
console.log("WHAT THE ADVISOR SAYS ON DAY FIVE");
advise().forEach(function(a){ console.log("  [" + a.id + "] " + a.head); });
console.log("");
check("the restaurant is in fact making money", G.cash > startCash,
      formatMoney(Math.round(G.cash - startCash)) + " in five nights");
check("no false food-cost alarm", ids.indexOf("foodcost") < 0,
      ids.indexOf("foodcost") >= 0 ? "it is still crying wolf" : "quiet, correctly");
check("no false prime-cost alarm", ids.indexOf("prime") < 0,
      ids.indexOf("prime") >= 0 ? "it is still crying wolf" : "quiet, correctly");
check("served food cost is a believable number", tr.food/tr.revenue < 0.45,
      Math.round(tr.food/tr.revenue*100) + "% of revenue");

// And the ratio must still work once there IS enough trading to judge -- silencing it for a
// fortnight is only acceptable because it starts telling the truth afterwards.
for(var j=0;j<25;j++) advance(1, false);
var tr2 = recentTrade(30);
console.log("");
console.log("AND AFTER A MONTH, WHEN THE RATIO MEANS SOMETHING");
console.log("  food served " + Math.round(tr2.food/tr2.revenue*100) + "% of revenue over " +
            tr2.days + " trading days, prime " +
            Math.round((tr2.food+tr2.labor)/tr2.revenue*100) + "%");
check("the window has filled up", tr2.days >= 14, tr2.days + " trading days");
// COMPARED LIKE WITH LIKE, which it was not. The old version asked whether cash RISING matched
// trading being profitable, and once restaurants started opening quiet that stopped being true for
// a good reason: a new place can clear its food and wages every night and still lose cash, because
// rent and the running costs arrive once a month in a lump. Both facts are correct and they do not
// have to agree in sign. So the trailing window gets a prorated share of the monthly bills.
var monthlyBills = (G.ledger.rent + (G.ledger.running||0)) / Math.max(1, G.day/30);
var perDayBills = monthlyBills / 30;
var tradedNet = tr2.revenue - tr2.food - tr2.labor - perDayBills*tr2.days;
check("and the books agree with the bank", (G.cash > startCash) === (tradedNet > 0),
      "cash " + (G.cash > startCash ? "up" : "down") + ", trading after a share of the monthly bills " +
      (tradedNet > 0 ? "profitable" : "loss-making") + " (" + formatMoney(Math.round(tradedNet)) + " over " +
      tr2.days + " days)");

// The CSV had an object in it for the third time running.
console.log("");
console.log("THE TRANSCRIPT IS MACHINE-READABLE");
var lines = fullTranscript().split("\n");
var hdr = null, rows = [];
for(var k=0;k<lines.length;k++){
  if(lines[k].indexOf("day,site,covers") === 0){ hdr = lines[k].split(",");
    for(var q=k+1;q<lines.length && lines[q].indexOf(",") > 0;q++) rows.push(lines[q].split(","));
    break; }
}
check("the CSV has a header", !!hdr, hdr ? hdr.length + " columns" : "not found");
check("no [object Object] anywhere", lines.every(function(l){ return l.indexOf("[object Object]") < 0; }));
check("every row has the same width as the header",
      !!hdr && rows.every(function(r){ return r.length === hdr.length; }),
      hdr ? "rows: " + new Set(rows.map(function(r){return r.length;})).size + " distinct width(s)" : "");
check("the scorecard is in there as real columns",
      !!hdr && hdr.indexOf("ax_food") >= 0 && hdr.indexOf("ax_service") >= 0,
      hdr ? hdr.filter(function(c){return c.indexOf("ax_")===0;}).join(", ") : "");

console.log("");
console.log(fails === 0 ? "ALL CHECKS PASSED" : fails + " CHECK(S) FAILED");
