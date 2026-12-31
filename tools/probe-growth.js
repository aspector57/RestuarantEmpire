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
print(fails ? `${fails} CHECKS FAILED` : "ALL CHECKS PASSED");
