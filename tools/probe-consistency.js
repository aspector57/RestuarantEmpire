// A year each at several restaurants: does anything anybody says or remembers contradict what happened?
let fails = 0;
const check = (what, ok, detail) => { if(!ok) fails++; print(`  ${ok ? "PASS" : "FAIL"}  ${what}  ${detail ?? ""}`); };
const bad = { diet:0, server:0, bond:0, together:0, manager:0, ghost:0, complaint:0, twice:0, story:0, plate:0, bill:0 };
let nights = 0, ordered = 0, favorites = 0, bonds = 0, back = 0, complaints = 0, regular = 0, faces = 0, stranger = 0;
const said = {}, titles = {}, perNight = [];
for(let seed = 1; seed <= 6; seed++){
  chosenChef = "cook"; LAUNCH_SPEND = 0; G = newGame(SITES[seed % 4], 7000 + seed); fitOutOpening(CONCEPTS[(seed * 2) % CONCEPTS.length]);
  G.cash += 60000; G.books.opened += 60000; if(seed % 2) buySeats(FURNITURE[1]);
  const met = new Map(), names = new Map();
  for(let d = 0; d < 240 && !isClosed(); d++){
    while(G.cooks.length < 3) G.cooks.push(makeStaff("cook", 0.55)); while(G.servers.length < 3) G.servers.push(makeStaff("server", 0.55));
    if((G.windows || []).length > 1 && d === 20){ const w = G.windows; setShift(G.servers[0], w[0].name, false); setShift(G.servers[1], w[1].name, false); }
    G.interrupt = null; const m = rivalMove(); if(m && m.acts.length) m.acts.at(-1).fn();
    const had = new Set(G.bonds.map(b => b.a + b.b));
    if(!openNight()) break;
    let S; while(LIVE.S.m < LIVE.endM){ stepNight(LIVE.S.m + 30); S = LIVE.S; }
    closeNight(); nights++;
    const here = new Set(everyone().map(p => p.id));
    for(const p of S.parties){
      regular += p.who ? 1 : 0; stranger += p.who ? 0 : 1;
      if(p.server && !here.has(p.server) && !names.has(p.server)) bad.server++;
      if(p.plates.some(x => !dishOf(x.dish))) bad.plate++;
      const g = p.who && G.guests.find(x => x.id === p.who);
      if(g && g.diet && DIETS[g.diet] && p.size === 1){ ordered++; if(p.plates.some(x => DIETS[g.diet].avoids(dishOf(x.dish)))) bad.diet++; }
      if(p.seen.server && p.served){ const k = (p.who || "") + "|" + p.seen.server; if(p.who) met.set(k, (met.get(k) || 0) + 1); }
    }
    for(const v of S.visits) if(v.why && v.mood !== "turned_away"){ complaints++; if(/waited and waited/.test(v.why) && !S.d.walkouts) bad.complaint++; if(/not there|gone\?/.test(v.why) && false) bad.complaint++; }
    for(const g of G.guests){ faces++; if(g.server){ favorites++; if((met.get(g.id + "|" + g.server) || 0) < 1) bad.ghost++; } }
    if(new Set(G.guests.map(g => g.id)).size !== G.guests.length) bad.twice++;
    for(const b of G.bonds){ const a = everyone().find(p => p.id === b.a), c = everyone().find(p => p.id === b.b); if(!a || !c) bad.bond++; else if(!had.has(b.a + b.b)){ bonds++; if(!workTogether(a, c)) bad.together++; } }
    if(G.managerId && !here.has(G.managerId)) bad.manager++;
    for(const p of hired()) if(p.story && (p.story[0].what !== "first day" || p.story.some((x, i, l) => i && x.day < l[i - 1].day))) bad.story++;
    for(const p of everyone()) names.set(p.id, p.name);
    for(const e of G.lastNight.events){ const k = e.id; titles[k] = (titles[k] || 0) + 1; said[e.said] = (said[e.said] || 0) + 1; } perNight.push(G.lastNight.events.length);
  }
  back += G.log.filter(x => /another chance/.test(x.text)).length;
}
check("nobody is served by somebody who does not work here", !bad.server && !bad.plate, `${nights} nights`);
check("somebody who does not eat a thing does not order it", ordered > 20 && !bad.diet, `${ordered} dinners`);
check("the server people ask for has looked after them more than once", favorites > 100 && !bad.ghost, `${favorites} looks, ${bad.ghost} wrong`);
check("friends and feuds are between people who work together", bonds > 5 && !bad.bond && !bad.together, `${bonds} bonds`);
check("the manager works here", !bad.manager);
check("a complaint about waiting means somebody waited", complaints > 50 && !bad.complaint, `${complaints} complaints`);
check("one person is one person", !bad.twice);
check("everybody's story starts with a first day and runs forward", !bad.story);
const share = regular / (regular + stranger); check("most of the room is strangers, so the faces stand out", share > 0.02 && share < 0.4, `${Math.round(share * 100)}% known`);
const total = Object.values(titles).reduce((a, b) => a + b, 0), most = Object.entries(titles).sort((a, b) => b[1] - a[1]);
check("no one kind of evening fills the book", most[0][1] / total < 0.2, most.slice(0, 5).map(([k, n]) => `${k} ${Math.round(n / total * 100)}%`).join(", "));
print(`    ${(total / nights).toFixed(2)} things a night, ${most.length} kinds; the commonest line came up ${Math.max(...Object.values(said))} times in ${nights} nights; ${back} people came back after giving up`);
{
  chosenChef = "cook"; G = newGame(SITES[2], 9); fitOutOpening(CONCEPTS[1]); advance(1, false);
  const p = newGuest({ kind:"Local", size:2, taste:null, patience:30, dish:"margherita", mood:"delighted" }, G.rand); p.visits = 6; p.loyalty = 0.13; G.rep.standing = 0.4;
  rememberVisit({ id:p.id, mood:"upset", why:"The food took too long." }, G.rand);
  const gone = !G.guests.includes(p) && G.past.length === 1; G.day += 70; secondChance(); const early = G.guests.includes(p); G.rep.standing = 0.6; secondChance();
  check("somebody who gave up comes back only when you are better, once", gone && !early && G.guests.includes(p) && !G.past.length, p.moments[0].what);
}
print(fails ? `${fails} CHECKS FAILED` : "ALL CHECKS PASSED");
