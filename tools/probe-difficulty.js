/* THREE DIFFICULTIES: each says what it does and does what it says, on matched seeds; the first weeks have
   something in them; and both survive a save. */
let fails = 0;
const check = (what, ok, detail) => { if(!ok) fails++; print((ok ? "  PASS  " : "  FAIL  ") + what + (detail == null ? "" : "   " + detail)); };
const openOn = (level, seed, si = 2) => { chosenChef = "cook"; LAUNCH_SPEND = 0; LIVE = null; chosenDifficulty = level; G = newGame(SITES[si], seed); fitOutOpening(CONCEPTS[1]); };
const LEVELS = DIFFICULTIES.map(d => d.id);

const run = (level, seed, days) => {
  openOn(level, seed);
  for(let d = 0; d < days && !isClosed(); d++){
    if(G.cooks.length < 1) G.cooks.push(makeStaff("cook", 0.5)); if(G.servers.length < 1) G.servers.push(makeStaff("server", 0.5));
    G.interrupt = null; advance(1, false);
  }
  return G.cash - (G.loan ? G.loan.owed : 0);
};
const seeds = [1, 2, 3, 4], cash = {};
for(const l of LEVELS) cash[l] = seeds.map(s => run(l, s * 17, 75));
const middleOf = l => cash[l].slice().sort((a, b) => a - b)[1];
print("   after 75 days, matched seeds: " + LEVELS.map(l => `${l} ${cash[l].map(x => Math.round(x)).join(" ")}`).join(" | "));
check("the same player ends up better off the kinder it is", middleOf("relaxed") > middleOf("standard") && middleOf("standard") > middleOf("realistic"));

openOn("realistic", 5);
const week = [0, 1, 2, 3, 4, 5, 6].map(d => dayRush(d));
check("a week averages out to an ordinary night", Math.abs(week.reduce((a, b) => a + b) / 7 - 1) < 1e-9);
check("Saturday is about twice Monday", week[5] / week[0] > 2, (week[5] / week[0]).toFixed(1));
G.day = 5; const sat = forecastDay(true).demand, usual = forecastDay().demand; G.day = 0; const mon = forecastDay(true).demand;
check("the card for tonight knows what day it is, and advice does not", sat > usual * 1.3 && mon < usual * 0.7, [mon, usual, sat].map(Math.round).join(" "));
check("realistic opens owing the bank", G.loan && G.loan.owed === 12000 && Math.abs(reconcile().off) < 0.01);
openOn("relaxed", 5);
check("relaxed: every night alike, no rent yet, nothing owed", dayRush(5) === 1 && rentNow() === 0 && !G.loan);
G.day = 61; check("the rent starts after two months", rentNow() >= G.site.rent); G.day = 0;
{ const w = forecastDay().demand; openOn("standard", 5); check("standard charges rent from the first month", rentNow() >= G.site.rent && w > 0); }

// saved, and kept from an older save
openOn("realistic", 9); advance(3, false); buyTouch("board");
let s = JSON.parse(JSON.stringify(saveState())); chosenDifficulty = "standard"; loadState(s);
check("saved with the game", G.difficulty === "realistic" && hasTouch("board"));
s = JSON.parse(JSON.stringify(saveState())); delete s.difficulty; delete s.firsts; for(const x of s.sites) delete x.touches;
loadState(s); check("an older save is Standard and plays on", G.difficulty === "standard" && !hasTouch("board")); advance(2, false);
check("it can be changed in the middle", setDifficulty("relaxed") && !setDifficulty("relaxed") && !setDifficulty("nightmare") && G.difficulty === "relaxed");

// small things
openOn("standard", 3); G.cash = 5000;
const before = { cash:G.cash, room:comfortOf(), wrong:habitMistakes(), draw:habitDraw(), keeps:habitKeeps(), leaves:habitLeaves(), adopt:habitAdopt() };
for(const t of TOUCHES) check(`${t.id} can be bought once`, buyTouch(t.id) && !buyTouch(t.id));
check("each does what it says", comfortOf() > before.room && habitMistakes() < before.wrong && habitDraw() > before.draw && habitKeeps() > before.keeps && habitLeaves() < before.leaves && habitAdopt() > before.adopt);
check("and costs what it says", before.cash - G.cash === TOUCHES.reduce((a, t) => a + t.cost, 0));
G.cash = 10; G.touches = {}; check("not without the money", !buyTouch("board"));

// firsts: once each, in words, and never money
openOn("standard", 21); buySeats(FURNITURE[0]); G.cash += 20000; const told = [];
for(let d = 0; d < 60; d++){ if(G.cooks.length < 2) G.cooks.push(makeStaff("cook", 0.7)); if(G.servers.length < 2) G.servers.push(makeStaff("server", 0.7)); G.interrupt = null; advance(1, false); if(G.firstNews && !told.includes(G.firstNews)) told.push(G.firstNews); }
check("the first weeks have firsts in them, never two a night", told.length >= 3 && new Set(told.map(t => t.day)).size === told.length && new Set(told.map(t => t.id)).size === told.length, told.map(t => `day ${t.day} ${t.id}`).join(", "));
check("they read properly", told.every(t => /^[A-Z].*\.$/.test(t.line) && !/undefined|NaN|null/.test(t.line)));
check("a first project can be offered in the first fortnight, and lasts about a week", (() => { openOn("standard", 21); advance(9, false); const o = projectOffers(); return o.length && startProject(o[0].id) && G.project.left === 8; })());
print(fails ? fails + " CHECK(S) FAILED" : "ALL CHECKS PASSED");
