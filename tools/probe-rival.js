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
    const away = G.rival && G.rival.lent ? 1 : 0;
    if(G.cooks.length + away < cooks.length) G.cooks.push(Object.assign({}, cooks[G.cooks.length], {offer:null}));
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

// --- favors and price cuts ---
open("suburban-high-street", 5); G.cash = 100000; live(200);
const r = G.rival; r.hello = null;
G.cooks.push({ id:"t2", name:"Spare Cook", role:"cook", skill:0.5, claim:0.5, wage:16, morale:0.7 });
const brigade = G.cooks.length;
r.ask = "favor"; r.askBy = G.day + 10;
check("lending takes a cook out of your kitchen", lendCook() && G.cooks.length === brigade - 1);
loadState(JSON.parse(JSON.stringify(saveState())));
G.day = G.rival.lent.back; rivalDay();
check("and they come home, even across a save", G.cooks.length === brigade);
G.rival.regard = 30; G.supplierOut = 5; rivalDay();
check("a favor owed covers a supplier failure, once", G.supplierOut === 0 && !G.rival.owes);

const listed = JSON.stringify(G.prices), share = namedRivalShare();
G.rival.cut = { until: G.day + 14, matched: false }; G.rival.ask = "cut"; G.rival.askBy = G.day + 7;
check("holding through their cut loses some footfall", namedRivalShare() < share);
matchCut();
check("matching wins it back", Math.abs(namedRivalShare() - share) < 1e-9);
check("and lowers your prices", G.prices["margherita"] < JSON.parse(listed)["margherita"]);
G.day = G.rival.cut.until; rivalDay();
check("which return afterwards", JSON.stringify(G.prices) === listed);

// --- does it change play? ---
print("\n  730 days, 3 seeds, each player answering in character:");
const PLAYERS = {
  friend:  { hello: () => visitRival(),  favor: () => lendCook(),    cut: () => holdPrices() },
  ignorer: { hello: () => ignoreRival(), favor: () => {},            cut: () => {} },
  fighter: { hello: () => ignoreRival(), favor: () => refuseFavor(), cut: () => matchCut() }
};
for(const BUSY of [true]){              // [false, true] to see the small room too
 print(BUSY ? "   a busy room:" : "   the opening room with a second cook:");
 for(const who in PLAYERS){
  let profit = 0, covers = 0, offers = 0, regard = 0, asked = {};
  for(let seed = 1; seed <= 3; seed++){
    open("suburban-high-street", seed * 31); G.cash = 100000;
    G.cooks.push({ id:"p"+seed, name:"Second Cook", role:"cook", skill:0.5, claim:0.5, wage:16, morale:0.7 });
    // Busy enough that a second cook earns their wage.
    if(BUSY){
      buyEquipSilent("oven-secondhand");
      G.seats = 36; G.fittings.push({seats:20, comfort:0.55, installedOn:G.day});
      G.servers.push({ id:"w"+seed, name:"Second Server", role:"server", skill:0.5, claim:0.5, wage:13.5, morale:0.7 });
    }
    const start = G.cash; let served = 0, last = null;
    live(730, () => {
      const move = rivalMove();
      const id = move && move.kind + (G.rival.hello || G.rival.askBy);
      if(move){ if(id !== last){ asked[move.kind] = (asked[move.kind] || 0) + 1; last = id; } PLAYERS[who][move.kind](); }
      for(const p of staffWithOffers()){ offers++; matchOffer(p); }
      served += G.today.covers;
    });
    profit += G.cash - start; covers += served; regard += G.rival.regard;
  }
  print(`    ${who.padEnd(8)} profit ${formatMoney(Math.round(profit/3))}  covers ${Math.round(covers/3)}  ` +
        `offers ${(offers/3).toFixed(1)}  ends ${regardWord(regard/3)}  asked ${JSON.stringify(asked)}`);
 }
}
print(fails ? `${fails} CHECKS FAILED` : "ALL CHECKS PASSED");
