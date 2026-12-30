// Every dish on a concept's opening card can be cooked with the kit it opens with.
let fails = 0;
const dead = [];
for(const c of CONCEPTS){
  chosenChef = "cook"; LAUNCH_SPEND = 0; G = newGame(SITES.find(s => s.id === "suburban-high-street"), 1);
  fitOutOpening(c);
  for(const id of G.onMenu){
    const r = RECIPES.find(x => x.id === id);
    if(!(G.stations[r.station] || []).length) dead.push(c.id + " cannot cook " + id);
  }
}
if(dead.length) fails++;
print(`  ${dead.length ? "FAIL" : "PASS"}  no concept opens with a dish it cannot cook  ${dead.join("; ")}`);
print(fails ? `${fails} CHECKS FAILED` : "ALL CHECKS PASSED");
