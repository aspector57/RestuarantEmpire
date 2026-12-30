/*
 * THE GUEST'S ASK — a rare parcel, a bar, and an ingredient you could not buy.
 *
 * Aaron: "a customer can say, hey I really want you to try to make something with this ingredient,
 * and maybe if you make something that is over 4 stars, you unlock that ingredient or dish? this
 * should be rare and only for some premium ingredients."
 *
 * The four things that could each have made it bad, and are each checked below:
 *
 *   1. SCORED ON THE FOOD AXIS, not the blended five stars. A dish's overall score is dragged down
 *      by a dear price or a shabby room, so a guest could hand you a truffle, you could cook it
 *      beautifully, and you would fail because the pizza is priced high. The last section prices a
 *      dish absurdly and proves it still wins.
 *   2. A WINDOW, not a single night, and an expired ask is not lost forever.
 *   3. ONLY ASKS ABOUT A DISH ON THE CARD AND SELLING, or it is dead content.
 *   4. ITS OWN RNG STREAM. This build runs everything off one `G.rand`; a draw added here would
 *      shift every arrival after it and rewrite every seeded probe in the project.
 *
 *     python3 tools/headless.py tools/probe-secrets.js
 */
function pad(s,n){ s=String(s); while(s.length<n) s+=" "; return s; }
var fails = 0;
function check(label, cond, detail){
  if(!cond) fails++;
  console.log("  " + pad(cond ? "PASS" : "FAIL",6) + pad(label,56) + (detail||""));
}
var sub = SITES.filter(function(s){return s.id==="suburban-high-street";})[0];
var SEED = 20240802;

/* A kitchen good enough to clear four stars on the food: best stock, skilled brigade, enough oven
 * to actually send the plates. Seeded explicitly -- start() takes its seed from Date.now(). */
function strongKitchen(){
  chosenChef="cook"; LAUNCH_SPEND=0; chosenHouse="";
  G = newGame(sub, SEED);
  G.concept = "neighborhood-standard";
  fitOutOpening(conceptById("neighborhood-standard"));
  G.cash = 400000;
  G.supplier = "premium-harvest";
  G.rep.standing = 0.8;
  G.seats = 40;
  G.fittings = [{id:"t", name:"Tables", seats:40, comfort:0.8}];
  G.cooks = [];
  for(var i=0;i<4;i++)
    G.cooks.push({id:"c"+i,name:"C",role:"cook",wage:30,skill:0.95,claim:0.95,potential:0.95});
  G.servers = [];
  for(var j=0;j<3;j++)
    G.servers.push({id:"s"+j,name:"S",role:"server",wage:14,skill:0.9,claim:0.9,potential:0.9});
  var oven = EQUIPMENT.filter(function(e){ return e.id === "oven-secondhand"; })[0];
  G.stations.oven = [{id:oven.id,speed:oven.speed,foot:oven.foot,capacity:0},
                     {id:oven.id,speed:oven.speed,foot:oven.foot,capacity:0},
                     {id:oven.id,speed:oven.speed,foot:oven.foot,capacity:0}];
  advance(10, false);                    // trade, so the margherita has a sales history
}

console.log("THE STREAM IS SEPARATE, which is why adding this changed no measurement");
strongKitchen();
check("there is a second generator", typeof G.randAsks === "function");
check("it is not the main one", G.randAsks !== G.rand);
var before = G.rand.state();
for(var k=0;k<50;k++) G.randAsks();
check("drawing from it does not move the main stream", G.rand.state() === before,
      "50 draws, main stream unmoved");

console.log("");
console.log("AN ASK ONLY COMES FOR A DISH YOU ACTUALLY SERVE AND SELL");
var marg = dishFoodStars("margherita");
check("the margherita is selling", marg.covers >= SECRET_MIN_COVERS,
      marg.covers + " sold, food " + (marg.stars == null ? "—" : marg.stars.toFixed(1)) + " stars");
var askable = askableSecrets().map(function(s){ return s.id; });
check("so it is askable", askable.indexOf("truffled-pizza") >= 0, askable.join(", ") || "none");
check("the benedict is not — it is not on this card",
      askable.indexOf("truffled-eggs") < 0,
      "no benedict sales, so no ask about it");

console.log("");
console.log("CLEARING THE BAR WINS IT");
secretsOf().pending = { id:"truffled-pizza", dish:"margherita", askedOn:G.day,
                        until:G.day + SECRET_WINDOW };
check("it is not on the dish before it is won",
      extrasFor("margherita").filter(function(x){return x.id==="truffled-pizza";}).length === 0,
      extrasFor("margherita").length + " things can go on it");
advance(1, false);
check("a kitchen at " + marg.stars.toFixed(1) + " stars wins the ask", secretOwned("truffled-pizza"),
      "won on day " + secretsOf().owned["truffled-pizza"]);
check("and it joins what can go on the dish",
      extrasFor("margherita").filter(function(x){return x.id==="truffled-pizza";}).length === 1,
      extrasFor("margherita").length + " things can go on it now");
check("the won ask is cleared", !secretsOf().pending || secretsOf().pending.id !== "truffled-pizza");

console.log("");
console.log("A WEAK KITCHEN DOES NOT, AND THE WINDOW CLOSES WITHOUT LOSING IT");
chosenChef="cook"; LAUNCH_SPEND=0; chosenHouse="";
G = newGame(sub, SEED);
G.concept = "neighborhood-standard";
fitOutOpening(conceptById("neighborhood-standard"));
G.cash = 400000;
G.supplier = "budget-wholesale";                       // the cheapest stock there is
G.cooks = [{id:"c0",name:"C",role:"cook",wage:11,skill:0.12,claim:0.12,potential:0.12}];
G.seats = 40;
G.fittings = [{id:"t", name:"Tables", seats:40, comfort:0.5}];
advance(10, false);
var weak = dishFoodStars("margherita");
check("budget stock and a poor cook score below the bar",
      weak.stars != null && weak.stars < SECRET_FOOD_BAR,
      (weak.stars == null ? "—" : weak.stars.toFixed(1)) + " stars on the food, bar is " + SECRET_FOOD_BAR);
secretsOf().pending = { id:"truffled-pizza", dish:"margherita", askedOn:G.day,
                        until:G.day + SECRET_WINDOW };
advance(SECRET_WINDOW + 1, false);
check("the window closes", secretsOf().pending === null);
check("and it was not won", !secretOwned("truffled-pizza"));
check("the expiry is recorded", secretsOf().expired["truffled-pizza"] != null,
      "expired on day " + secretsOf().expired["truffled-pizza"] +
      (isClosed() ? " (and this restaurant has since closed)" : ""));

/* EXPIRY MUST NOT BLACKLIST IT. Asserting that directly on the failed restaurant was wrong -- that
 * kitchen is barely trading, and by the end of a month of it the dish is not selling enough to be
 * asked about at all, so the check was failing on the fixture's health rather than on the rule. The
 * rule is "an expired ask can come round again", so it is tested by carrying the expiry record onto
 * a kitchen that IS selling the dish. */
var carried = secretsOf().expired;
strongKitchen();
secretsOf().expired = carried;
check("but it is not gone forever — it can be asked again",
      askableSecrets().filter(function(s){ return s.id === "truffled-pizza"; }).length === 1,
      "a previously expired ask is askable again where the dish sells");

console.log("");
console.log("THE BAR IS THE FOOD, NOT THE BLENDED STARS — the decision that matters most");
/* A dish priced absurdly scores terribly overall: `ratingFor` drags the total down through `value`,
 * and a value score under the walk-away threshold overrides a healthy total outright. If the ask
 * read the blended number, cooking beautifully and charging a lot would fail the challenge for a
 * reason that has nothing to do with the cooking. */
strongKitchen();
var r = RECIPES.filter(function(x){ return x.id === "margherita"; })[0];
G.prices["margherita"] = r.base * 4;                   // four times what it is designed to sell for
var dear = ratingFor(r);
check("the dish now scores badly overall", dear.stars < SECRET_FOOD_BAR,
      dear.stars.toFixed(1) + " stars blended, verdict: " + dear.verdict);
check("but the FOOD axis is untouched by the price", dear.food * 5 >= SECRET_FOOD_BAR,
      (dear.food*5).toFixed(1) + " stars on the food");
secretsOf().pending = { id:"truffled-pizza", dish:"margherita", askedOn:G.day,
                        until:G.day + SECRET_WINDOW };
advance(1, false);
check("so the ask is still won", secretOwned("truffled-pizza"),
      "judged on the cooking, which is what was asked about");

console.log("");
console.log("IT SURVIVES A RELOAD");
strongKitchen();
secretsOf().owned["parmesan-crust"] = 7;
var asksBefore = G.randAsks.state();
saveGame();
loadGame();
check("a won ingredient survives", secretOwned("parmesan-crust"),
      "won on day " + secretsOf().owned["parmesan-crust"]);
check("and it is on the focaccia after the reload",
      extrasFor("house-focaccia").filter(function(x){return x.id==="parmesan-crust";}).length === 1);
check("the asks stream survives too", G.randAsks.state() === asksBefore,
      "or the seed in the header would stop describing the run");

console.log("");
console.log(fails === 0 ? "ALL CHECKS PASSED" : fails + " CHECK(S) FAILED");
