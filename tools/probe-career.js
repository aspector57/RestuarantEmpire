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
  s.earned = [takings * 3, takings * 3, takings * 3];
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
check("and then it can start", startFranchising());
/* A big spender with one very good restaurant to copy, for as long as it takes. */
let months = 0, fifty = null;
const flag = 5000;                                 // $150,000 a month: a busy room downtown. One taking half that needs 25 years
while(groupWorth() < 100e6 && months < 300){
  months++; G.day += 30; thriving(0, 0.88, flag); thriving(1, 0.8, 1800);
  const f = G.franchise, need = Math.max(1, Math.ceil((f.units.length - 4) / FRANCHISE.looksAfter)); if(need !== f.managers) setManagers(need); if(f.pace !== "steady") setPace("steady");
  franchiseMonth(); for(const t of G.threads.filter(t => t.id === "franchise-trouble")){ const u = unitById(t.data.unitId); if(u) settle(u, t.data.trouble, sensible(u, t.data.trouble)); closeEntry(t, "done", ""); }
  careerDay(); if(fifty == null && locations() >= 50) fifty = months;
}
print(`    fifty profitable after ${(fifty / 12).toFixed(1)} years of franchising; $100 million after ${(months / 12).toFixed(1)}, with ${G.franchise.units.length} open and ${formatMoney(G.franchise.last)} a month`);
check("fifty profitable locations can be reached, in years", fifty >= 24 && fifty < 96 && path("franchise").finished);
check("so can a hundred million, and it takes longer", months > fifty && months >= 84 && months < 300);

const saved = JSON.parse(JSON.stringify(saveState())), book = JSON.stringify(careerBook()); loadState(saved);
check("all of it survives a save", JSON.stringify(careerBook()) === book && G.franchise.units.length > 40);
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
// what a career leaves you with, and the step after the last
for(const p of PATHS){ open(6); const before = perk(p.id); G.career.done[p.id] = 3; check(`${p.id} has something of its own by the third step`, !before && perk(p.id) && !!path(p.id).perk && path(p.id).hasPerk); }
open(6); G.loan = { amount:10000, owed:10000, takenOn:0, dueOn:360 }; const dear = loanRate(); G.career.done.entrepreneur = 3; check("the bank charges an entrepreneur less", loanRate() === dear / 2);
open(6); G.rep.standing = 0.8; recordMeal(0.2); const harm = 0.8 - G.rep.standing; G.rep.standing = 0.8; G.career.done.legend = 3; recordMeal(0.2); check("a legend is forgiven", 0.8 - G.rep.standing < harm * 0.6);
open(6); const usual = Array.from({ length:60 }, () => makeStaff("cook").claim).reduce((a, b) => a + b) / 60; G.career.done.chef = 3; const drawn = Array.from({ length:60 }, () => makeStaff("cook").claim).reduce((a, b) => a + b) / 60; check("better cooks write to a chef", drawn > usual + 0.03, `${usual.toFixed(2)} ${drawn.toFixed(2)}`);
open(6); G.career.done.entrepreneur = 5; check("there is a step after the last", path("entrepreneur").finished && path("entrepreneur").next.need === 200000000);
G.cash = 250e6; tick(); check("and it can be reached", path("entrepreneur").reached.length === 6 && path("entrepreneur").next.need === 300000000);
G.career.done.legend = 5; check("a legend has nothing left to prove", path("legend").next === null && path("legend").finished);
G.career.done.restaurateur = 5 + CONCEPTS.length; check("nor is there an eighth kind of seven", path("restaurateur").next === null);

// a failing place: one thing wrong, shown but not said, and worth an evening to find out
for(const flaw in FLAWS){
  open(7); G.cash = 400000; G.day = 100;
  const e = eventById("for-sale"), f = { site:SITES[2].id, where:SITES[2].name, concept:CONCEPTS[1].id, kind:"local", price:60000, flaw };
  const first = e.tell(f); check(`${flaw}: the sign is there and the answer is not`, first.why.includes(FLAWS[flaw].sign) && !first.why.includes(FLAWS[flaw].truth));
  const look = e.choices(null, f)[2]; look.run(); const t = G.threads.find(x => x.id === "for-sale");
  check(`${flaw}: an evening there tells you`, t && t.data.looked && e.tell(t.data).why === FLAWS[flaw].truth && e.choices(null, t.data).length === 2);
  const had = G.cash; e.choices(null, t.data)[0].run();
  check(`${flaw}: it costs the asking price and is really wrong`, had - G.cash === 60000 && G.sites[1].takenOver.flaw === flaw && withSite(1, () => ({ kit:() => Object.values(G.stations).flat().every(u => unitCondition(u) < 0.5),
    crew:() => everyone().every(p => p.skill <= 0.3), card:() => pricePosition() > 1.5, name:() => G.rep.standing < 0.25 })[flaw]()));
}
{ open(7); G.cash = 400000; G.day = 100; later("for-sale", 1, { site:SITES[2].id, where:SITES[2].name, concept:CONCEPTS[1].id, kind:"local", price:60000, flaw:"kit", looked:true });
  for(let d = 0; d < 4; d++){ G.interrupt = null; advance(1, false); } const s = situations().find(x => x.kind === "for-sale" || x.id === "for-sale"); check("the offer comes back once you have eaten there", !!s); }
print(fails ? `${fails} CHECKS FAILED` : "ALL CHECKS PASSED");
