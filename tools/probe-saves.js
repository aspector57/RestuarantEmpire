// A save made at any moment, in any state, gives back exactly the game that would have carried on.
let bad = 0; const ok = (name, pass, more = "") => { if(!pass) bad++; print(pass ? "  pass" : "  FAIL", name, more); };
const text = () => JSON.stringify(saveState()), copy = () => JSON.parse(text());
const begin = (street, seed, concept = "neighborhood-standard", money = 0) => { SIM.start({ street, seed, concept }); G.cash += money; G.books.opened += money; };
const whole = (a, b) => { let first = null; (function diff(x, y, at){ if(first || JSON.stringify(x) === JSON.stringify(y)) return;
  if(x && y && typeof x === "object" && typeof y === "object"){ for(const k of new Set([...Object.keys(x), ...Object.keys(y)])) diff(x[k], y[k], at + "." + k); if(!first) first = at; } else first = `${at}: ${String(JSON.stringify(x)).slice(0, 60)} / ${String(JSON.stringify(y)).slice(0, 60)}`; })(JSON.parse(a), JSON.parse(b), ""); return first; };

/* Answer everything the same way both times, so the two games are asked to do the same thing. */
const carryOn = days => {
  const events = [];
  while(LIVE){ for(const x of situations()) answerSituation(x.uid, x.choices.length - 1); const r = stepNight(LIVE.S.m + 4); events.push(...r.events); if(r.decision) answerSituation(r.decision.uid, 0); if(r.done) events.push(...closeNight().events); }
  for(let d = 0; d < days; d++){ G.interrupt = null; advance(1, false); }
  return JSON.stringify(events);
};
const same = (name, days = 12) => {
  const saved = copy(), books = reconcile().off, told = carryOn(days), kept = text();
  if(!loadState(saved)) return ok(name, false, LOAD_NOTES.join());
  const again = text(), first = whole(JSON.stringify(saved), again);
  const told2 = carryOn(days), kept2 = text();
  ok(name, !first && !LOAD_NOTES.length && told === told2 && kept === kept2 && Math.abs(reconcile().off - books) < 0.01, first || LOAD_NOTES.join() || (kept !== kept2 ? whole(kept, kept2) : told !== told2 ? "different events" : ""));
};
const openUntil = (test, days = 60, step = 3) => { for(let d = 0; d < days; d++){ if(!openNight()){ advance(1, false); continue; } while(LIVE.S.m < LIVE.endM - 5){ if(stepNight(LIVE.S.m + step).decision && test()) return true; if(test()) return true; } closeNight(); G.interrupt = null; } return false; };

print("DURING A NIGHT");
begin("suburban-high-street", 5); for(let d = 0; d < 9; d++) advance(1, false); openNight(); same("the moment the doors open");
for(const [seed, minutes] of [[6, 47], [7, 133], [8, 211]]){ begin("suburban-high-street", seed); for(let d = 0; d < 20; d++) advance(1, false); openNight(); stepNight(LIVE.S.m + minutes); same(`${minutes} minutes in`); }
begin("nightlife-quarter", 9, "wine-bar", 60000); setFloorPlan(starterFloorPlan()); for(let d = 0; d < 8; d++) advance(1, false); openNight(); stepNight(LIVE.S.m + 200); same("with a floor plan, past midnight");
begin("suburban-high-street", 12); ok("  found one: a question with the clock stopped", openUntil(() => LIVE.S.ask)); same("a question with the clock stopped");
begin("suburban-high-street", 13); openUntil(() => LIVE.S.ask); G.interrupt = LIVE.S.ask; { loadState(copy()); ok("a question the page is showing is still a question", LIVE.S.ask && LIVE.S.ask.acts.length > 1 && LIVE.S.open.every(Boolean)); }
begin("suburban-high-street", 14); ok("  found one: a question open in the room", openUntil(() => LIVE.S.open.length)); same("a question open in the room");
{ openUntil(() => LIVE.S.open.length); const saved = copy(); const x = situations().find(x => x.opened != null); const said = answerSituation(x.uid, 0), cash = G.cash; loadState(saved); const x2 = situations().find(x => x.opened != null);
  ok("the same answer does the same thing after loading", x2 && x2.uid === x.uid && answerSituation(x2.uid, 0) === said && Math.abs(G.cash - cash) < 0.01 && answerSituation(x2.uid, 0) === null); }
begin("suburban-high-street", 15); ok("  found one: food on the stove", openUntil(() => (SIM.room().parties || []).some(p => p.plates.some(x => x.state === "cooking")))); same("food on the stove");
{ // The people in the night are the people in the restaurant, not copies.
  openUntil(() => LIVE.S.parties.length > 4); const saved = copy(); loadState(saved); let strays = 0;
  for(const p of LIVE.S.parties) if(p.server && !everyone().some(x => x.id === p.server)) strays++;
  ok("the staff and guests of a loaded night are the restaurant's own", !strays && G.today === LIVE.S.d); }

{ begin("suburban-high-street", 21, "neighborhood-standard", 80000); for(let i = 0; i < 2; i++) G.cooks.push(makeStaff("cook", 0.6));
  G.cooks.forEach((p, i) => { p.since = -200; p.trait = "hothead"; }); G.bonds = [{ a:G.cooks[1].id, b:G.cooks[2].id, kind:"feud", since:0 }]; for(let d = 0; d < 30; d++) advance(1, false);
  const about = () => LIVE.S.open.concat(LIVE.S.ask || []).some(a => a.staff.length); ok("  found one: something between two of the staff", openUntil(about, 120)); same("something between the staff"); }

print("BETWEEN NIGHTS");
begin("suburban-high-street", 31, "neighborhood-standard", 150000); for(let d = 0; d < 40; d++) advance(1, false);
takeBooking(office("a"), 5, 6, 120, "Sam");
ok("  there is a deposit held and a booking to come", G.threads.some(t => t.data && t.data.deposit > 0) || (G.threads || []).some(t => t.data && t.data.seats)); same("a booking with a deposit", 15);
startProject(projectOffers()[0].id); for(let d = 0; d < 5; d++) advance(1, false); ok("  a project is running", !!projectBook()); same("a project half done", 30);
takeLoan(); ok("  there is a loan", !!G.loan); same("a loan", 60);
openSite(SITES[0]); openSite(SITES[2]); G.active = 1; openNight(); stepNight(LIVE.S.m + 90); same("three restaurants, one of them open");
if(!G.rival) rivalArrives("day"); { const t = withSite(0, () => putOnDesk(0, "landlord", { price:200000, rent:3000, sign:12000 })); } same("a question on the desk", 25);
{ G.cash += 4e6; G.books.opened += 4e6; G.franchise = newFranchise(); newApplicants(G.franchise, franchiseLuck(3), 2);
  for(const p of G.franchise.people.slice(0, 2)){ p.capital = 400000; p.asks = null; signFranchise(p.id, false); } for(let d = 0; d < 60; d++) advance(1, false); ok("  there are franchises", franchiseBook().units.length > 0); same("franchises", 90); }
{ let asked = 0; for(let d = 0; d < 400 && !asked; d++){ G.interrupt = null; advance(1, false); asked = situations().filter(x => /buy|sale|rescue|takeover|for-sale/.test(x.id)).length; } ok("  a restaurant is on offer", asked > 0); same("an offer to buy waiting", 40); }

print("OLD, NEW AND BROKEN SAVES");
begin("suburban-high-street", 41); for(let d = 0; d < 50; d++) advance(1, false);
{ const old = copy(); old.v = 1; for(const k of ["night", "unitSeq", "news", "streets", "story", "toldOf", "tax", "books", "franchise", "career", "policies", "prefs", "guestSeq", "staffSeq"]) delete old[k];
  for(const s of old.sites){ for(const st in s.stations) for(const u of s.stations[st]) delete u.uid; for(const k of ["pulls", "owned", "fixedShare", "shareAdd", "named", "grower", "past", "habits", "project"]) delete s[k]; }
  const cash = G.cash, day = G.day; ok("a save from version 1 loads", loadState(old) && G.day === day && G.cash === cash && G.sites[0].stations && Object.values(G.stations).flat().every(u => u.uid), LOAD_NOTES.join());
  for(let d = 0; d < 500; d++) advance(1, false); ok("and plays on for a year and more", Number.isFinite(G.cash) && Math.abs(reconcile().off) < 0.01); }
for(const [when, old] of Object.entries(OLD_SAVES)){                                   // made by the game as it was that day
  const cash = old.cash, day = old.day, sites = old.sites.length, went = loadState(old);
  ok(`a real save from ${when} loads`, went && G.day === day && G.cash === cash && G.sites.length === sites && !LOAD_NOTES.length, LOAD_NOTES.join());
  if(!went) continue;
  const off = reconcile().off; advance(1, false); openNight(); stepNight(LIVE.S.m + 100); const mid = copy(); ok("  and can be saved in the middle of a night", loadState(mid) && !!LIVE); closeNight();
  for(let d = 0; d < 300; d++){ G.interrupt = null; advance(1, false); } ok("  and plays on", Number.isFinite(G.cash) && Math.abs(reconcile().off - off) < 0.01 && !/undefined|NaN/.test(JSON.stringify(situations())), "day " + G.day); }
begin("suburban-high-street", 41); for(let d = 0; d < 50; d++) advance(1, false);
{ const before = text(), next = copy(); next.v = SAVE_VERSION + 1; ok("a save from a newer game is refused, says so, and changes nothing", !loadState(next) && /newer/.test(LOAD_NOTES[0]) && text() === before);
  const broken = copy(); broken.sites[0].stations = 7; broken.sites[0].cooks = null; ok("a broken save is refused and changes nothing", !loadState(broken) && text() === before, LOAD_NOTES.join());
  ok("something that is not a save is refused", !loadState(null) && !loadState({}) && !loadState({ v:1, sites:[] }) && text() === before);
  const odd = copy(); odd.sites[0].onMenu.push("jellied-moose"); odd.sites[0].prices["jellied-moose"] = 9; odd.sites[0].supplier = "gone-bust"; odd.sites[0].pantry["moose"] = [{ qty:3, day:1 }]; odd.sites[0].threads.push({ uid:"e9999", id:"no-such-event", due:60, state:"waiting", data:{} });
  ok("what the game no longer has is left out and named", loadState(odd) && LOAD_NOTES.length === 4 && !G.onMenu.has("jellied-moose"), LOAD_NOTES.length); advance(3, false); ok("and the rest plays on", Number.isFinite(G.cash)); }
{ // A field added after a save was made has to have a value. Every one is taken out in turn.
  const good = text(), lost = [], needed = new Set(["site", "stations", "cooks", "servers", "seats"]);
  const plays = cut => { const s = JSON.parse(good); cut(s); try { if(!loadState(s)) return "refused"; for(let d = 0; d < 8; d++){ G.interrupt = null; advance(1, false); } SIM.advice(); SIM.restaurant(); SIM.company(); return G.sites.every(s => Number.isFinite(s.rep.standing)) && Number.isFinite(G.cash) ? "" : "not a number"; } catch(e){ return e.message; } };
  const fields = Object.keys(JSON.parse(good).sites[0]), company = Object.keys(JSON.parse(good)).filter(k => !["v", "sites", "day", "cash"].includes(k));
  for(const k of fields){ const went = plays(s => { for(const x of s.sites) delete x[k]; }); if(needed.has(k) ? went !== "refused" : went) lost.push(k + ": " + (went || "played without it")); }
  for(const k of company){ const went = plays(s => { delete s[k]; }); if(went) lost.push("company " + k + ": " + went); }
  for(const [a, b] of [["prices", "margherita"], ["ledger", "labor"], ["rep", "word"], ["rep", "floor"]]){ const went = plays(s => { delete s.sites[0][a][b]; }); if(went) lost.push(a + "." + b + ": " + went); }
  ok(`any of ${fields.length + company.length} saved fields can be missing, or the save is refused`, !lost.length, lost.join("; ")); loadState(JSON.parse(good));
  { const s = JSON.parse(good); for(const x of s.sites){ delete x.taxedTo; delete x.chefIsYou; delete x.rep.floor; } loadState(s);
    ok("and a missing field keeps its old meaning: no back tax, the cook is staff, known as before", taxOwed() === 0 && !G.chefIsYou && G.rep.floor === REP.unknownShare); loadState(JSON.parse(good)); }
  const odd = copy(); odd.sites[0].stations.oven.push({ id:"steam-engine", uid:"m9999", speed:1, foot:10, holds:1 }); ok("a machine the game no longer has is left out and named", loadState(odd) && /steam-engine/.test(LOAD_NOTES.join()) && !G.stations.oven.some(u => u.id === "steam-engine")); loadState(JSON.parse(good)); }
{ // A browser with no room left.
  const kept = {}, was = globalThis.localStorage; let most = Infinity; globalThis.localStorage = { getItem:k => kept[k] || null, setItem(k, v){ if(v.length > most) throw new Error("QuotaExceededError"); kept[k] = v; }, removeItem:k => { delete kept[k]; } };
  const row = G.metrics[G.metrics.length - 1]; for(let i = 0; i < 2000; i++) G.metrics.unshift(Object.assign({}, row)); openNight(); stepNight(LIVE.S.m + 90); most = text().length - 500000;
  ok("a game too long to keep whole is still saved, in the middle of a night", saveGame() && loadGame() && !!LIVE && G.metrics.length === 400 && !LOAD_NOTES.length, LOAD_NOTES.join()); closeNight(); most = 100; const last = kept[SAVE_KEY];
  ok("when nothing fits it says so, and the last save is left alone", saveGame() === false && kept[SAVE_KEY] === last); globalThis.localStorage = was; }
{ // Letting the old rows go changes nothing that happens next.
  begin("suburban-high-street", 46, "neighborhood-standard", 90000); for(let d = 0; d < 640; d++){ G.interrupt = null; advance(1, false); } const at = copy();
  const on = () => { for(let d = 0; d < 60; d++){ G.interrupt = null; advance(1, false); } return JSON.stringify([G.cash, G.rep, G.metrics.slice(-60)]); }; const whole = on(); loadState(at); slimGame(); ok("sixty nights come out the same after the oldest are forgotten", G.metrics.length === 400 && on() === whole, G.metrics.length); }
begin("suburban-high-street", 41); for(let d = 0; d < 50; d++) advance(1, false);
{ openNight(); stepNight(LIVE.S.m + 60); const hurt = copy(); hurt.night = { S:7 }; const day = G.day; ok("a damaged night costs the night, not the game", loadState(hurt) && !LIVE && G.day === day && LOAD_NOTES.length === 1, LOAD_NOTES.join()); }
{ begin("suburban-high-street", 44); for(let d = 0; d < 400; d++) advance(1, false); openNight(); stepNight(LIVE.S.m + 180); print("  size of a save after 400 days, mid-service:", Math.round(text().length / 1024) + " KB"); LIVE = null; }
{ begin("city-center", 45); for(let d = 0; d < 25; d++) advance(1, false); const kept = saveState(), then = JSON.stringify(kept); const on = () => { for(let d = 0; d < 35; d++){ G.interrupt = null; advance(1, false); } return JSON.stringify([G.cash, G.rep, G.metrics.slice(-35)]); };
  const a = on(); ok("playing on does not change what was saved", JSON.stringify(kept) === then); loadState(kept); ok("and thirty-five nights come out the same from it", on() === a); }
print(bad ? `${bad} CHECKS FAILED` : "ALL CHECKS PASS");
