// Guests remember, come back for reasons, have occasions, and never change what watching does.
let fails = 0;
const check = (what, ok, detail) => { if(!ok) fails++; print(`  ${ok ? "PASS" : "FAIL"}  ${what}  ${detail || ""}`); };
function open(seed, siteId){
  chosenChef = "cook"; LAUNCH_SPEND = 0;
  G = newGame(SITES.find(s => s.id === (siteId || "suburban-high-street")), seed);
  fitOutOpening(CONCEPTS.find(c => c.id === "neighborhood-standard"));
  G.cash = 100000;
}
function run(days){
  const cooks = G.cooks.slice(), servers = G.servers.slice();
  for(let d = 0; d < days; d++){ G.cooks = cooks.slice(); G.servers = servers.slice(); G.interrupt = null; advance(1, false); }
}
const stranger = extra => Object.assign({ id:null, kind:"Local", size:2, taste:"classic", patience:30,
                                          dish:"margherita", mood:"delighted", occasion:null, why:null }, extra);
const night = visits => guestsAfterService({ visits, luck: rng(1) });

open(5);
const p = newGuest(stranger(), rng(3));
check("a face keeps their own details", p.favorite === "margherita" && p.budget >= G.prices.margherita && p.patience === 30);
const visit = (mood, extra) => night([stranger(Object.assign({ id:p.id, mood }, extra))]);
const closeness = p.loyalty; visit("delighted");
check("a good night brings them closer and sooner", p.loyalty > closeness && p.visits === 2 && p.next - G.day < p.every * 1.3);
visit("delighted"); visit("delighted");
check("and makes a regular", isRegular(p));
check("who orders their usual", guestOrder(p, menuFor("dinner")).dish.id === "margherita");
G.prices.margherita = p.budget + 5;
check("unless it is past their budget", guestOrder(p, menuFor("dinner")).dish === null);
const item = advise().find(x => x.id === "regular");
check("the Advisor raises it, with the fix", !!item && item.acts.length === 1, item && item.head);
item.acts[0].fn();
check("which fixes it", guestAtRisk() === null);
const name = G.rep.standing; visit("upset"); visit("upset"); visit("upset"); visit("upset"); visit("upset");
check("enough bad nights and they are gone, and say so", !G.guests.includes(p) && G.rep.standing < name &&
      G.log.some(x => /stopped coming/.test(x.text)));

open(5);
const q = newGuest(stranger({ kind:"RomanticCouple" }), rng(3));
check("couples have an anniversary", q.anniversary != null && q.birthday >= 0);
q.anniversary = yearDay(G.day); q.next = G.day + 40;
let came = 0;
for(let i = 0; i < 20; i++) came += guestsExpected({ luck: rng(i + 1) }).length;
check("and usually come in on it", came >= 10, came + "/20");

open(9); G.critic = { next:0 };
G.rep.meals = G.rep.word = 40000;
const S = openService(); S.events = []; runMinutes(S, 0, 1440);
const critic = S.visits.filter(v => v.critic);
check("a critic comes once", critic.length === 1);
finishService(S);
if(critic.length && critic[0].mood !== "turned_away"){
  const before = G.rep.standing; const review = G.critic.review;
  review.score = 0.9; G.day = review.due; night([]);
  check("and their review moves your name", G.rep.standing > before && G.log.some(x => /food critic/.test(x.text)));
}

open(9); run(120);
check("strangers become faces", G.guests.length > 5, G.guests.length + " remembered");
check("and some become regulars", G.guests.some(isRegular), G.guests.filter(isRegular).length + " regulars");
const saved = JSON.stringify(saveState());
loadState(JSON.parse(saved));
check("they survive save and load", JSON.stringify(saveState().sites) === JSON.stringify(JSON.parse(saved).sites));

// Watched and skipped, over the same month.
const month = watched => {
  open(21); G.treats = true;
  for(let d = 0; d < 30; d++){
    G.interrupt = null;
    if(watched){ openNight(); while(LIVE && !LIVE.done && LIVE.S.m < LIVE.endM){ stepNight(LIVE.S.m + 11); if(LIVE.S.decision) LIVE.S.decision = null; } closeNight(); }
    else advance(1, false);
  }
  return JSON.stringify([G.cash, G.rep.standing, G.guests]);
};
const skipped = month(false);
check("watched and skipped remember the same people", month(true) === skipped);

open(21); run(60);
for(const g of G.guests.slice(0, 8)) g.next = G.day;
const night1 = openNight(); const events = [];
for(let i = 0; i < 200 && LIVE && LIVE.S.m < LIVE.endM; i++) events.push(...stepNight(LIVE.S.m + 5).events);
events.push(...closeNight().events);
const types = new Set(events.map(e => e.type));
check("the room is told how people feel", types.has("mood") && types.has("action"));
check("every party that arrives has a mood", events.filter(e => e.type === "arrived")
      .every(a => events.some(e => e.type === "mood" && e.party === a.party)));
const names = events.filter(e => e.type === "arrived");
check("everybody gives a name, and has a card", names.every(e => / /.test(e.name) && e.profile && e.profile.sort) && new Set(names.map(e => e.name)).size > names.length * 0.8);
open(5); const given = newGuest(stranger({ name:"Tomas Pike" }), rng(3));
check("and keeps it when they come back", given.name === "Tomas Pike");
check("known guests are named on arrival", events.some(e => e.type === "arrived" && e.known), "");

open(9);
loadState((() => { const s = saveState(); delete s.sites[0].guests;
  s.sites[0].regulars = [{ name:"Old Friend", dish:"margherita", price:18, food:3, every:7, next:9, since:1, visits:6 }]; return s; })());
const friend = G.guests.filter(p => !isFamily(p));
check("old saves keep their regulars", friend.length === 1 && friend[0].name === "Old Friend" && isRegular(friend[0]) && !G.sites[0].regulars);
check("and the three couples join an old save", G.guests.filter(isFamily).length === 3);

/* THE THREE COUPLES: always themselves, always two, never lost, and no help to the restaurant's fortunes. */
const family = () => G.guests.filter(isFamily);
open(5);
check("a new game knows the three couples", family().map(fullName).sort().join() === "Jess and Aaron,Mitch and Patty,Zach and Caroline");
for(let i = 0; i < 12; i++) night(family().map(f => stranger({ id:f.id, mood:"upset" })));
check("no run of bad nights loses them", family().length === 3);
const nameWas = G.rep.standing, wordWas = G.rep.word, spirits = G.servers.map(x => x.morale).join();
for(let i = 0; i < 20; i++) night(family().map(f => stranger({ id:f.id, mood:"delighted", server:G.servers[0].id })));
check("they become regulars", family().every(isRegular));
check("and it is no advantage: not to your name, your servers or a goal", G.rep.standing === nameWas && G.rep.word === wordWas &&
      G.servers.map(x => x.morale).join() === spirits && regularsBest() === 0);
open(5); const sizes = {}, metAt = {};
for(let d = 0; d < 30; d++){
  const keep = [G.cooks.slice(), G.servers.slice()];
  openNight(); const seen = [];
  for(let i = 0; i < 400 && LIVE && LIVE.S.m < LIVE.endM; i++) seen.push(...stepNight(LIVE.S.m + 5).events);
  seen.push(...closeNight().events);
  [G.cooks, G.servers] = keep; G.interrupt = null;
  for(const e of seen) if(e.type === "arrived" && e.known && FAMILY.some(f => f.id === e.known.id)){ (sizes[e.known.id] = sizes[e.known.id] || []).push(e.size); metAt[e.known.id] = metAt[e.known.id] || d; }
}
check("all three come in within a month, and always as two", Object.keys(sizes).length === 3 && Object.values(sizes).flat().every(n => n === 2), JSON.stringify(sizes));
const kept = JSON.stringify(family()); loadState(JSON.parse(JSON.stringify(saveState())));
check("a saved game keeps them as they were", JSON.stringify(family()) === kept);

print("");
print("CALL THEM WHAT YOU LIKE");
const playNight = rename => {
  open(5); G.day = 9; G.rep.word = 20000; openNight();
  const seen = []; let who = null, no;
  while(LIVE && LIVE.S.m < LIVE.endM){
    const r = stepNight(LIVE.S.m + 5); seen.push(...r.events);
    const first = r.events.find(e => e.type === "arrived" && !e.known);
    if(rename && !who && first){ who = first; no = renameGuest({ party:first.party, name:"  Pickle <b>Jones " }); loadState(JSON.parse(JSON.stringify(saveState()))); seen.push(...stepNight(LIVE.S.m).events); }
  }
  const names = LIVE.S.names, told = LIVE.S.told.slice(), room = roomNow();
  seen.push(...closeNight().events);
  return { cash:G.cash, standing:G.rep.standing, covers:seen.filter(e => e.type === "seated").map(e => e.party + "/" + e.size).join(), who, no, names, told, room };
};
const plain = playNight(false), named = playNight(true);
check("a stranger can be renamed at the table, mid-service, and a save keeps it", !named.no && named.names[named.who.party] === "Pickle bJones", JSON.stringify(named.names));
check("the room hears of it once", named.told.filter(e => e.type === "renamed").length === 1);
check("and nothing else about the night changes", plain.cash === named.cash && plain.standing === named.standing && plain.covers === named.covers, `${plain.cash} ${named.cash}`);
open(5);
night([stranger({ party:1, name:"Nora Quinn", mood:"delighted", occasion:"birthday" })]);
let nora = null;
for(let i = 0; i < 30 && !nora; i++){ night([stranger({ party:i, name:"Nora Quinn", mood:"delighted", occasion:"birthday" })]); nora = G.guests.find(p => p.name === "Nora Quinn"); }
const before = looksOf(nora.look || nora.name);
check("somebody you know keeps their new name", !renameGuest({ id:nora.id, name:"Captain Nora" }) && guestBook().some(g => g.name === "Captain Nora" && g.id === nora.id));
check("and still looks like themselves", JSON.stringify(looksOf(nora.look || nora.name)) === JSON.stringify(before) && before.body === "woman");
loadState(JSON.parse(JSON.stringify(saveState())));
nora = G.guests.find(p => p.id === nora.id);
check("after a save too", nora.name === "Captain Nora" && nora.look === "Nora Quinn");
check("friends, blanks and names already taken are refused", !!renameGuest({ id:"jess-aaron", name:"Bob" }) && !!renameGuest({ id:nora.id, name:"  " }) && !!renameGuest({ id:G.guests.find(p => p.id === "zach-caroline").id, name:"Captain Nora" }));
check("there are enough names to go round", new Set(Array.from({ length:400 }, (_, i) => strangerName({ site:0 }, i))).size > 350, String(new Set(Array.from({ length:400 }, (_, i) => strangerName({ site:0 }, i))).size) + " of 400");

for(const site of ["suburban-high-street", "nightlife-quarter"]){
  let cash = 0, kept = 0, regulars = 0, lost = 0, stand = 0;
  for(let seed = 1; seed <= 4; seed++){
    open(seed * 13, site); run(365);
    cash += G.cash - 100000; kept += G.guests.length; regulars += G.guests.filter(isRegular).length;
    lost += G.log.filter(x => /stopped coming/.test(x.text)).length; stand += G.rep.standing;
  }
  print(`    ${site}, one year: cash ${Math.round(cash/4)}, standing ${Math.round(stand*25)}, ${kept/4} known, ${regulars/4} regulars, ${lost/4} lost`);
}
print(fails ? `${fails} CHECKS FAILED` : "ALL CHECKS PASSED");
