/* A renderer with no pictures. It uses SIM and nothing else, the way the 3D room will, on rooms a player
   might really build. If this passes and the 3D room is wrong, the fault is in the drawing. */
let bad = 0; const ok = (name, pass, more = "") => { if(!pass) bad++; print(pass ? "  pass" : "  FAIL", name, more); };
const J = x => JSON.stringify(x);
const tables = (list, seats = 2) => list.map((at, i) => ({ id:"t" + (i + 1), at, seats }));
const machines = () => { const n = {}; return SIM.restaurant().machines.map(m => ({ station:m.station, id:`${m.station}-${n[m.station] = (n[m.station] || 0) + 1}` })); };
const kitchen = (z = 0, from = 0) => machines().map((m, i) => ({ ...m, at:[from + i, z] }));

/* Rooms. Twelve seats, two or three machines and storage to begin with. */
const PLANS = {
  tidy: () => ({ version:1, width:9, depth:9, entrance:[4,8], pass:[4,2], tables:tables([[0,4],[1,4],[3,4],[5,4],[6,4],[8,4]]), stations:kitchen() }),
  "tables pushed together": () => ({ version:1, width:9, depth:9, entrance:[4,8], pass:[4,2], tables:tables([[2,5],[3,5],[4,5],[2,6],[3,6],[4,6]]), stations:kitchen() }),
  "a long thin room": () => ({ version:1, width:9, depth:40, entrance:[4,39], pass:[4,2], tables:tables([[1,34],[3,34],[5,34],[7,34],[1,37],[7,37]]), stations:kitchen() }),
  "behind a wall": () => ({ version:1, width:15, depth:14, entrance:[7,13], pass:[7,2], blocked:Array.from({ length:14 }, (_, x) => [x, 7]), tables:tables([[1,10],[3,10],[5,10],[7,10],[9,10],[11,10]]), stations:kitchen() }),
  "the cold store at the far end": () => { const p = PLANS.tidy(); p.width = 34; for(const s of p.stations) if(s.station === "cold-storage") s.at = [33, 0]; return p; }
};

/* The renderer: keeps its own idea of who is where, from events alone. */
function Renderer(){
  const r = { parties:{}, taken:{}, last:null, seen:new Set(), twice:0, unknown:[] };
  r.take = events => { for(const e of events){
    if(r.seen.has(e.key)){ r.twice++; continue; } r.seen.add(e.key); r.last = e.key;
    if(e.type === "arrived") r.parties[e.party] = "arriving";
    else if(e.type === "seated"){ r.parties[e.party] = "seated"; for(const t of e.tables || []){ if(r.taken[t]) r.unknown.push(`${t} was already taken`); r.taken[t] = e.party; } }
    else if(e.type === "ordered") r.parties[e.party] = "waiting";
    else if(e.type === "plate_served") r.parties[e.party] = "eating";
    else if(e.type === "turned_away" || e.type === "party_left") delete r.parties[e.party];
    else if(e.type === "table_free") for(const t of e.tables || []) if(r.taken[t] === e.party) delete r.taken[t];
  } };
  r.restore = room => { r.parties = {}; r.taken = {}; for(const p of room.parties) r.parties[p.party] = p.stage; for(const t of room.tables) r.taken[t.id] = t.party; r.last = room.lastEvent; };
  r.same = room => J(Object.entries(r.parties).sort()) === J(room.parties.map(p => [String(p.party), p.stage]).sort()) && J(Object.entries(r.taken).sort()) === J(room.tables.map(t => [t.id, t.party]).sort());
  return r;
}
const safely = r => { if(r && r.stopped) SIM.answer(r.stopped.uid, r.stopped.safe); };

print("ROOMS");
for(const [name, plan] of Object.entries(PLANS)){
  SIM.start({ street:"suburban-high-street", seed:77 }); const p = plan(), set = SIM.do("setFloorPlan", { plan:p });
  if(!set.ok){ ok(name, false, set.why); continue; }
  let nights = 0, wrong = "", expected = 0, served = 0;
  const T = new Set(p.tables.map(t => t.id)), M = {}; for(const s of p.stations) M[s.station] = (M[s.station] || 0) + 1;
  for(let d = 0; d < 24 && !wrong; d++){
    const f = SIM.restaurant().forecast, room = Renderer(); if(d >= 4) expected += f.covers;
    if(!SIM.open()) { wrong = "did not open"; break; }
    const staff = SIM.restaurant();
    for(let done = false; !done && !wrong; ){
      const r = SIM.step(SIM.room().minute + 6); safely(r); done = r.done; room.take(r.events); const now = SIM.room();
      if(!room.same(now)) wrong = "the events and the room disagree";
      for(const e of r.events){
        if(e.tables && e.tables.some(t => !T.has(t))) wrong = "a table that is not in the plan";
        if(e.type === "cook_started" && !(e.unit < staff.machines.filter(m => m.station === e.station).length && staff.machines.some(m => m.id === e.machine && m.index === e.unit))) wrong = "a machine that is not there";
        if(e.server != null && !staff.servers.some(p => p.id === e.server)) wrong = "a server who is not there";
        if(e.cook != null && !staff.cooks.some(p => p.id === e.cook)) wrong = "a cook who is not there";
      }
    }
    const end = SIM.close(); room.take(end.events); if(room.twice || room.unknown.length) wrong = wrong || room.unknown[0] || "an event came twice"; if(d >= 4) served += end.day.covers;
    if(Object.keys(room.parties).length) wrong = wrong || "somebody never left"; nights++;
  }
  ok(`${name}: ${nights} nights drawn from events alone`, !wrong, wrong);
  for(const seed of [78, 79]){ SIM.start({ street:"suburban-high-street", seed }); SIM.do("setFloorPlan", { plan:plan() });   // more nights: three parties a night is a small sample
    for(let d = 0; d < 44; d++){ G.interrupt = null; const f = SIM.restaurant().forecast; SIM.skip(1); if(d >= 4){ expected += f.covers; served += G.metrics[G.metrics.length - 1].covers; } } }
  ok(`${name}: the forecast is within a third`, Math.abs(expected / served - 1) < 0.34, `expected ${Math.round(expected / 100)} a night, served ${Math.round(served / 100)}`);
}

print("ROOMS THAT CANNOT WORK");
SIM.start({ seed:3 });
const no = (name, change) => { const p = PLANS.tidy(); change(p); const r = SIM.do("setFloorPlan", { plan:p }); ok(name, !r.ok && r.why.length > 10, r.why); };
no("an oven walled in", p => { p.blocked = [[0,1]]; p.stations.forEach((s, i) => s.at = [i * 2, 0]); p.blocked = [[0,1],[1,0]]; });
no("a table nobody can reach", p => { p.blocked = [[0,3],[1,3],[2,4],[0,5],[1,5]]; });
no("more tables than you own", p => { for(let x = 0; x < 9; x++) p.tables.push({ id:"extra" + x, at:[x,6], seats:6 }); });
no("two things in one place", p => { p.tables[1].at = p.tables[0].at; });

print("CATCHING UP");
SIM.start({ street:"nightlife-quarter", concept:"neighborhood-standard", seed:12 }); SIM.do("setFloorPlan", { plan:PLANS.tidy() }); SIM.skip(6); SIM.open();
{ const a = Renderer(); let lost = 0;
  for(let k = 0; k < 20; k++){ const r = SIM.step(SIM.room().minute + 7); safely(r); if(k % 3) lost += r.events.length; else a.take(SIM.eventsAfter(a.last)); }   // two steps in three never arrive
  a.take(SIM.eventsAfter(a.last)); ok("missed events can be asked for again", a.same(SIM.room()) && !a.unknown.length, `${lost} were lost`);
  const b = Renderer(); b.restore(SIM.room()); const r = SIM.step(SIM.room().minute + 10); safely(r); b.take(r.events); ok("a room drawn afresh from room() carries on", b.same(SIM.room()));
  const c = Renderer(), saved = SIM.save(); SIM.close(); SIM.skip(3); const back = SIM.load(saved); c.restore(back.room); const r2 = SIM.step(SIM.room().minute + 10); safely(r2); c.take(r2.events); ok("and so does one from a save", back.ok && c.same(SIM.room())); }

print("ONCE ONLY");
{ SIM.start({ seed:5, street:"suburban-high-street" }); G.cash += 30000; G.books.opened += 30000; const cash = SIM.company().cash;
  const a = SIM.do("buyMachine", { model:"oven-secondhand" }, "click-1"), b = SIM.do("buyMachine", { model:"oven-secondhand" }, "click-1");
  ok("one click buys one oven, however often it is sent", a.ok && b.ok && b.repeat && SIM.company().cash === cash + a.cash && SIM.restaurant().machines.filter(m => m.station === "oven").length === 2);
  let uid = null; for(let d = 0; d < 40 && !uid; d++){ SIM.open(); for(let r; !uid && (r = SIM.step(SIM.room().minute + 3)); ){ const x = SIM.situations().find(x => x.opened != null); if(x) uid = x; if(r.done) break; } if(!uid) SIM.close(); }
  const first = SIM.answer(uid.uid, 0), money = SIM.company().cash, second = SIM.answer(uid.uid, 0); ok("a question is answered once", first.ok && !second.ok && SIM.company().cash === money, first.said);
  const room = SIM.room(), rest = SIM.restaurant(); room.parties.length = 0; room.tonight.covers = 9999; rest.menu[0].price = 0; rest.floorPlan = {}; const co = SIM.company(); co.cash = 1e9; ok("changing what you were given changes nothing", SIM.room().tonight.covers !== 9999 && SIM.restaurant().menu[0].price > 0 && SIM.company().cash === money);
  const w = SIM.do("sellRestaurant", { id:"x" }), u = SIM.do("fly"), h = SIM.do("setHours", { name:"Dinner only" }); ok("a refusal says why", [w, u, h].every(x => !x.ok && x.why.length > 8), h.why);
  SIM.do("takeOffMenu", { dish:SIM.restaurant().menu[0].id }); SIM.do("setPrice", { dish:SIM.restaurant().menu[0].id, price:19 }); SIM.do("letGo", { id:SIM.restaurant().staff.find(p => !p.you).id }); while(!SIM.step(SIM.room().minute + 9).done); ok("menu, price and staff changes in the middle of a night are safe", !!SIM.close() && Number.isFinite(SIM.company().cash) && Math.abs(reconcile().off) < 0.01); }

print("TIME");
{ const play = how => { SIM.start({ seed:31, street:"city-center" }); SIM.do("setFloorPlan", { plan:PLANS.tidy() }); for(let d = 0; d < 12; d++){ if(how === "skip"){ SIM.skip(1); continue; } SIM.open(); for(let r, k = 0; r = SIM.tick(how(k++), k % 5 ? 1 : 3); ) if(r.done) break; SIM.close(); } const s = SIM.save(); delete s.log; for(const x of s.sites) delete x.diary; return J([s.cash, s.day, s.rngState, s.sites.map(x => [x.rep, x.metrics])]); };
  const quick = play(() => 16.7), slow = play(() => 900), uneven = play(k => (k * 7919) % 1400);
  ok("60 frames a second, one a second or stuttering: the same nights", quick === slow && slow === uneven); ok("and the same as nobody watching", quick === play("skip")); }

print("MORE THAN ONE");
{ SIM.start({ seed:8, street:"city-center" }); G.cash += 300000; G.books.opened += 300000; let r; for(const street of ["suburban-high-street"]) if((r = SIM.do("openRestaurant", { street })).ok) break; ok("a second restaurant opens", r.ok && SIM.company().restaurants.length === 2, r.why || "");
  SIM.visit(0); SIM.open(); SIM.step(SIM.room().minute + 80); const was = SIM.room(); const other = SIM.visit(1), still = SIM.room(); SIM.step(was.minute + 90); SIM.visit(0); const later = SIM.room();
 
  ok("looking at another restaurant leaves the night alone", other.index === 1 && J(was) === J({ ...still, situations:was.situations }) && later.minute === was.minute + 90 && later.site === was.site);
  const buy = SIM.do("setPrice", { site:1, dish:SIM.restaurant(1).menu[0].id, price:21 }); ok("and the other can be managed meanwhile", buy.ok && SIM.restaurant(1).menu[0].price === 21 && SIM.restaurant(0).menu.every(m => m.price !== 21)); SIM.close(); }

print("MACHINES KEEP THEIR NAMES");
{ SIM.start({ seed:9 }); G.cash += 60000; G.books.opened += 60000; SIM.do("extend"); SIM.do("buyMachine", { model:"oven-commercial" }); const [a, b] = SIM.restaurant().machines.filter(m => m.station === "oven"); const s = SIM.do("sellMachine", { id:a.id }); const left = SIM.restaurant().machines.filter(m => m.station === "oven");
  ok("sell the first oven and the second is still itself", s.ok && left.length === 1 && left[0].id === b.id && left[0].model === b.model); ok("sold twice is refused", !SIM.do("sellMachine", { id:a.id }).ok); }
print(bad ? `${bad} CHECKS FAILED` : "ALL CHECKS PASS");
