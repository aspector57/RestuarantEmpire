// A small store and a busy kitchen: nothing may be crowded off the shelf until the place cannot cook.
let fails = 0;
const check = (what, ok, detail) => { if(!ok) fails++; print(`  ${ok ? "PASS" : "FAIL"}  ${what}  ${detail ?? ""}`); };
const place = (c, seed) => { chosenChef = "cook"; LAUNCH_SPEND = 0; G = newGame(SITES[2], seed); fitOutOpening(CONCEPTS.find(x => x.id === c)); G.cash += 300000; G.rep.standing = 0.9; G.rep.word = 1e5;
  while(G.cooks.length < 4) G.cooks.push(makeStaff("cook", 0.6)); while(G.servers.length < 5) G.servers.push(makeStaff("server", 0.6));
  const oven = EQUIPMENT.filter(e => e.station === "oven")[0]; buyEquip(oven); buyEquip(oven); for(let i = 0; i < 4; i++) buySeats(FURNITURE[1]); };
const run = n => { const r = []; for(let d = 0; d < n; d++){ while(G.cooks.length < 4) G.cooks.push(makeStaff("cook", 0.6)); while(G.servers.length < 5) G.servers.push(makeStaff("server", 0.6)); G.interrupt = null; const dry = G.supplierOut; advance(1, false); if(!dry) r.push(G.metrics.at(-1).covers); } return r; };
for(const c of ["pizzeria", "neighborhood-standard", "coffee-counter"]){
  place(c, 77); const r = run(150).slice(20, -1); const mean = r.reduce((a, b) => a + b, 0) / r.length;
  check(`${c}: never stops being able to cook`, Math.min(...r) > mean * 0.25, `${mean.toFixed(0)} a day, worst ${Math.min(...r)}`);
}
place("pizzeria", 77); run(20);                                 // an old save already stuck
G.pantry.flour = [{ qty:storageCapacity("dry"), day:G.day }]; G.pantry["olive-oil"] = []; const after = run(5);
check("a store already full of flour sorts itself out", after.at(-1) > 40, after.join());
place("wine-bar", 77); G.licence = true; const mix = k => { G.prices["cellar-wine"] = designedPrice(dishOf("cellar-wine")) * k; const a = G.sold["cellar-wine"] || 0; run(12); return (G.sold["cellar-wine"] || 0) - a; };
const fair = mix(1), dear = mix(2); check("doubling the price of a bottle sells far fewer", fair > 30 && dear < fair * 0.5, `${fair} then ${dear}`);
place("pizzeria", 77); run(3); for(const k in G.pantry) G.pantry[k] = [];
const said = advise()[0]; check("running out is called running out, with a way to fix it", said.id === "empty" && said.restock && restockNow() > 0 && !advise().some(a => a.id === "empty"), said.head);
print(fails ? `${fails} CHECKS FAILED` : "ALL CHECKS PASSED");
