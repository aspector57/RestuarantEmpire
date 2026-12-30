// A rota: who is off costs nothing and does nothing that service, and no rota changes nothing.
let fails = 0;
const check = (what, ok, detail) => { if(!ok) fails++; print(`  ${ok ? "PASS" : "FAIL"}  ${what}  ${detail || ""}`); };
const two = () => [{ name:"Lunch", from:11, to:15 }, { name:"Dinner", from:18, to:23 }];
function open(seed){
  chosenChef = "cook"; LAUNCH_SPEND = 0;
  G = newGame(SITES.find(s => s.id === "business-district"), seed);
  fitOutOpening(CONCEPTS.find(c => c.id === "neighborhood-standard"));
  G.windows = two(); G.cash = 100000; G.seats = 30;
  G.cooks = [makeStaff("cook", .6), makeStaff("cook", .6)];
  G.chefIsYou = false;
  G.servers = [makeStaff("server", .5), makeStaff("server", .5)];
}
function run(days){
  const cooks = G.cooks.slice(), servers = G.servers.slice();
  for(let i = 0; i < days; i++){ G.cooks = cooks.slice(); G.servers = servers.slice(); G.interrupt = null; advance(1, false); }
}

open(3);
const [a, b] = G.cooks, hr = a.wage + b.wage + G.servers[0].wage + G.servers[1].wage;
check("everyone on, a day costs every hour", Math.abs(dailyWages() - hr * 9) < .01);
check("you can give somebody a service off", setShift(b, "Lunch", false).ok);
check("and are not paid for it", Math.abs(dailyWages() - (hr * 9 - b.wage * 4)) < .01);
check("their hours are what they work", hoursFor(b) === 5 && hoursFor(a) === 9);
check("the last cook cannot be stood down", !setShift(a, "Lunch", false).ok);
check("lunch has one cook, dinner two", withDuty("Lunch", cooksOn).length === 1 && withDuty("Dinner", cooksOn).length === 2);
check("the kitchen is smaller at lunch", withDuty("Lunch", plateCapacity) < withDuty("Dinner", plateCapacity));
run(1);
const row = G.metrics[G.metrics.length - 1];
check("the night is billed service by service", Math.abs(row.labor - dailyWages()) <= 1, `${row.labor} and ${Math.round(dailyWages())}`);
check("and counted service by service", row.shifts.Lunch.covers + row.shifts.Dinner.covers === row.covers);
check("nothing is left on duty", DUTY === null);
const saved = JSON.stringify(saveState());
loadState(JSON.parse(saved));
check("the rota survives save and load", hoursFor(G.cooks[1]) === 5);

open(3); setShift(G.cooks[1], "Lunch", false);
openNight(); while(!LIVE.done && LIVE.S.m < LIVE.endM) stepNight(LIVE.S.m + 7); closeNight();
const watched = JSON.stringify(G.metrics[G.metrics.length - 1]);
open(3); setShift(G.cooks[1], "Lunch", false); run(1);
const skipped = G.metrics[G.metrics.length - 1];
check("watched and skipped agree", JSON.parse(watched).covers === skipped.covers && JSON.parse(watched).labor === skipped.labor);

const year = (quiet, rep) => {
  let cash = 0, covers = 0;
  for(let seed = 1; seed <= 4; seed++){
    open(seed * 11);
    if(quiet){ setShift(G.cooks[1], quiet, false); setShift(G.servers[1], quiet, false); }
    const start = G.cash; run(180); cash += G.cash - start; covers += G.metrics.reduce((x, m) => x + m.covers, 0);
  }
  return { cash: Math.round(cash/4), covers: Math.round(covers/4) };
};
const full = year(null), lunch = year("Lunch"), dinner = year("Dinner");
print(`    180 days: full crew ${JSON.stringify(full)}  half at lunch ${JSON.stringify(lunch)}  half at dinner ${JSON.stringify(dinner)}`);
check("short at the busy service costs money", lunch.cash < full.cash);
check("short at the quiet one saves it", dinner.cash > full.cash);
open(11); run(20);
const q = quietService();
check("the Advisor finds the quiet service", !!q && q.service === "Dinner", q && q.service);
const item = advise().find(x => x.id === "rota");
check("and offers to do it", !!item && item.acts[0].fn() && hasRota(), item && item.head);
print(fails ? `${fails} CHECKS FAILED` : "ALL CHECKS PASSED");
