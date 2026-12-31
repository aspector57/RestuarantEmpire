// The six ambitions, franchising, and taking over failing restaurants.
let fails = 0;
function check(name, ok, got){ print(`  ${ok ? "PASS" : "FAIL"}  ${name}  ${got ?? ""}`); if(!ok) fails++; }
function open(seed, site){
  chosenChef = "cook"; LAUNCH_SPEND = 0; G = newGame(SITES[site ?? 2], seed); fitOutOpening(CONCEPTS[0]); G.cash = 60000;
}
const path = id => careerBook().find(p => p.id === id);
const tick = () => { G.day++; careerDay(); };
/* A restaurant with a month of good trade behind it, without simulating the month. */
function thriving(i, standing, takings){
  const s = G.sites[i]; s.rep.standing = standing;
  s.recent = Array.from({ length:30 }, () => ({ revenue:takings, food:takings * 0.28, labor:takings * 0.3, covers:80 }));
  s.metrics = s.recent.map(r => ({ ...r, spoiled:takings * 0.02 }));     // what profit is really read from
}

open(1);
check("all six are open from the first day", careerBook().length === 6 && careerBook().every(p => p.next && !p.finished));
const cash = G.cash; G.cash = 100500; tick();
check("reaching a step is kept and noticed", path("entrepreneur").reached.includes("Solvent") && G.career.news.lines.length > 0);
G.cash = 100; tick();
check("and never taken back", path("entrepreneur").reached.length === 1);
G.cash = 200e6; for(let i = 0; i < 6; i++) tick();
check("a path can be finished", path("entrepreneur").finished && !path("chef").finished);

open(2); G.cash = 300000;
check("a different kind of restaurant can be opened", openSite(SITES[2], CONCEPTS.find(c => c.id === "pizzeria")) && kindOf(G.sites[1]) === "pizzeria", kindOf(G.sites[1]));
thriving(0, 0.65, 1800); thriving(1, 0.65, 1800); tick(); tick();
check("two kinds earning counts for the restaurateur", path("restaurateur").now === 2, path("restaurateur").now);

check("franchising wants a name first", franchiseBar() && !startFranchising("steady"), franchiseBar());
thriving(0, 0.8, 1800);
check("and then it can start", startFranchising("steady"));
const grow = (pace, months) => {
  G.franchise.pace = pace;
  for(let m = 0; m < months; m++){ G.day += 30; for(const s of G.sites) s.rep.standing = 0.8; franchiseMonth(); careerDay(); }
  return { open:G.franchise.units.length, good:profitableUnits(), shut:G.franchise.closed, last:Math.round(G.franchise.last) };
};
const after = pace => { G.franchise.units = []; G.franchise.closed = 0; G.franchise.due = 0; G.cash = 300000; return grow(pace, 24); };
const careful = after("careful"), steady = after("steady"), fast = after("fast");
check("a careful chain is smaller and sound", careful.open < steady.open && careful.shut <= steady.shut, JSON.stringify(careful));
check("a fast one is bigger and fails more", fast.open > steady.open && fast.shut > careful.shut, JSON.stringify(fast) + " steady " + JSON.stringify(steady));
after("steady"); let months = 24;
while(profitableUnits() < 50 && months < 240){ grow("steady", 1); months++; }
print(`    fifty good locations after ${(months / 12).toFixed(1)} years of steady franchising; group worth ${formatMoney(groupWorth())}`);
check("fifty profitable locations can be reached", months < 240 && locations() >= 50 && path("franchise").finished);
while(groupWorth() < 100e6 && months < 480){ grow("steady", 1); months++; }
print(`    $100 million after ${(months / 12).toFixed(1)} years: ${G.franchise.units.length} open, ${formatMoney(G.franchise.last)} a month`);
check("so can a hundred million", months < 480);

const saved = JSON.parse(JSON.stringify(saveState())), book = JSON.stringify(careerBook()); loadState(saved);
check("all of it survives a save", JSON.stringify(careerBook()) === book && G.franchise.units.length > 50);
delete saved.career; delete saved.franchise; loadState(saved);
check("and older saves load", careerBook().length === 6 && G.franchise === null);

open(3); G.cash = 200000; const c = CONCEPTS[1], price = takeoverPrice(SITES[2], c), had = G.cash;
takeOver(SITES[2], c, price, "The old place", 0.35);
check("a takeover costs exactly its price", had - G.cash === price, price);
check("and comes trading, but poorly thought of", G.sites[1].seats >= 32 && G.sites[1].cooks.length > 1 && G.sites[1].rep.standing <= 0.45);
tick(); check("it is not a rescue yet", rescued() === 0);
thriving(1, 0.65, 1800); tick();
check("turning it around is", rescued() === 1 && path("investor").reached.length === 1);
open(4); advance(1, false); G.career.news = { day:G.day, lines:["A step."] };
const r = dayReport();
check("the end of the day says what happened, briefly", r && r.covers === G.lastNight.covers && r.moments[0] === "A step." && r.moments.length <= 3 && r.tomorrow.length <= 3);
print(fails ? `${fails} CHECKS FAILED` : "ALL CHECKS PASSED");
