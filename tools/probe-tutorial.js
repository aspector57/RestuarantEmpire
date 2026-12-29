/*
 * THE FIRST FOUR THINGS A NEW PLAYER DOES.
 *
 * Aaron: "a tutorial where it teaches you how to like make a dish and add something to the
 * menu and adjust prices... and all of that type of stuff... how to hire your first staff."
 *
 * The claim worth testing is not "the banner shows text" -- the DOM is a swallowing stub in this
 * harness, so nothing written to innerHTML can be read back, and testing prose would test
 * nothing. The claim is that each step genuinely detects the REAL action, in order, from a
 * fresh game exactly the way start() builds one, and that skipping genuinely stops it -- not
 * that a scripted click was simulated.
 *
 *     python3 tools/headless.py tools/probe-tutorial.js
 */
function pad(s,n){ s=String(s); while(s.length<n) s+=" "; return s; }
var fails = 0;
function check(label, cond, detail){
  if(!cond) fails++;
  console.log("  " + pad(cond ? "PASS" : "FAIL",6) + pad(label,54) + (detail||""));
}
var sub = SITES.filter(function(s){return s.id==="suburban-high-street";})[0];

function fresh(){
  chosenChef="cook"; chosenName=""; chosenHouse=""; LAUNCH_SPEND=0;
  start(sub);     // THE REAL ENTRY POINT -- not newGame()+fitOutOpening() built by hand. The
                  // probe that built its own fixtures missed openSite() shipping a bare shell
                  // for exactly this reason; start() is the one function tutorialStart() is
                  // wired into, and anything that skips it is not testing the real game.
}

console.log("A FRESH GAME TURNS THE TUTORIAL ON, AND NOTHING ELSE DOES");
fresh();
check("tutorial is active the moment the restaurant opens", !!(G.tutorial && G.tutorial.active));
check("it starts on step one", G.tutorial.step === 0);
check("and steers to the menu tab", TAB === "menu");

var sub2 = SITES.filter(function(s){return s.id==="suburban-high-street";})[0];
chosenChef="cook"; chosenName=""; chosenHouse=""; LAUNCH_SPEND=0;
G = newGame(sub2, 0x7e57);
fitOutOpening();
check("a restaurant built by hand (no start()) never gets one", !G.tutorial,
      "no lazy default -- an old save must not grow a banner it never earned");

console.log("");
console.log("STEP 1: PUT A SECOND DISH ON THE CARD");
fresh();
var before = G.onMenu.size;
var extra = RECIPES.filter(function(r){ return !G.onMenu.has(r.id); })[0];
G.onMenu.add(extra.id);
render();
check("adding one is noticed", G.onMenu.size > before, G.onMenu.size + " dishes now");
check("and the tutorial moves to pricing", G.tutorial.step === 1 && TAB === "menu");

console.log("");
console.log("STEP 2: MOVE A PRICE");
var priceId = [...G.onMenu][0];
G.prices[priceId] = G.prices[priceId] + 1;
render();
check("a price change is noticed", G.tutorial.step === 2, "now step " + (G.tutorial ? G.tutorial.step : "?"));
check("and the tutorial sends you to open up", TAB === "service");

console.log("");
console.log("STEP 3: OPEN THE DOORS, BEFORE SPENDING ON STAFF");
advance(1, false);
render();
check("a day passing moves on to the staffing question", G.tutorial.step === 3 && TAB === "team");

console.log("");
console.log("STEP 4: HIRE, OR DO NOT");
advance(1, false);
render();
check("opening again without hiring finishes it", G.tutorial.active === false, "day " + G.day);

fresh();
G.onMenu.add(RECIPES.filter(function(r){ return !G.onMenu.has(r.id); })[0].id); render();
G.prices[[...G.onMenu][0]] += 1; render();
advance(1, false); render();
var cand = G.applicants[0];
(cand.role === "cook" ? G.cooks : G.servers).push(cand);
render();
check("hiring finishes it too", G.tutorial.active === false);

console.log("");
console.log("LETTING GO OF SOMEBODY DOES NOT UN-COMPLETE A STEP ALREADY PASSED");
fresh();
G.onMenu.add(RECIPES.filter(function(r){ return !G.onMenu.has(r.id); })[0].id);
render();                                       // step 0 done, now on pricing
var hadStep = G.tutorial.step;
G.onMenu.delete([...G.onMenu][0]);              // take something back OFF -- should not reopen step 0
render();
check("the step does not regress", G.tutorial.step === hadStep, "still on step " + G.tutorial.step);

console.log("");
console.log("SKIPPING STOPS IT DEAD, AT ANY STEP");
fresh();
tutorialSkip();
render();
check("skip turns it off immediately", G.tutorial.active === false);
check("and it does not come back on its own", (function(){
  render(); render();
  return G.tutorial.active === false;
})(), "stayed off across renders");

console.log("");
console.log("IT SURVIVES A SAVE AND RELOAD MID-TUTORIAL");
(function(){
  var __store = {};
  globalThis.localStorage = {
    getItem: function(k){ return Object.prototype.hasOwnProperty.call(__store,k) ? __store[k] : null; },
    setItem: function(k,v){ __store[k] = String(v); },
    removeItem: function(k){ delete __store[k]; }
  };
})();
fresh();
G.onMenu.add(RECIPES.filter(function(r){ return !G.onMenu.has(r.id); })[0].id);
render();
var stepBefore = G.tutorial.step;
check("it saved", saveGame());
G = null;
check("it loaded", loadGame());
check("mid-tutorial state round-trips", !!G.tutorial && G.tutorial.step === stepBefore,
      "step " + (G.tutorial ? G.tutorial.step : "?"));

console.log("");
console.log(fails === 0 ? "ALL CHECKS PASSED" : fails + " CHECK(S) FAILED");
