/*
 * A STAR THAT SAYS IT UNLOCKS SOMETHING MUST ACTUALLY UNLOCK IT.
 *
 * The audit Aaron asked for ("think deeply about all the logic") found supplierUnlocked and
 * siteUnlocked defined on the day the ladder was built and CALLED BY NOTHING. ★1 announced "the
 * better suppliers start returning your calls" while every supplier had been available from day one.
 * A progression that only measures is a trophy cabinet; one that lies is worse.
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
  console.log("  " + pad(cond ? "PASS" : "FAIL",6) + pad(label,52) + (detail||""));
}
var sub = SITES.filter(function(s){return s.id==="suburban-high-street";})[0];
var city = SITES.filter(function(s){return s.id==="city-center";})[0];

chosenChef="cook"; LAUNCH_SPEND=0; chosenHouse="";
start(sub, "neighborhood-standard");
G.cash = 500000;                                    // money is NOT the thing being tested

console.log("AT ZERO STARS, MONEY IS NOT ENOUGH");
check("premium supplier refuses the account", !switchSupplier("premium-harvest"),
      "still sourcing from " + G.supplier);
check("and the mid-tier is free to use", switchSupplier("valley-produce"),
      "switched to " + G.supplier);
check("the dear pitch will not lease to you", !canOpenSite(city),
      "$" + G.cash.toLocaleString() + " in the bank and no deal");
check("openSite respects it too", openSite(city) === null,
      G.sites.length + " restaurant(s)");

console.log("");
console.log("THE STARS OPEN WHAT THEY CLAIM TO");
goalsOf().stars = 1;
check("one star opens the suppliers", switchSupplier("premium-harvest"),
      "now sourcing " + G.supplier);
check("but not the dear pitches", !canOpenSite(city));
goalsOf().stars = 2;
check("two stars open the pitches", canOpenSite(city));
var opened = openSite(city);
check("and the lease goes through", !!opened && G.sites.length === 2,
      G.sites.length + " restaurants");

console.log("");
console.log("THE LADDER IS STILL CLIMBABLE IN ORDER");
// ★3 wants a second site; sites unlock at ★2; stars are earned strictly in order -- so the chain
// has no deadlock: nothing an objective needs is locked behind a LATER star.
var deps = { "second-site":2, "both-paying":2, "city-site":2, "three-sites":2, "food-4":1,
             // a competition at tier N is enterable from star N -- ★1's objective is tier 0, etc.
             "comp-local":0, "comp-regional":1, "comp-state":2, "comp-national":3, "comp-global":4 };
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
