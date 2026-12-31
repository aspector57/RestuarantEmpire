/* A bar open past midnight has a hole in its day. Nothing may be planned into the hole, nothing may pile
   up at the end of it, and nobody should have to watch it. */
let fails = 0;
const check = (what, ok, detail) => { if(!ok) fails++; print((ok ? "  PASS  " : "  FAIL  ") + what + (detail ? "   " + detail : "")); };
const open = concept => { chosenChef = "cook"; LAUNCH_SPEND = 0; G = newGame(SITES[3], 97); fitOutOpening(CONCEPTS.find(c => c.id === concept)); };

open("wine-bar");
check("the fixture has a closed gap", !isOpenAt(12) && isOpenAt(0) && isOpenAt(20));
check("the day starts with the evening", openMinuteAt(0) === 18*60, hhmm(openMinuteAt(0)));
check("and ends in the small hours", openMinuteAt(1) < 6*60, hhmm(openMinuteAt(1)));
let shut = 0, piled = 0, asked = 0, longest = 0, first = null;
for(let d = 0; d < 40; d++){
  if(!G.cooks.length) G.cooks.push(makeStaff("cook", .7)); if(!G.servers.length) G.servers.push(makeStaff("server", .7));
  G.cash = Math.max(G.cash, 20000);
  if(!openNight()){ advance(1, false); continue; }
  for(const a of LIVE.S.agenda) if(!isOpenAt(Math.floor(a.at/60))) shut++;
  let last = null, calls = 0;
  while(LIVE.S.m < LIVE.endM){
    const x = stepNight(LIVE.S.m + 1).decision; calls++;
    if(!x) continue;
    asked++; if(first == null) first = LIVE.S.m;
    if(last != null && LIVE.S.m - last < 15) piled++;
    last = LIVE.S.m; x.acts[x.safe ?? 0].fn();
  }
  longest = Math.max(longest, calls); closeNight(); G.interrupt = null;
}
check("nothing planned while shut", shut === 0);
check("questions do not pile up at reopening", piled === 0, asked + " asked in 40 nights");
check("the first one comes with the first evening", first >= 18*60 && first <= 18*60 + 30, hhmm(first));
check("a watched night is only as long as it is open", longest <= openHours()*60 + 40, longest + " minutes watched, " + openHours() + " hours open");

open("neighborhood-standard");
const h = openHoursRange();
check("an ordinary day is unchanged", openMinuteAt(0.4) === Math.round(h.from + (h.to - h.from)*0.4) && openMinutesBetween(h.from, h.to) === openHours()*60);
print(fails ? fails + " CHECK(S) FAILED" : "ALL CHECKS PASSED");
