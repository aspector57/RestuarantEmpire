/*
 * THE WAY YOU LOSE.
 *
 * There was no way to lose at all. A six-year test ran the account to MINUS $242,866 and the game
 * carried on billing rent into a restaurant that had quietly shut months earlier. A win condition
 * without a lose condition is a scoreboard.
 *
 * Aaron's shape: "you get to below zero and you can take a loan and need to be able to pay it back in
 * a year... you can also sell restaurants if you have multiple, and then if you can't pay the loan
 * back after a year a pop up comes on the screen and says you're closing."
 *
 * The thing to get right is that going under is NOT instant death. You get a year, and a year is long
 * enough to turn a restaurant around or sell one — both of which the player already knows how to do.
 * So this checks all four endings: covered, survived, and the two ways it finishes.
 *
 *     python3 tools/headless.py tools/probe-closing.js
 */
function pad(s,n){ s=String(s); while(s.length<n) s+=" "; return s; }
var fails = 0;
function check(label, cond, detail){
  if(!cond) fails++;
  console.log("  " + pad(cond ? "PASS" : "FAIL",6) + pad(label,48) + (detail||""));
}
var sub = SITES.filter(function(s){return s.id==="suburban-high-street";})[0];

function open(seed){
  G = newGame(sub, seed || 0x8a215a04);
  fitOutOpening(CONCEPTS.filter(function(c){return c.id==="neighborhood-standard";})[0]);
}
function run(days){ for(var i=0;i<days;i++){ advance(1,false); if(isClosed()) return; } }

// ------------------------------------------------------- 1. a solvent restaurant is left alone
console.log("A SOLVENT RESTAURANT IS NEVER LENT TO");
open(); run(120);
check("no loan while the money holds", !G.loan, "cash " + formatMoney(Math.round(G.cash)));
check("and it is not closed", !isClosed());

// ------------------------------------------------------------ 2. the bank covers you, with terms
console.log("");
console.log("GOING UNDER IS COVERED, WITH A CLOCK ON IT");
open();
G.servers = [];                      // nobody on the floor: no covers, but rent still arrives
var tookOn = null;
for(var i=0;i<400 && !isClosed();i++){ advance(1,false); if(G.loan && tookOn===null) tookOn = G.day; }
check("a loan was taken when the account went under", tookOn !== null, "on day " + tookOn);
check("it is a real runway, not one month",
      G.loan ? G.loan.amount >= monthlyBurn()*2 : G.closed != null,
      G.loan ? formatMoney(G.loan.amount) + " against a monthly burn of " + formatMoney(Math.round(monthlyBurn())) : "already closed");

// --------------------------------------------------- 3. under a second time ends it there and then
console.log("");
console.log("THE BANK WILL NOT COVER YOU TWICE");
open();
G.servers = [];
run(700);
check("it closes", isClosed(), G.closed ? "day " + G.closed.day : "still running after 700 days");
check("and says which way it ended", !!G.closed && G.closed.twice === true,
      G.closed ? (G.closed.twice ? "went under again" : "the loan fell due") : "");
var wasDay = G.day;
advance(60, false);
check("a closed restaurant does not trade", G.day === wasDay,
      "advancing 60 days moved the clock " + (G.day - wasDay) + " days");

// ------------------------------------------------ 4. the deadline itself, with the money just short
console.log("");
console.log("THE DEADLINE, WHEN YOU ALMOST MADE IT");
open();
G.cash = -500;                       // tip it under so a loan is taken on the next tick
advance(1, false);
check("a loan exists to fall due", !!G.loan, G.loan ? formatMoney(G.loan.amount) + " due day " + G.loan.dueOn : "");
if(G.loan){
  // CLEARLY SHORT, not a dollar short. The knife-edge version depended on a single night's profit
  // being under $1 and started passing for the wrong reason once restaurants opened quieter and
  // traded differently. The claim being tested is "short on the deadline closes you", and half the
  // debt is unambiguously short.
  G.day = G.loan.dueOn - 1;
  G.cash = G.loan.owed * 0.5;
  advance(1, false);
  check("short on the deadline closes it", isClosed(), G.closed ? "owed " + formatMoney(G.closed.owed) : "survived");
  check("and it is NOT reported as going under twice", !!G.closed && !G.closed.twice);
}

// ----------------------------------------------------------- 5. and paying it off survives
console.log("");
console.log("PAYING IT OFF IS THE WAY OUT");
open();
G.cash = -500;
advance(1, false);
var owed = loanOwed();
function offersRepay(){ return advise().some(function(a){ return a.id === "loan" && a.repay; }); }
G.cash = owed + 100;                 // enough to clear it, nothing left for wages or rent
check("no advice to repay with nothing left over", !offersRepay());
G.cash = owed + cashReserve(2) + 1;  // traded your way back, with a cushion
check("the advice offers to repay", offersRepay(), "owed " + formatMoney(Math.round(owed)));
check("repaying clears it", repayLoan() && !G.loan, "cash now " + formatMoney(Math.round(G.cash)));
// STILL OPEN is the claim, not still debt-free. A quiet new restaurant can genuinely need the bank
// again inside three months, which is the economy working rather than the repayment failing.
run(90);
check("and the restaurant is still open", !isClosed(),
      "day " + G.day + ", cash " + formatMoney(Math.round(G.cash)) +
      (G.loan ? ", on the bank's books again" : ", owing nothing"));

// ------------------------------------------------------- 6. selling a restaurant is the other way out
console.log("");
console.log("SELLING ONE IS THE OTHER WAY OUT");
open();
check("nothing to sell with a single restaurant", !canSellSite(0),
      "a company cannot sell its only room");

console.log("");
console.log(fails === 0 ? "ALL CHECKS PASSED" : fails + " CHECK(S) FAILED");
