// A restaurant turning a queue away at the peak is told to grow, however quiet its average hour is.
let fails = 0;
const check = (name, ok, more) => { if(!ok) fails++; print(`  ${ok ? "PASS" : "FAIL"}  ${name}  ${more == null ? "" : more}`); };
chosenChef = "cook"; LAUNCH_SPEND = 0; G = newGame(SITES[0], 7); fitOutOpening(CONCEPTS[1]);
G.cash = 90000; G.windows = [{ name:"All day", from:8, to:23 }]; G.rep.floor = 1; G.rep.standing = 0.8;
for(let i = 0; i < 2; i++) buyEquipSilent("oven-hearth");
buyEquipSilent("gm-basic");
const lim = passLimit("dinner"), quiet = lim.allows * openHours() * 0.6;
const nights = (noTable, share) => { G.metrics = Array.from({ length:20 }, () => ({ covers:quiet * share, noTable, balkWait:0, revenue:quiet * 16, labor:200, food:400, profit:1000 })); };

check("the hands are the short half here", lim.kind === "brigade", lim.kind);
nights(0, 1);
check("nobody leaving: the kitchen is not the limit", !kitchenIsTheLimit("dinner"));
nights(quiet, 1);
check("a queue leaving: it is", kitchenIsTheLimit("dinner"));
const cook = a => a.needsWage && a.role === "cook";
G.recent = G.metrics.map(m => Object.assign({ soldDishes:{} }, m));
check("and the Advisor asks for a cook", advise().some(cook), advise().map(a => a.id).join(","));
const crew = G.cooks.slice();
while(G.cooks.length < 5) G.cooks.push(makeStaff("cook", 0.7));
check("but not when the room is what is short", !advise().some(cook), advise().map(a => a.id).join(","));
G.cooks = crew;

// Rich, settled, and nothing here worth buying: somebody has to mention the next street.
G = newGame(SITES[2], 11); fitOutOpening(CONCEPTS[1]); G.cash = 60000;
for(let d = 0; d < 200; d++){
  while(G.cooks.length < 2) G.cooks.push(makeStaff("cook", 0.6)); while(G.servers.length < 2) G.servers.push(makeStaff("server", 0.6));
  advance(1, false);
}
G.cash = 900000; G.rep.word = Math.max(G.rep.word, REP.mealsToBecomeKnown * 0.75);      // known well enough for another street
for(let i = 0; i < 25; i++){                        // do everything it asks for here first
  const a = advise().find(x => x.rank <= 3 && (x.buy || x.seats || x.needsWage || x.extend || x.upgrade));
  if(!a) break;
  if(a.seats) buySeats(a.seats); else if(a.buy) buyEquip(a.buy); else if(a.upgrade) swapEquip(a.upgrade.from, a.upgrade.to);
  else if(a.extend) extendBuilding(); else (a.role === "server" ? G.servers : G.cooks).push(makeStaff(a.role || "cook", 0.6));
  for(let d = 0; d < 3; d++) advance(1, false);
}
while(G.day % 60) G.day++;
const said = cash => { G.cash = cash; return advise().find(a => a.id === "expand"); };
const rich = said(900000);
check("money sitting still gets a mention", !!rich, advise().map(a => a.id).join(","));
check("only a street that would have you", !!rich && siteUnlocked(rich.openSite), rich && rich.openSite.name);
check("and never while the money is needed here", !said(15000));
G.day += 20; check("a reminder, not a nag", !said(900000)); G.day -= 20;
if(rich){ G.cash = 900000; const n = G.sites.length; openSite(rich.openSite); check("the button opens it", G.sites.length === n + 1); }
print(fails ? `${fails} CHECKS FAILED` : "ALL CHECKS PASSED");
