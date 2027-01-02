/* THE CALENDAR: every date on it is the day the thing really comes, and birthdays keep to the seasons. */
let bad = 0; const ok = (n, p, more = "") => { if(!p) bad++; print(p ? "ok   " : "FAIL ", n, more); };
G = newGame(SITES[1], 77); fitOutOpening(CONCEPTS[1]); G.cash = 90000;
const c0 = SIM.calendar(), has = (c, k, t) => c.dates.find(d => d.kind === k && (!t || d.title.includes(t)));
ok("a new game has the season, the fair, rent and taxes on it", has(c0, "season") && has(c0, "competition", "Harvest") && has(c0, "money", "Rent") && has(c0, "money", "Taxes"));
ok("soonest first, none in the past", c0.dates.every((d, i) => d.days >= 0 && (!i || d.day >= c0.dates[i - 1].day)));
const before = JSON.stringify(SIM.save()); SIM.calendar(); ok("looking changes nothing", JSON.stringify(SIM.save()) === before);
let wrong = [], prevSeason = SIM.company().season, tomorrow = null, rent = 0, kinds = {};
for(let d = 0; d < 380; d++){
  while(G.cooks.length < 2) G.cooks.push(makeStaff("cook", 0.6)); while(G.servers.length < 1) G.servers.push(makeStaff("server", 0.6)); G.cash = Math.max(G.cash, 60000); G.interrupt = null;
  for(const x of situations().filter(x => x.opened == null)) answerSituation(x.uid, x.safe);
  if(G.day === 62) { const r = RECIPES.find(r => G.onMenu.has(r.id) && r.cat !== "drink"); enterCompetition("local", r.id); if(!has(SIM.calendar(), "competition").say.includes("You have entered")) wrong.push("entry"); }
  const c = SIM.calendar(), day = G.day, t = x => c.dates.some(d => d.days === 1 && d.title.startsWith(x)); for(const x of c.dates){ kinds[x.kind] = 1; if(/undefined|NaN|null/.test(x.title + x.say)) if(x.say !== null || /undefined|NaN/.test(x.title)) wrong.push(x.title); }
  const was = G.comps.entry, turn = t("Spring") || t("Summer") || t("Fall") || t("Winter");
  SIM.skip(1); if(G.day === day) break;
  const s = SIM.company().season; if((s !== prevSeason) !== turn) wrong.push("season on day " + G.day); prevSeason = s;
  if(t("Rent") !== (G.day % 30 === 0)) wrong.push("rent on day " + G.day);
  if(was && !G.comps.entry && !c.dates.some(d => d.kind === "competition" && d.days <= 1)) wrong.push("judging " + G.day);
}
ok("a year of dates, each on its day", !wrong.length && G.day > 360, wrong.slice(0, 4).join("; ") + " day " + G.day + " " + Object.keys(kinds).join(" "));
ok("the second year begins in spring", SIM.calendar().year === 2 && SIM.company().season === "spring");
const p = { birthday:362, anniversary:null }; ok("a birthday stored in the old long year still comes round, once", Array.from({ length:360 }, (_, d) => celebrating(p, d)).filter(Boolean).length === 1);
const q = { birthday:100, anniversary:null }; ok("and everybody's stays in its season", [100, 460, 820].every(d => celebrating(q, d) === "birthday" && seasonOf(d) === seasonOf(100)));
print(bad ? bad + " CHECKS FAILED" : "all good"); if(bad) throw Error(bad + " failed");
