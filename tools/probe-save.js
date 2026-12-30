/*
 * A RELOADED RUN MUST BE THE SAME RUN.
 *
 * There was no save at all: closing the tab lost the restaurant. For a game paced in real time over
 * several sittings that is not a missing feature, it is a reason not to play.
 *
 * The claim worth testing is not "it loads" -- it is that reloading changes NOTHING. Save on day 60,
 * reload, and the next hundred nights have to be the nights the tab would have produced had it
 * stayed open. If they are not, the seed in the header is a lie, every transcript Aaron sends back
 * becomes unreproducible, and the drift is invisible.
 *
 * Three things do not survive JSON and each one corrupts a run silently rather than loudly:
 *   `onMenu` is a Set, which stringifies to {} -- an empty card, every dish gone.
 *   `rand` is a closure over the generator's state.
 *   The site fields are PROXIED off G.sites[G.active], so they enumerate on G and get written twice.
 *
 *     python3 tools/headless.py tools/probe-save.js
 */
function pad(s,n){ s=String(s); while(s.length<n) s+=" "; return s; }
var fails = 0;
function check(label, cond, detail){
  if(!cond) fails++;
  console.log("  " + pad(cond ? "PASS" : "FAIL",6) + pad(label,50) + (detail||""));
}

// INSTALLED UNCONDITIONALLY. The headless harness already defines a `localStorage` -- part of the
// DOM stub that swallows everything -- so a `typeof === "undefined"` guard never fired, setItem was a
// no-op that still returned successfully, and the first run of this reported "it saved" followed by
// "no save detected". A stub that accepts writes and forgets them is worse than no stub.
{
  var __store = {};
  globalThis.localStorage = {
    getItem: function(k){ return Object.prototype.hasOwnProperty.call(__store,k) ? __store[k] : null; },
    setItem: function(k,v){ __store[k] = String(v); },
    removeItem: function(k){ delete __store[k]; }
  };
}

var sub = SITES.filter(function(s){return s.id==="suburban-high-street";})[0];
function open(){
  chosenChef="cook"; LAUNCH_SPEND=0;
  G = newGame(sub, 0x8a215a04);
  fitOutOpening(CONCEPTS.filter(function(c){return c.id==="neighborhood-standard";})[0]);
}
// Everything a night is, as one string, so a single cent anywhere shows up.
function fingerprint(){
  var m = G.metrics.slice(-40).map(function(x){
    return [x.day,x.covers,Math.round(x.revenue*100),Math.round(x.food*100),x.walkouts,
            x.noTable,x.sat,x.standing,JSON.stringify(x.axes||null)].join(",");
  }).join("|");
  return [Math.round(G.cash*100), G.day, Math.round(G.rep.standing*1e6),
          Math.round(G.rep.word||0), G.seats, G.cooks.length, G.servers.length,
          [...G.onMenu].sort().join("+"), goalsOf().stars, m].join("##");
}

// ------------------------------------------------- 1. the shape survives the round trip
console.log("THE SHAPE SURVIVES A ROUND TRIP");
open();
for(var i=0;i<60;i++) advance(1,false);
var menuBefore = [...G.onMenu].sort().join("+");
var cashBefore = G.cash, dayBefore = G.day, standingBefore = G.rep.standing;
check("it saved", saveGame());
check("and a save is detected", hasSave());
G = null;
check("it loaded", loadGame());
check("the card is still a Set with dishes on it",
      G.onMenu instanceof Set && [...G.onMenu].sort().join("+") === menuBefore,
      [...G.onMenu].sort().join(", "));
check("the money is to the cent", G.cash === cashBefore, formatMoney(Math.round(G.cash)));
check("the day is right", G.day === dayBefore, "day " + G.day);
check("standing survived", Math.abs(G.rep.standing - standingBefore) < 1e-12);
check("the site fields are bound again, not plain copies",
      typeof Object.getOwnPropertyDescriptor(G, "seats").get === "function",
      "reading G.seats goes through the proxy");

// ----------------------------------------- 2. AND THE FUTURE IS IDENTICAL, which is the real claim
console.log("");
console.log("A RELOADED RUN PLAYS OUT IDENTICALLY");
// THE SAVE BLOB IS CAPTURED, not left sitting in the store -- because advance() AUTOSAVES, so every
// night overwrites it. The first version of this trusted the store to still hold day 60 and found the
// reloaded run on day 110 instead of 160: the ten nights of the second game had clobbered it. The
// autosave is right; the test was reading a moving target.
open();
for(var i=0;i<60;i++) advance(1,false);
saveGame();
var snapshot = localStorage.getItem(SAVE_KEY);
for(var i=0;i<100;i++) advance(1,false);        // straight through, tab never closed
var uninterrupted = fingerprint();

open();                                          // a different game, to be sure nothing lingers
for(var i=0;i<10;i++) advance(1,false);
localStorage.setItem(SAVE_KEY, snapshot);        // the tab is closed and reopened on day 60
loadGame();
for(var i=0;i<100;i++) advance(1,false);
var reloaded = fingerprint();

check("the next hundred nights match to the cent", reloaded === uninterrupted,
      reloaded === uninterrupted ? "identical" : "DIVERGED");
if(reloaded !== uninterrupted){
  var a = uninterrupted.split("##"), b = reloaded.split("##");
  for(var k=0;k<a.length;k++) if(a[k] !== b[k])
    console.log("     field " + k + ":\n       straight through: " + a[k].slice(0,120) +
                "\n       after reload:     " + b[k].slice(0,120));
}

// ------------------------------------------------------- 3. the awkward states round trip too
console.log("");
console.log("THE AWKWARD STATES SURVIVE AS WELL");
open();
G.cash = -500; advance(1,false);                 // on the bank's books
setDevelopment("margherita", 1800);
for(var i=0;i<90;i++) advance(1,false);
var owed = loanOwed(), lvl = refineLevel("margherita"), stars = goalsOf().stars;
var dev = rndState().progress["margherita"];
saveGame(); var snap3 = localStorage.getItem(SAVE_KEY);
G = null; localStorage.setItem(SAVE_KEY, snap3); loadGame();
check("a loan survives", !!G.loan && Math.abs(loanOwed() - owed) < 0.01,
      "owes " + formatMoney(Math.round(loanOwed())) + ", due day " + (G.loan ? G.loan.dueOn : "?"));
check("development survives", refineLevel("margherita") === lvl &&
      rndState().progress["margherita"] === dev,
      "level " + refineLevel("margherita") + ", " + formatMoney(dev) + " spent");
check("stars survive", goalsOf().stars === stars, goalsOf().stars + " star(s)");
// Trades on unless it legitimately closed -- and this fixture forces a loan on day one AND funds a
// development budget on a quiet restaurant, so closing is the honest outcome rather than a failure to
// resume. The claim is that the reload did not BREAK it, either way.
check("and the reload left it in a working state", (function(){
  var before = G.day;
  advance(5,false);
  return isClosed() ? G.day === before : G.day > before;
})(), isClosed() ? "closed on day " + G.closed.day + ", correctly not trading"
                 : "still trading, day " + G.day);

// ------------------------------------------------------------------- 4. a closed game stays closed
console.log("");
console.log("A CLOSED RESTAURANT IS STILL CLOSED AFTER A RELOAD");
open();
G.servers = [];
for(var i=0;i<700 && !isClosed();i++) advance(1,false);
check("it closed", isClosed(), G.closed ? "day " + G.closed.day : "never closed");
if(isClosed()){
  var closedOn = G.closed.day;
  saveGame(); var snap4 = localStorage.getItem(SAVE_KEY);
  G = null; localStorage.setItem(SAVE_KEY, snap4); loadGame();
  check("still closed", isClosed() && G.closed.day === closedOn, "closed day " + G.closed.day);
  var d = G.day; advance(30,false);
  check("and still does not trade", G.day === d, "advancing 30 days moved it " + (G.day-d));
}

console.log("");
console.log(fails === 0 ? "ALL CHECKS PASSED" : fails + " CHECK(S) FAILED");
