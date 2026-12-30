/* The rival, stage one. Checks it works, then asks the design's question: does regard change play? */
let fails = 0;
const check = (what, ok, extra) => { if(!ok) fails++; print(`  ${ok?"PASS":"FAIL"}  ${what}  ${ok?"":extra||""}`); };

function open(siteId, seed){
  chosenChef = "cook"; LAUNCH_SPEND = 0;
  G = newGame(SITES.find(s => s.id === siteId), seed);
  fitOutOpening(CONCEPTS.find(c => c.id === "neighborhood-standard"));
}
function live(days, each){
  const cooks = G.cooks.slice(), servers = G.servers.slice();
  for(let d = 0; d < days; d++){
    // Leavers are replaced like for like, so the only variable is the rival.
    if(G.cooks.length < cooks.length) G.cooks.push(Object.assign({}, cooks[G.cooks.length], {offer:null}));
    if(G.servers.length < servers.length) G.servers.push(Object.assign({}, servers[G.servers.length], {offer:null}));
    G.interrupt = null; if(each) each(); advance(1, false);
  }
}

open("suburban-high-street", 7); G.cash = 100000;
live(200);
check("they have arrived by day 180", G.rival && G.rival.since <= 180, G.rival && G.rival.since);
check("they take footfall on their street", namedRivalShare() < 1, namedRivalShare());

const saved = JSON.parse(JSON.stringify(saveState()));
const before = JSON.stringify(G.rival);
loadState(saved);
check("they survive save and load", JSON.stringify(G.rival) === before);

G.rival.standing = 0.5;
G.day = compNextOn(COMPETITIONS[0]) - 10;
const dish = [...G.onMenu].find(id => RECIPES.find(r => r.id === id).cat !== "drink");
enterCompetition("local", dish);
G.day = G.comps.entry.on;
const res = resolveCompetition();
check("they stand in the field under their own name",
      res.podium.filter(x => x.name === G.rival.name).length === 1, JSON.stringify(res.podium.map(x => x.name)));
check("the result moves their regard", G.rival.regard !== 0, G.rival.regard);

G.cooks.forEach(p => p.offer = null);
G.cooks.push({ id:"t1", name:"Test Cook", role:"cook", skill:0.9, claim:0.9, wage:18, morale:0.7 });
G.rival.regard = -60;
for(let i = 0; i < 40 && !staffWithOffers().length; i++){ G.day += 30; rivalMonth(); G.rival.regard = -60; }
const offer = staffWithOffers()[0];
check("when hostile they come for your best cook, by name", offer && offer.offer.from === G.rival.name, offer && offer.name);

// --- does it change play? ---
print("\n  730 days, offers matched, 6 seeds each:");
const out = {};
for(const [who, regard] of [["friend", 50], ["ignorer", 0], ["fighter", -60]]){
  let profit = 0, wage = 0, covers = 0, offers = 0;
  for(let seed = 1; seed <= 6; seed++){
    open("suburban-high-street", seed * 31); G.cash = 100000;
    const start = G.cash; let served = 0;
    live(730, () => {
      if(G.rival) G.rival.regard = regard;
      for(const p of staffWithOffers()){ offers++; matchOffer(p); }
      served += G.today.covers;
    });
    profit += G.cash - start; covers += served; wage += wageBill();
  }
  out[who] = { profit: profit/6, wage: wage/6, covers: covers/6 };
  print(`    ${who.padEnd(8)} profit ${formatMoney(Math.round(profit/6))}  wages ${(wage/6).toFixed(1)}/h  ` +
        `covers ${Math.round(covers/6)}  offers ${(offers/6).toFixed(1)}`);
}
print(fails ? `${fails} CHECKS FAILED` : "ALL CHECKS PASSED");
