// The 3D seam: watched and skipped nights match, events add up, and the layout matters.
let fails = 0;
const check = (name, ok, note) => { if(!ok) fails++; console.log(`  ${ok?"PASS":"FAIL"}  ${name}  ${note||""}`); };

function open(seed, sites, concept){
  chosenChef = "cook"; LAUNCH_SPEND = 0; LIVE = null; LIVE_DONE = null;
  G = newGame(SITES.filter(s => s.id === "suburban-high-street")[0], seed);
  fitOutOpening(CONCEPTS.filter(c => c.id === (concept || "neighborhood-standard"))[0]);
  if(sites === 2){ G.cash += 200000; openSite(SITES.filter(s => s.id === "city-center")[0]); G.active = 0; }
}
const state = () => JSON.stringify([G.day, +G.cash.toFixed(2), G.rand.state(),
  G.sites.map(s => [s.rep.standing, s.metrics, s.pantry])]);

/* skip: advance a day. watch: open the doors, step through, say yes to nothing, close. */
function skip(){ advance(1, false); }
function watch(chunk){
  const night = openNight();
  if(!night){ skip(); return []; }
  const events = [];
  for(;;){
    const step = stepNight(LIVE.S.m + chunk);
    events.push(...step.events);
    if(step.done) break;
  }
  const end = closeNight();
  events.push(...end.events);
  return { events, row:end.day };
}

function compare(name, seed, days, sites, plan, concept){
  open(seed, sites, concept); if(plan) setFloorPlan(starterFloorPlan());
  for(let i=0;i<days;i++) skip();
  const skipped = state();
  for(const chunk of [1, 7, 500]){
    open(seed, sites, concept); if(plan) setFloorPlan(starterFloorPlan());
    for(let i=0;i<days;i++) watch(chunk);
    check(`${name}: watched in steps of ${chunk} matches skipped`, state() === skipped);
  }
}
console.log("WATCHED VS SKIPPED");
compare("one restaurant", 11, 45, 1, false);
compare("with a floor plan", 12, 45, 1, true);
compare("two restaurants", 13, 20, 2, false);
compare("open past midnight", 14, 30, 1, true, "wine-bar");

console.log("\nEVENTS");
open(21); setFloorPlan(starterFloorPlan());
let wrong = [], seen = 0;
for(let i=0;i<30;i++){
  const night = watch(3);
  const { events, row } = night;
  const of = type => events.filter(e => e.type === type);
  seen += events.length;
  if(of("plate_served").length !== row.covers) wrong.push(`day ${row.day}: served ${of("plate_served").length} vs ${row.covers} covers`);
  if(of("guest_walked_out").length !== row.walkouts) wrong.push(`day ${row.day}: walkouts`);
  const paid = of("paid").reduce((a,e) => a + e.amount, 0);
  if(Math.abs(paid - row.revenue) > 1) wrong.push(`day ${row.day}: paid ${paid.toFixed(0)} vs ${row.revenue}`);
  if(events.some((e,k) => k && e.t < events[k-1].t)) wrong.push(`day ${row.day}: out of order`);
  // one party at a table at a time
  const held = {};
  for(const e of events.filter(e => e.type === "seated" || e.type === "table_free"))
    for(const t of e.tables){
      if(e.type === "seated"){ if(held[t]) wrong.push(`day ${row.day}: ${t} double-booked`); held[t] = e.party; }
      else if(held[t] === e.party) delete held[t];
    }
}
check("events agree with the books over 30 nights", !wrong.length, wrong.slice(0,3).join("; ") || `${seen} events`);

console.log("\nLAYOUT");
/* The same furniture and equipment, close together or strung out across a long room. */
function plan(spread){
  const p = starterFloorPlan();
  if(!spread) return p;
  const kitchen = p.stations.length;
  p.width = 40; p.depth = p.depth + 16; p.entrance = [0, p.depth-1]; p.pass = [39, 2];
  p.stations.forEach((u,i) => u.at = u.station === "cold-storage" ? [0, 0] : [39 - i*2, 0]);
  p.tables.forEach((t,i) => t.at = [(i%8)*2, p.depth-3 - 2*Math.floor(i/8)]);
  return p;
}
function trade(spread){
  let covers = 0, walkouts = 0;
  for(const seed of [31,32,33,34]){
    open(seed); const r = setFloorPlan(plan(spread));
    if(!r.ok) throw Error(r.problems.join(" "));
    for(let i=0;i<30;i++){ skip(); const m = G.metrics[G.metrics.length-1]; covers += m.covers; walkouts += m.walkouts; }
  }
  return { covers, walkouts };
}
const tight = trade(false), far = trade(true);
check("a sprawling room serves fewer", far.covers < tight.covers,
      `${tight.covers} covers / ${tight.walkouts} walkouts compact, ${far.covers} / ${far.walkouts} spread out`);

console.log("\nTABLES");
open(41);
const small = (at) => ({ id:"t"+at.join("-"), seats:2, at });
function seatFive(spots){
  const p = starterFloorPlan(); p.width = 12; p.depth = 9; p.entrance = [6,8];
  p.tables = spots.map(small);
  if(!setFloorPlan(p).ok) return "bad plan";
  const S = openService(); S.events = []; S.m = 19*60;
  return pickTables(S, 5, S.m, false);
}
const together = seatFive([[1,5],[2,5],[3,5],[7,5]]);
check("two-seat tables side by side join for five", together && together.length === 3);
check("two-seat tables apart do not", seatFive([[0,5],[2,5],[4,5],[6,5]]) === null);
check("a plan cannot seat more than is owned", !setFloorPlan(Object.assign(starterFloorPlan(),
      { tables:[{ id:"a", seats:8, at:[0,4] }, { id:"b", seats:8, at:[2,4] }, { id:"c", seats:8, at:[4,4] }] })).ok);
const walled = starterFloorPlan(); walled.blocked = Array.from({length:walled.width}, (_,x) => [x, 3]);
check("a walled-off kitchen is refused", !setFloorPlan(walled).ok);

open(41); const bare = forecastDay().covers;
setFloorPlan(starterFloorPlan()); const touching = forecastDay().covers;
open(41); const apart = starterFloorPlan(); apart.tables.forEach((t,i) => t.at = [(i%5)*2, apart.depth-2 - 2*Math.floor(i/5)]);
const laid = setFloorPlan(apart);
check("the forecast sees tables that cannot take a larger party", laid.ok && forecastDay().covers < touching*0.92,
      `${bare.toFixed(0)} no plan, ${touching.toFixed(0)} touching, ${laid.ok ? forecastDay().covers.toFixed(0) : laid.problems} apart`);

open(42); G.cash += 100000; G.floorArea = 3000; setFloorPlan(starterFloorPlan());
G.servers.push({id:"s2",name:"S",role:"server",wage:12,skill:0.6,claim:0.6,potential:0.6}); buySeats(FURNITURE[0]);
let said = advise();
check("seats bought but not placed are pointed out, and no more are sold",
      said.some(a => a.id === "unplaced") && !said.some(a => a.seats));
const loose = starterFloorPlan(); loose.tables.forEach((t,i) => t.at = [(i%5)*2, loose.depth-2 - 2*Math.floor(i/5)]);
setFloorPlan(loose);
check("tables too small for larger parties are pointed out", advise().some(a => a.id === "smalltables"));

console.log("\nWALLS");
open(21); const openRoom = starterFloorPlan(), line = kind => Object.fromEntries([...Array(openRoom.width).keys()].map(x => [x + ",3,back", kind]));
const walled2 = (walls, more) => Object.assign(JSON.parse(JSON.stringify(openRoom)), { walls }, more), far2 = p => compileFloor(p).tables.reduce((a,t) => a + t.pass, 0);
check("a wall right across the room is refused", !setFloorPlan(walled2(line("solid"))).ok);
for(const way of ["door", "arch"]) check(`one ${way} in it is enough`, setFloorPlan(walled2({ ...line("solid"), "1,3,back":way })).ok);
check("but not one that opens onto the pass itself", !setFloorPlan(walled2({ ...line("solid"), [`${openRoom.pass[0]},3,back`]:"door" })).ok);
const detour = walled2({ ...line("half"), "0,3,back":"door" }), straightOn = walled2({});
check("a way round makes the walk longer", setFloorPlan(detour).ok && far2(detour) > far2(straightOn), `${far2(straightOn)} -> ${far2(detour)} tiles`);
check("no walls and an empty list of them are the same", far2(straightOn) === far2(openRoom));
check("a wall outside the room is refused", !setFloorPlan(walled2({ "0,0,back":"solid" })).ok && !setFloorPlan(walled2({ "99,2,left":"solid" })).ok && !setFloorPlan(walled2({ nonsense:"solid" })).ok);
{ const p = { version:1, width:9, depth:7, entrance:[4,6], pass:[4,2], stations:[], tables:[{ id:"a", at:[1,4], seats:2 }, { id:"b", at:[2,4], seats:2 }] };
  const join = walls => { setFloorPlan({ ...p, walls }); const S = { floor:compileFloor(G.floor), tableFree:{} }; return pickTables(S, 4, 0); };
  check("tables with a wall between them do not push together", join({}) && join({}).length === 2 && !join({ "2,4,left":"glass" }) && !join({ "2,4,left":"arch" })); }

console.log("\nSAVING");
open(51); setFloorPlan(starterFloorPlan()); for(let i=0;i<10;i++) skip();
const file = JSON.stringify(saveState());
for(let i=0;i<10;i++) skip();
const straight = state();
loadState(JSON.parse(file));
for(let i=0;i<10;i++) skip();
check("a loaded game carries on the same, floor plan included", state() === straight && !!G.floor);

console.log(fails ? `\n${fails} CHECK(S) FAILED` : "\nALL CHECKS PASSED");
