// Regulars come, notice what you do to their dish, survive a save, and do not reshuffle anything else.
let fails = 0;
const check = (what, ok, detail) => { if(!ok) fails++; print(`  ${ok ? "PASS" : "FAIL"}  ${what}  ${detail || ""}`); };
function open(seed, siteId){
  chosenChef = "cook"; LAUNCH_SPEND = 0;
  G = newGame(SITES.find(s => s.id === (siteId || "suburban-high-street")), seed);
  fitOutOpening(CONCEPTS.find(c => c.id === "neighborhood-standard"));
}
function firstRegular(){
  G.rep.standing = 0.7;
  for(let i = 0; i < 400 && !G.regulars.length; i++) regularsDay({ covers: 30 });
  return G.regulars[0];
}

open(5);
const p = firstRegular();
check("a well-thought-of place gets one", G.regulars.length === 1);
const due = () => { G.day = p.next; regularsDay({ covers: 30 }); };
const was = G.rep.standing; due();
check("a good visit helps your name", G.rep.standing > was && p.visits === 1);
check("nothing to complain of", regularComplaint(p) === null);
G.prices[p.dish] = p.price * 1.5;
check("they notice the price", /when I started/.test(regularComplaint(p)));
G.prices[p.dish] = p.price; G.onMenu.delete(p.dish);
check("and the dish going", /Where has/.test(regularComplaint(p)));
const before = G.rep.standing; due();
const item = advise().find(a => a.id === "regular");
check("the Advisor raises it, with the fix", !!item && item.acts.length === 1, item && item.head);
item.acts[0].fn();
check("which fixes it", G.onMenu.has(p.dish) && regularAtRisk() === null);
G.onMenu.delete(p.dish); const stayed = G.regulars.includes(p); due();
check("once is a warning, twice and they leave", stayed && !G.regulars.includes(p) && G.rep.standing < before);

open(9); firstRegular();
const saved = JSON.stringify(G.regulars), state = G.randRegulars.state();
loadState(JSON.parse(JSON.stringify(saveState())));
check("they survive save and load", JSON.stringify(G.regulars) === saved && G.randRegulars.state() === state);
const main = G.rand.state();
for(let i = 0; i < 200; i++) regularsDay({ covers: 30 });
check("they do not move the main stream", G.rand.state() === main);

open(9); firstRegular(); G.regulars[0].next = G.day;
const name = G.regulars[0].name; openNight(); const seen = stepNight(LIVE.endM).events.concat(closeNight().events);
check("a watched night names them once", seen.filter(e => e.regular === name).length === 1);

for(const site of ["suburban-high-street", "nightlife-quarter"]){
  let had = 0, lost = 0;
  for(let seed = 1; seed <= 4; seed++){
    open(seed * 13, site); G.cash = 100000;
    const cooks = G.cooks.slice(), servers = G.servers.slice();
    for(let d = 0; d < 365; d++){ G.cooks = cooks.slice(); G.servers = servers.slice(); G.interrupt = null; advance(1, false); }
    had += G.regulars.length; lost += G.log.filter(x => /stopped coming/.test(x.text)).length;
  }
  print(`    ${site}, one year, nothing changed: ${had/4} regulars at the end, ${lost/4} lost`);
}
print(fails ? `${fails} CHECKS FAILED` : "ALL CHECKS PASSED");
