// The stops a jump makes, driven through advance(days, true) as the day buttons drive it.
let fails = 0;
const check = (what, ok, detail) => { if(!ok) fails++; print(`  ${ok ? "PASS" : "FAIL"}  ${what}  ${detail || ""}`); };
function open(){
  chosenChef = "cook"; LAUNCH_SPEND = 0;
  G = newGame(SITES.find(s => s.id === "suburban-high-street"), 7);
  fitOutOpening(CONCEPTS.find(c => c.id === "neighborhood-standard"));
  G.cash = 100000;
  G.day = 40;                 // inside the entry window for the first fair
}
/* Jump until a stop of this kind, answering nothing else. */
function until(kind){
  for(let i = 0; i < 60; i++){
    G.interrupt = null;
    try { advance(200, true); } catch(e){ return { error:e.message }; }
    if(G.interrupt && G.interrupt.kind === kind) return G.interrupt;
  }
  return null;
}
open();
check("an entry is taken", enterCompetition("local", "margherita"));
const basket = until("basket");
check("the basket stops a jump", !!basket && !basket.error && basket.acts.length === 3, basket && (basket.error || basket.title));
if(basket && !basket.error) basket.acts[0].fn();
const podium = until("competition");
check("and so does the result", !!podium && !podium.error, podium && (podium.error || podium.title));
open(); G.sites.push(newSite(SITES[0], "r2")); G.active = 1; fitOutOpening(); G.active = 0;
enterCompetition("local", "margherita");
const two = until("basket");
check("with two restaurants too", !!two && !two.error, two && (two.error || two.title));
print(fails ? `${fails} CHECKS FAILED` : "ALL CHECKS PASSED");
