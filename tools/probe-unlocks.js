/*
 * WHAT OPENS UP, AND WHAT OPENS IT.
 *
 * THIS PROBE USED TO ASSERT THE OPPOSITE, and that is the point of keeping the history here. Its
 * first version pinned a star ladder that gated premium suppliers behind ★1 and the dear pitches
 * behind ★2, with a row that read "$500,000 in the bank and no deal". That was a straight violation
 * of Binding Principle 4 -- "expansion is capital-gated, not milestone-gated. No quest flags or
 * artificial unlocks: when the player can genuinely afford it, they can do it" -- and the probe was
 * holding it in place. A test can pin a bug as firmly as it pins a fix.
 *
 * Settled with Aaron on 2026-11-27: THE LADDER GATES NOTHING. It stays as the campaign spine and the
 * win condition. What opens up is earned in-world instead, on figures the player already reads:
 *
 *     SUPPLIERS  -> STANDING. A premium supplier protects who it sells to. No deadlock, because
 *                   mid-tier stock is ungated and settles around 0.73, past the 0.70 asked for.
 *     SITES      -> AWARENESS, deliberately not standing. Awareness is how many people have heard
 *                   of you and is earned by serving anybody at all; standing is what they think.
 *
 * THAT SECOND DISTINCTION IS THE MOST IMPORTANT THING THIS FILE CHECKS. Aaron's balance bar is "you
 * should be able to win with any concept anywhere if you run the restaurant properly." A
 * cheap-and-cheerful operator trades at a settled standing near 0.45 forever, so gating pitches on
 * standing would lock a legitimate concept out of expansion permanently. The last section proves it
 * does not.
 *
 * The gates live in the MODEL -- switchSupplier() and canOpenSite() -- not in the buttons, because a
 * lock that only lives in the UI is a lock the advisor's own action buttons walk straight through.
 *
 *     python3 tools/headless.py tools/probe-unlocks.js
 */
function pad(s,n){ s=String(s); while(s.length<n) s+=" "; return s; }
var fails = 0;
function check(label, cond, detail){
  if(!cond) fails++;
  console.log("  " + pad(cond ? "PASS" : "FAIL",6) + pad(label,54) + (detail||""));
}
var sub = SITES.filter(function(s){return s.id==="suburban-high-street";})[0];
var city = SITES.filter(function(s){return s.id==="city-center";})[0];
var premium = SUPPLIERS.filter(function(s){return s.id==="premium-harvest";})[0];

/* Unknown and unproven: the opening position of every game. */
function freshUnknown(){
  chosenChef="cook"; LAUNCH_SPEND=0; chosenHouse="";
  start(sub, "neighborhood-standard");
  G.cash = 500000;                 // money is NOT what is being tested in the first two sections
  G.rep.standing = 0.45;           // no strong opinion either way
  G.rep.word = 0;                  // nobody has heard of you
}

freshUnknown();

console.log("UNPROVEN AND UNKNOWN, MONEY IS NOT ENOUGH");
check("premium supplier refuses the account", !switchSupplier("premium-harvest"),
      "standing " + Math.round(bestStanding()*100) + ", wants " +
      Math.round(GATES.supplierStanding*100));
check("and the mid-tier is free to use", switchSupplier("valley-produce"),
      "switched to " + G.supplier);
check("the dear pitch will not lease to you", !canOpenSite(city),
      Math.round(bestKnown()*100) + "% known, wants " + Math.round(GATES.siteKnown*100) + "%");
check("openSite respects it too", openSite(city) === null,
      G.sites.length + " restaurant(s)");
check("the cheap pitch is money alone", siteUnlocked(sub), "suburban needs no name");

console.log("");
console.log("STARS OPEN NOTHING — the inverse of what this probe used to assert");
goalsOf().stars = 5;
check("five stars does not open the supplier", !switchSupplier("premium-harvest"),
      "★5 and still refused, because standing is what it asks for");
check("five stars does not open the pitch", !canOpenSite(city),
      "★5 and still no lease");
check("the ladder advertises no unlock it cannot deliver",
      STARS.every(function(s){ return s.unlocks === undefined && !!s.means; }),
      "all five rungs describe what they MEAN, not what they open");
goalsOf().stars = 0;

console.log("");
console.log("EARNING IT IN-WORLD IS WHAT OPENS THEM");
G.rep.standing = GATES.supplierStanding;
check("a standing of " + Math.round(GATES.supplierStanding*100) + " opens the supplier",
      switchSupplier("premium-harvest"), "now sourcing " + G.supplier);
check("but a name is a different thing — pitch still says no", !canOpenSite(city),
      Math.round(bestKnown()*100) + "% known");
G.rep.word = REP.mealsToBecomeKnown;
check("being known opens the dear pitch", canOpenSite(city),
      Math.round(bestKnown()*100) + "% known");
var opened = openSite(city);
check("and the lease goes through", !!opened && G.sites.length === 2,
      G.sites.length + " restaurants");

console.log("");
console.log("A CHEAP CONCEPT CAN STILL EXPAND — Aaron's balance bar, pinned");
/* The whole reason sites key on awareness and not standing. This operator is well known and
 * deliberately plainly regarded: busy, cheap, and nobody's idea of fine dining. It must still be
 * able to take on a dear pitch, or "win with any concept anywhere" is false by construction. */
freshUnknown();
G.rep.standing = 0.42;                  // settled where budget sourcing settles
G.rep.word = REP.mealsToBecomeKnown;    // and very well known for it
check("plainly regarded, but a household name", bestKnown() >= GATES.siteKnown,
      "standing " + Math.round(bestStanding()*100) + ", " +
      Math.round(bestKnown()*100) + "% known");
check("the dear pitch leases to them anyway", canOpenSite(city),
      "expansion is not gated on being well thought of");
check("and the premium supplier still will not", !supplierUnlocked(premium),
      "quality is judged on standing, which is correct");

console.log("");
console.log("THE LADDER IS STILL CLIMBABLE IN ORDER");
/* Nothing an objective needs may be locked behind a LATER star. This mattered a great deal when
 * stars gated suppliers and sites; it is now only the competition circuit, which still tiers. Kept
 * because the check is cheap and the deadlock it guards against is silent. */
var deps = { "comp-local":0, "comp-regional":1, "comp-state":2, "comp-national":3, "comp-global":4 };
var ok = true;
STARS.forEach(function(st){
  st.needs.forEach(function(id){
    var needsStar = deps[id] || 0;
    if(needsStar >= st.n){ ok = false;
      console.log("     DEADLOCK: ★" + st.n + " objective '" + id + "' needs ★" + needsStar); }
  });
});
check("no objective is locked behind its own star", ok);

console.log("");
console.log(fails === 0 ? "ALL CHECKS PASSED" : fails + " CHECK(S) FAILED");
