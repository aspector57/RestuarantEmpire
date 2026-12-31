// Events: the first night, only real things, and a diary that never loses a promise.
let failed = 0;
function check(name, ok, got){ print(`  ${ok ? "PASS" : "FAIL"}  ${name}  ${got ?? ""}`); if(!ok) failed++; }
function open(seed, site = 2, concept = 1, chef = "cook", launch = 0){
  chosenChef = chef; LAUNCH_SPEND = launch; LIVE = null; LIVE_DONE = null;
  G = newGame(SITES[site], seed); fitOutOpening(CONCEPTS[concept]);
}
const rich = n => { G.cash += n; G.books.opened += n; };
const reload = () => loadState(JSON.parse(JSON.stringify(saveState())));
const staffed = () => { while(G.cooks.length < 2) G.cooks.push(makeStaff("cook", 0.6)); while(G.servers.length < 2) G.servers.push(makeStaff("server", 0.6)); };
const days = (n, each) => { for(let i = 0; i < n; i++){ if(each) each(i); G.interrupt = null; advance(1, false); } };

// Everything raised is checked against what is really there, all through this file.
const wrong = new Set(), raised = {}, raise0 = raise;
raise = function(S, e, f, t){
  const p = f.party, m = S.m, works = id => everyone().some(x => x.id === id);
  raised[e.id] = (raised[e.id] || 0) + 1;
  if(p && !(p.served && p.at <= m && p.until > m)) wrong.add(`${e.id}: nobody is at that table`);
  if(p && f.dish && e.id !== "off-menu" && !p.plates.some(x => x.dish === f.dish)) wrong.add(`${e.id}: they never had that dish`);
  if(e.id === "birthday-table" && !CELEBRATIONS.has(p.occasion)) wrong.add("birthday-table: nobody has a birthday");
  if(e.id === "wrong-plate" && !p.plates.some(x => x.remade)) wrong.add("wrong-plate: nothing went back");
  if(!e.quiet) for(const id of [f.id, ...(f.staff || [])].filter(Boolean)) if(!works(id)) wrong.add(`${e.id}: that person does not work here`);
  if(f.unit && !(G.stations[f.unit.station] || [])[f.unit.index]) wrong.add(`${e.id}: you do not own that machine`);
  if(f.pid && !G.guests.some(g => g.id === f.pid)) wrong.add(`${e.id}: you do not know that guest`);
  if(m >= 0 && !isOpenAt(Math.floor(m / 60))) wrong.add(`${e.id}: the doors were shut`);
  return raise0(S, e, f, t);
};

// 1. The first dinner always asks something, and new games do not open alike.
{
  const firsts = {}, minutes = new Set(), quiet = []; let n = 0;
  const chefs = ["cook", "master", "restaurateur"];
  for(let i = 0; i < CONCEPTS.length * SITES.length * 2; i++){
    const c = i % CONCEPTS.length, s = Math.floor(i / CONCEPTS.length) % SITES.length;
    open(100 + i * 7, s, c, chefs[i % 3], i % 2 ? 3000 : 0); n++;
    openNight(); let x = null;
    while(LIVE.S.m < LIVE.endM && !x) x = stepNight(LIVE.S.m + 5).decision;
    if(!x) quiet.push(CONCEPTS[c].id + "/" + SITES[s].name); else { firsts[x.kind] = (firsts[x.kind] || 0) + 1; minutes.add(x.opened); }
    closeNight();
  }
  const kinds = Object.keys(firsts).length, most = Math.max(...Object.values(firsts)) / n;
  check("every first night asks something, and stops for it", !quiet.length, quiet.join(" "));
  check("new games open differently", kinds >= 12 && most <= 0.2 && minutes.size >= 15, `${kinds} openings over ${n} games, commonest ${Math.round(most * 100)}%, ${minutes.size} different minutes`);
  const order = []; RECENT_OPENINGS = [];
  for(let i = 0; i < 12; i++){ open(5000 + i); advance(1, false); const id = openingSeen(); order.push(id); RECENT_OPENINGS = [id, ...RECENT_OPENINGS.filter(x => x !== id)].slice(0, 6); }
  RECENT_OPENINGS = [];
  const again = order.filter((id, i) => order.slice(Math.max(0, i - 4), i).includes(id)).length;
  check("one person starting again and again does not see the same one", again <= 1, `${new Set(order).size} different in 12, ${again} repeats within four games`);
}

// 2. Watched and left alone is the same night as skipped.
{
  const run = watched => {
    open(555);
    for(let d = 0; d < 40; d++){ G.interrupt = null; staffed(); if(watched && openNight()){ while(LIVE.S.m < LIVE.endM) stepNight(LIVE.S.m + 7); closeNight(); } else advance(1, false); }
    return JSON.stringify([Math.round(G.cash * 100), G.rep.standing, G.rep.word, G.guests.length, G.threads.map(t => [t.uid, t.id, t.due, t.state]), G.diary.length]);
  };
  const a = run(true), b = run(false);
  check("watched and ignored equals skipped", a === b, a === b ? "40 nights" : `${a} | ${b}`);
}

// 3. The diary: every promise ends, once, whatever gets in the way.
{
  open(70); rich(200000); staffed(); days(12, staffed);
  G.threads = []; G.diary = [];
  const cook = G.cooks.at(-1);
  const want = [ later("booked", 1, { seats:4, deposit:60, who:"the choir", comes:true, extra:0 }), later("booked", 1, { seats:2, deposit:0, who:"two sisters", comes:true, extra:0 }),
                 later("catering-day", 1, { who:"the bank", guests:10, fee:300 }), later("raise-due", 1, { id:cook.id, who:cook.name, to:cook.wage + 1 }),
                 later("festival-day", 1, { stall:false }), later("trial-result", 1, { id:cook.id, who:cook.name, secret:SECRETS[0].id, idea:SECRETS[0].name, dish:SECRETS[0].dish }) ];
  bankIt("deposits", 60);
  check("each entry has a name of its own", new Set(want.map(t => t.uid)).size === want.length);
  days(1); reload(); days(10, staffed);
  const ended = uid => G.diary.filter(x => x.uid === uid), lost = want.filter(t => ended(t.uid).length !== 1 && !G.threads.some(x => x.uid === t.uid));
  check("six promises on one night, and none is lost", !lost.length && want.every(t => ended(t.uid).length === 1), want.map(t => `${t.id}: ${(ended(t.uid)[0] || {}).state}`).join(", "));
  check("no deposit is still being held for a booking that is over", Math.abs(depositsHeld() - G.threads.reduce((a, t) => a + (t.data.deposit || 0), 0)) < 0.01, depositsHeld());
}
{
  open(71); rich(200000); staffed(); days(3, staffed);
  const p = makeStaff("cook", 0.6); G.cooks.push(p);
  const t = later("raise-due", 2, { id:p.id, who:p.name, to:p.wage + 1 }); letGo(p); days(4, staffed);
  const end = G.diary.find(x => x.uid === t.uid);
  check("a promise to somebody who has left is closed, and says why", end && end.state === "cancelled" && /left/.test(end.why), end && end.why);
}
{
  open(72); rich(400000); staffed(); openSite(SITES[2]); G.active = 1; staffed();
  bankIt("deposits", 60); later("booked", 5, { seats:6, deposit:60, who:"the choir", comes:true });
  const held = depositsHeld(), goodbye = G.log.length; G.active = 0; sellSite(1);
  check("selling up gives deposits back", held === 60 && depositsHeld() === 0 && G.log.slice(0, G.log.length - goodbye).some(x => /Gave back/.test(x.text)));
}
{
  // Shut on the night: the party still has its table on the next one.
  open(73); rich(100000); staffed(); days(2, staffed);
  const t = later("booked", 1, { seats:4, deposit:0, who:"the choir", comes:true }), was = G.windows;
  G.windows = []; days(3); const waiting = G.threads.some(x => x.uid === t.uid); G.windows = was; days(2, staffed);
  check("a booking waits for a restaurant that is shut", waiting && G.diary.some(x => x.uid === t.uid && x.state === "done"));
  const wine = CONCEPTS.findIndex(c => c.id === "wine-bar"); open(74, 1, wine); staffed(); const u = later("booked", 1, { seats:2, deposit:0, who:"night owls", comes:true }); days(3, staffed);
  check("and one that trades past midnight still seats them", G.diary.some(x => x.uid === u.uid && x.state === "done"));
}
{
  // Saved in the middle of everything, on many nights, and nothing is asked twice or dropped.
  const play = saves => { open(75); rich(50000); for(let d = 0; d < 60; d++){ staffed(); G.interrupt = null; advance(1, false); if(saves && d % 3 === 0) reload(); }
    return JSON.stringify([Math.round(G.cash), G.threads.map(t => t.uid + t.id + t.state), G.diary.map(t => t.uid + t.state)]); };
  const a = play(false), b = play(true);
  check("saving and loading changes nothing", a === b, a === b ? "60 nights, saved 20 times" : a.slice(0, 200) + " | " + b.slice(0, 200));
}

// 4. A deposit is theirs until they have eaten, and is paid once.
{
  open(80); rich(100000); staffed(); days(10, staffed); G.threads = [];
  const S = openService(); S.m = openHoursRange().from + 60;
  onNight(S, () => {
    bankIt("deposits", 60);
    const cash = G.cash, tax = G.tax.base, lines = G.ledger.revenue, rev = S.d.revenue;
    eventById("booked").choices(S, { seats:6, deposit:60, who:"the choir", comes:true })[0].run();
    const bill = S.d.revenue - rev;
    check("a deposit comes off the bill", bill > 60 && Math.abs((G.cash - cash) + 60) < 0.01 && depositsHeld() === 0, `bill $${Math.round(bill)}, of which $${Math.round(bill - 60)} is left to pay`);
    bankIt("deposits", 60); const c2 = G.cash;
    eventById("booked").choices(S, { seats:6, deposit:60, who:"nobody", comes:false })[0].run();
    check("and is only yours if they never come", G.cash === c2 && depositsHeld() === 0 && G.ledger.revenue - lines === 60);
  });
}

// 5. A review is of the dinner they had.
{
  const posts = [];
  for(let s = 0; s < 40; s++){
    open(900 + s, s % 4, s % CONCEPTS.length); G.cooks[0].skill = s % 2 ? 0.9 : 0.05; G.supplier = s % 2 ? "premium-harvest" : "budget-wholesale";
    for(let d = 0; d < 8 && !posts[s]; d++){
      staffed(); if(!openNight()) break;
      while(LIVE.S.m < LIVE.endM && !posts[s]){ stepNight(LIVE.S.m + 5);
        onNight(LIVE.S, () => { const S = LIVE.S, f = eventById("blogger").when(S); if(f){ eventById("blogger").choices(S, f)[1].run(); const t = G.threads.at(-1);
          posts[s] = { score:t.data.score, real:f.party.seen.score, text:eventById("post").choices(S, t.data)[0].run() }; } }); }
      closeNight(); G.interrupt = null;
    }
  }
  const all = posts.filter(Boolean), good = all.filter(p => /Worth crossing/.test(p.text)), bad = all.filter(p => /not there yet/.test(p.text));
  check("the blogger writes about their own dinner", all.length > 25 && all.every(p => p.score === p.real) && good.every(p => p.score >= 0.66) && bad.every(p => p.score < 0.54) && good.length > 3 && bad.length > 3,
        `${all.length} posts: ${good.length} good, ${bad.length} bad`);
}

// 6. Orders, managers, silence, and what a screen is given.
{
  open(7); for(const e of HOUSE_EVENTS) if(e.routine) setPolicy(e.id, 0);
  let asked = 0, open_ = 0, stops = 0, plain = true;
  for(let d = 0; d < 60; d++){
    staffed(); if(!openNight()) break;
    while(LIVE.S.m < LIVE.endM){ const x = stepNight(LIVE.S.m + 5).decision; if(x && LIVE.S.m){ stops++; }
      for(const v of situations()){ open_ = Math.max(open_, LIVE.S.open.length); if(eventById(v.id).routine) asked++; plain = plain && JSON.stringify(JSON.parse(JSON.stringify(v))) === JSON.stringify(v) && v.choices.length > 1 && v.expires !== undefined; } }
    closeNight(); G.interrupt = null;
  }
  check("a standing order means not being asked", asked === 0, asked);
  check("almost nothing stops the clock", stops <= 2, `${stops} stops in 60 watched nights`);
  check("a situation is plain data with everything on it", plain);
  const n = G.threads.length; reload(); check("orders survive a save", Object.keys(G.policies).length > 0 && G.threads.length === n);
}
{
  open(8); rich(100000); staffed(); days(20, staffed); G.threads = [];
  const p = makeStaff("server", 0.6); G.servers.push(p);
  toTheDesk({ kind:"raise", uid:eventId(), data:{ id:p.id, who:p.name } });
  const before = situations().filter(x => x.id === "raise"); reload(); const after = situations().filter(x => x.id === "raise");
  check("a question waits on the desk, through a save", before.length === 1 && after.length === 1 && after[0].uid === before[0].uid && after[0].until > G.day);
  const them = everyone().find(x => x.id === p.id), wage = them.wage; answerSituation(after[0].uid, 0);
  check("can be answered from there, once", everyone().find(x => x.id === p.id).wage > wage && !situations().some(x => x.id === "raise") && answerSituation(after[0].uid, 0) === null);
  toTheDesk({ kind:"raise", uid:eventId(), data:{ id:p.id, who:p.name } }); const t = G.threads.at(-1), mood = 0; days(9, () => { staffed(); if(!everyone().some(x => x.id === p.id)) G.servers.push(them); });
  check("and silence has a cost", G.diary.some(x => x.uid === t.uid && (x.state === "lapsed" || x.state === "cancelled")), (G.diary.find(x => x.uid === t.uid) || {}).why);
}

check("nothing anywhere was about something that was not there", !wrong.size, [...wrong].join("; ") || `${Object.values(raised).reduce((a, b) => a + b, 0)} events, ${Object.keys(raised).length} kinds`);
// Two problems taking turns are still only two problems.
{
  const real = checkInterrupts; let night = 0, stops = 0, cards = 0;
  checkInterrupts = () => ({ kind:night % 2 ? "price" : "room", title:`${night} parties`, body:"", why:"", acts:[] });
  open(4); staffed(); rich(100000);
  for(night = 0; night < 120; night++){ staffed(); G.interrupt = null; const m = rivalMove(); if(m && m.acts.length) m.acts.at(-1).fn(); advance(1, true); if(G.interrupt && /price|room/.test(G.interrupt.kind)) cards++; if(night === 60) reload(); }
  check("the same two problems do not stop every day for four months", cards >= 4 && cards <= 8, cards + " stops in 120 days");
  checkInterrupts = real;
}

print(failed ? `${failed} CHECKS FAILED` : "ALL CHECKS PASSED");
