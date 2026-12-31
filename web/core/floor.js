"use strict";

/* The seam between the rules and anything that draws a room. Documented in docs/interface.md.
   A floor plan is plain saved data, so a skipped night uses the same floor as a watched one.
   Events only report what the rules decided: recording them draws no random numbers. */

const WALK_TILES_PER_MINUTE = 4;       // a server or cook of skill 0.5
const KITCHEN_FREE_TILES = 8;          // cold -> station -> pass walk already inside a dish's prep time
const MAX_TABLE_SEATS = 8;

/* ---------- distances ---------- */
const cellKey = at => at[0] + "," + at[1];

function walkField(plan, solid, from){
  const dist = { [cellKey(from)]: 0 };
  const queue = [from];
  for(let i = 0; i < queue.length; i++){
    const [x, z] = queue[i], here = dist[cellKey(queue[i])];
    for(const [u, v] of [[x+1,z],[x-1,z],[x,z+1],[x,z-1]]){
      const k = u + "," + v;
      if(u < 0 || v < 0 || u >= plan.width || v >= plan.depth || k in dist) continue;
      dist[k] = here + 1;
      if(!solid.has(k)) queue.push([u, v]);      // furniture can be walked up to, not through
    }
  }
  return dist;
}

function solidCells(plan){
  return new Set([...plan.tables, ...plan.stations].map(o => cellKey(o.at))
    .concat((plan.blocked || []).map(cellKey), cellKey(plan.pass)));
}

/* Everything wrong with a plan for the restaurant now being looked at. Empty means usable. */
function floorProblems(plan){
  const bad = [];
  if(!plan || !plan.width || !plan.depth || !plan.entrance || !plan.pass || !plan.tables || !plan.stations)
    return ["A plan needs width, depth, entrance, pass, tables and stations."];

  const inside = at => at && at[0] >= 0 && at[1] >= 0 && at[0] < plan.width && at[1] < plan.depth;
  const used = new Set([cellKey(plan.entrance)]), ids = new Set();
  const named = [["entrance", plan.entrance], ["pass", plan.pass]]
    .concat(plan.tables.map(t => [t.id, t.at]), plan.stations.map(u => [u.id, u.at]),
            (plan.blocked || []).map(at => ["blocked", at]));
  for(const [name, at] of named){
    if(!inside(at)){ bad.push(`${name} is outside the room.`); continue; }
    if(name !== "entrance" && used.has(cellKey(at))) bad.push(`${name} shares a tile with something else.`);
    used.add(cellKey(at));
  }
  for(const o of [...plan.tables, ...plan.stations]){
    if(!o.id || ids.has(o.id)) bad.push(`Every table and station needs its own id (${o.id}).`);
    ids.add(o.id);
  }
  for(const t of plan.tables)
    if(!(t.seats >= 1 && t.seats <= MAX_TABLE_SEATS)) bad.push(`${t.id} needs 1 to ${MAX_TABLE_SEATS} seats.`);

  const seats = plan.tables.reduce((a,t) => a + (t.seats || 0), 0);
  if(seats > G.seats) bad.push(`The plan seats ${seats} but only ${G.seats} seats are owned.`);

  const placed = {};
  for(const u of plan.stations) placed[u.station] = (placed[u.station] || 0) + 1;
  for(const st in placed){
    const owned = (G.stations[st] || []).length;
    if(placed[st] > owned) bad.push(`The plan places ${placed[st]} ${st} but ${owned} are owned.`);
  }
  if(bad.length) return bad;

  const from = walkField(plan, solidCells(plan), plan.entrance);
  for(const o of [...plan.tables, ...plan.stations, { id:"pass", at:plan.pass }])
    if(!(cellKey(o.at) in from)) bad.push(`${o.id} cannot be reached from the door.`);
  return bad;
}

/* Pass null to stop using a floor plan. */
function setFloorPlan(plan){
  const problems = plan ? floorProblems(plan) : [];
  if(!problems.length) G.floor = plan ? JSON.parse(JSON.stringify(plan)) : null;
  return { ok: !problems.length, problems };
}

/* The distances for one night. */
function compileFloor(plan){
  if(!plan) return null;
  const solid = solidCells(plan);
  const door = walkField(plan, solid, plan.entrance), pass = walkField(plan, solid, plan.pass);

  // Seats sold since the plan was drawn take their tables out of service.
  let owned = G.seats;
  const tables = [];
  for(const t of plan.tables){
    if(t.seats > owned) continue;
    owned -= t.seats;
    tables.push({ id:t.id, seats:t.seats, at:t.at, entrance:door[cellKey(t.at)], pass:pass[cellKey(t.at)] });
  }

  const cold = plan.stations.filter(u => u.station === "cold-storage")
                            .map(u => walkField(plan, solid, u.at));
  const loop = {};
  for(const u of plan.stations){
    const k = cellKey(u.at);
    const fetch = cold.length ? Math.min(...cold.map(f => f[k] == null ? Infinity : f[k])) : 0;
    const tiles = (isFinite(fetch) ? fetch : 0) + pass[k];
    loop[u.station] = loop[u.station] == null ? tiles : Math.min(loop[u.station], tiles);
  }
  return { tables, loop };
}

/* ---------- what walking costs ---------- */
function walkSpeed(staff){ return WALK_TILES_PER_MINUTE * (0.8 + 0.4 * avgSkill(staff)); }

/* from is "entrance" or "pass" */
/* WHAT THE FORECAST NEEDS TO KNOW ABOUT A PLAN: the share of guests whose party fits at some table or
 * run of touching tables, and the walking it adds. PARTY_MIX mirrors the sizes partyArrives draws. */
const PARTY_MIX = [[1,.15],[2,.45],[3,.20],[4,.15],[5,.05/3],[6,.05/3],[7,.05/3]];
function floorOutlook(){
  const floor = compileFloor(G.floor);
  if(!floor) return null;
  const seen = new Set();
  let largest = 0;
  for(const first of floor.tables){
    if(seen.has(first)) continue;
    seen.add(first);
    const run = [first];
    for(let i=0;i<run.length;i++)
      for(const t of floor.tables) if(!seen.has(t) && adjoins(run[i], t)){ seen.add(t); run.push(t); }
    largest = Math.max(largest, Math.min(MAX_TABLE_SEATS, run.reduce((a,t) => a + t.seats, 0)));
  }
  const all = PARTY_MIX.reduce((a,[n,p]) => a + n*p, 0);
  const fit = PARTY_MIX.reduce((a,[n,p]) => a + (n <= largest ? n*p : 0), 0) / all;
  const mean = from => floor.tables.length
    ? floor.tables.reduce((a,t) => a + t[from], 0) / floor.tables.length : 0;
  return { floor, fit, seats: floor.tables.reduce((a,t) => a + t.seats, 0),
           walk: (mean("entrance") + mean("pass")) / walkSpeed(serversOn()) };
}

function serverMinutes(S, from, tables){
  if(!S.floor || !tables || !tables.length) return 0;
  return Math.min(...tables.map(t => t[from])) / walkSpeed(serversOn());
}
function carryMinutes(S, station){
  if(!S.floor) return 0;
  return Math.max(0, (S.floor.loop[station] || 0) - KITCHEN_FREE_TILES) / walkSpeed(cooksOn());
}

/* ---------- tables ---------- */
const tableOpen = (S, t, m) => !(S.tableFree[t.id] > m);
const adjoins = (a, b) => Math.abs(a.at[0]-b.at[0]) + Math.abs(a.at[1]-b.at[1]) === 1;

/* The smallest free table that fits, else free tables pushed together. A party the player chose
   to squeeze in takes whatever is free. */
function pickTables(S, size, m, forced){
  const open = S.floor.tables.filter(t => tableOpen(S, t, m));
  const one = open.filter(t => t.seats >= size).sort((a,b) => a.seats-b.seats || a.entrance-b.entrance)[0];
  if(one) return [one];

  let best = null, bestSeats = Infinity;
  for(const start of open){
    const group = [start];
    let seats = start.seats;
    while(seats < size){
      const next = open.filter(t => !group.includes(t) && group.some(g => adjoins(g, t)))[0];
      if(!next) break;
      group.push(next); seats += next.seats;
    }
    if(seats >= size && seats < bestSeats){ best = group; bestSeats = seats; }
  }
  if(best || !forced) return best;
  return open.length ? open : null;
}

function freeSeats(S, m){
  if(!S.floor) return Math.max(0, S.seatCap - S.seatsBusy.filter(t => t > m).length);
  const served = S.seatCap - S.seatsBusy.filter(t => t > m).length;
  const chairs = S.floor.tables.filter(t => tableOpen(S, t, m)).reduce((a,t) => a + t.seats, 0);
  return Math.max(0, Math.min(served, chairs));
}

/* ---------- events ---------- */
function emit(S, t, type, data){
  if(S.events) S.events.push(Object.assign({ t:+t.toFixed(2), type, n:S.events.length }, data));
}
/* Who looks after this table: they take turns. */
function serverFor(S){
  if(!G.servers.length) return null;
  S.serverTurn = (S.serverTurn || 0) + 1;
  const on = serversOn();
  return on.length ? G.servers.indexOf(on[(S.serverTurn - 1) % on.length]) : null;
}
function emitCooking(S, party, plate, dish, booked, serveMinute){
  if(!S.events) return;
  let box = 0, slots = 0;
  for(const u of G.stations[dish.station] || []){
    slots += u.holds || 1;
    if(booked.si < slots) break;
    box++;
  }
  const cook = G.cooks.length ? G.cooks.indexOf(cooksOn()[booked.ci % cooksOn().length]) : null;
  emit(S, booked.start, "cook_started", { party, plate, dish:dish.id, station:dish.station, unit:box, cook });
  emit(S, booked.done, "plate_ready", { party, plate, dish:dish.id, station:dish.station, cook });
}
/* Events up to and including a minute, in order, removed from the night. */
function drainEvents(S, upTo){
  if(!S.events) return [];
  const due = S.events.filter(e => e.t <= upTo).sort((a,b) => a.t-b.t || a.n-b.n);
  S.events = S.events.filter(e => e.t > upTo);
  return due;
}

/* A plain layout of what the restaurant owns: kitchen at the back, two-seat tables in blocks of
   four that push together. Something to draw before the player has arranged anything. */
function starterFloorPlan(){
  const units = [];
  for(const st in G.stations) G.stations[st].forEach((u, i) => units.push({ id:`${st}-${i+1}`, station:st }));
  const tables = [];
  for(let left = G.seats; left > 0; left -= 2)
    tables.push({ id:"t" + (tables.length+1), seats: Math.min(2, left) });
  const width = Math.max(9, units.length);
  const columns = [];
  for(let x = 0; x < width; x++) if(x % 5 !== 4) columns.push(x);      // every fifth is an aisle
  const depth = 5 + 2 * Math.max(1, Math.ceil(tables.length / columns.length));
  units.forEach((u, i) => u.at = [i, 0]);
  tables.forEach((t, i) => t.at = [columns[i % columns.length], 4 + 2*Math.floor(i / columns.length)]);
  return { version:1, width, depth, entrance:[width>>1, depth-1], pass:[width>>1, 2], tables, stations:units };
}

/* ---------- a night you can watch ---------- */

/* Opens the doors on the active restaurant. Returns the night, or null if it cannot open. */
function openNight(options){
  if(LIVE || isClosed()) return null;
  const span = openHoursRange();
  if(!span) return null;

  const before = G.forecast || forecastDay();      // the belief the night is judged against
  const S = openService();
  if(!options || options.record !== false) S.events = [];
  S.m = span.from;
  S.watched = true;
  LIVE = { S, before, startM:span.from, endM:span.to, feed:[],
           seen:{ covers:0, walkouts:0, noTable:0, remakes:0, balkedWait:0, balkedPrice:0 } };
  return LIVE;
}

/* Runs to a minute, or stops early when something needs a decision. The decision is checked every
   game minute, so how fast the night is watched cannot change what comes up. */
function stepNight(toMinute){
  if(!LIVE) return null;
  const S = LIVE.S, to = Math.min(LIVE.endM, toMinute);
  // Nobody watches a locked room: closed hours are stepped over in one go.
  S.m = Math.max(S.m, nextOpenMinute(S.m, LIVE.endM));
  let decision = null;
  while(S.m < to && !decision){
    runMinutes(S, S.m, S.m + 1);
    if(S.ask) decision = S.ask;
  }
  onNight(S, readFeed);
  return { minute:S.m, events:drainEvents(S, S.m), decision, done:S.m >= LIVE.endM };
}

/* Finishes whatever is left, banks the day, and moves to the next one. */
function closeNight(){
  if(!LIVE) return null;
  const S = LIVE.S;
  S.watched = false;                 // anything still to be asked takes the standing answer
  runMinutes(S, S.m, LIVE.endM);
  onNight(S, readFeed);
  const events = drainEvents(S, Infinity);
  LIVE_DONE = { S, before:LIVE.before };      // advance() banks it the same way as a skipped night
  LIVE = null;
  G.interrupt = null;
  advance(1, true);
  const rows = G.sites[S.site].metrics;
  return { events, day:rows[rows.length-1] };
}

/* ---------- saving ---------- */
function saveState(){
  return {
    v: SAVE_VERSION,
    seed: G.seed,
    rngState: G.rand.state ? G.rand.state() : null,
    // THE ASKS STREAM HAS TO BE SAVED TOO, or reloading re-rolls every future guest ask from the
    // salt and the seed in the header stops describing the run. Same argument as rngState.
    asksState: G.randAsks && G.randAsks.state ? G.randAsks.state() : null,
    // A WON INGREDIENT CAN NEVER BE RE-DERIVED from anything else in the save -- it is the record
    // of a night that happened. Same class as the payroll's hidden Potential, which went unsaved
    // and silently emptied every reloaded restaurant.
    secrets: G.secrets,
    staffSeq: G.staffSeq,
    guestSeq: G.guestSeq, policies: G.policies, eventSeq: G.eventSeq, prefs: G.prefs, firstWord: G.firstWord, career: G.career, franchise: G.franchise, tax: G.tax,
    wear: 2,                                  // which wear rates this save has lived under
    rival: G.rival, rivalState: G.randRival.state(),
    day: G.day, minute: G.minute, cash: G.cash, books: G.books, name: G.name,
    active: G.active,
    sites: G.sites.map(serialiseSite),
    log: G.log, decisions: G.decisions, history: G.history,
    goals: G.goals, loan: G.loan, closed: G.closed, rnd: G.rnd, comps: G.comps,
    // Undefined on a save made before this existed, and stays undefined on load -- an old save
    // must NOT pop a "first steps" banner on a restaurant that is years old. Only tutorialStart()
    // ever switches it on, so there is nothing here to default.
    tutorial: G.tutorial,
    // The setup choices, because the archetype still decides who is cooking and the opening
    // buzz was computed from it.
    chef: chosenChef, chefName: chosenName, house: chosenHouse,
    stoppedFor: G.stoppedFor, stoppedOnDay: G.stoppedOnDay, toldOf: G.toldOf || {}, streets: G.streets || null, story: G.story || null,
    lastAdvice: G.lastAdvice
  };
}

function loadState(save){
  if(!save || save.v !== SAVE_VERSION) return false;

  chosenChef = save.chef || "cook";
  chosenName = save.chefName || "";
  chosenHouse = save.house || "";

  // Built by newGame so every field this version expects exists, then overwritten -- which is also
  // what lets an older save load into a newer build without a migration for every added field.
  const first = (save.sites && save.sites[0] && save.sites[0].site) || SITES[0];
  G = newGame(first, save.seed);
  if(G.rand.restore && save.rngState != null) G.rand.restore(save.rngState);
  if(G.randAsks && G.randAsks.restore && save.asksState != null) G.randAsks.restore(save.asksState);
  if(save.rivalState != null) G.randRival.restore(save.rivalState);
  G.rival = save.rival || null;
  // An older save has no `secrets` at all, and falls back to the empty set newGame built: nothing
  // won and nothing pending, which is exactly what that save meant.
  G.secrets = save.secrets || G.secrets;

  G.day = save.day; G.minute = save.minute; G.cash = save.cash; G.name = save.name || "";
  G.books = save.books || newBooks(save.cash);          // an older save starts its books from today
  G.log = save.log || []; G.decisions = save.decisions || []; G.history = save.history || [];
  G.goals = save.goals || G.goals;
  G.comps = save.comps || G.comps;
  G.tutorial = save.tutorial || G.tutorial;
  G.loan = save.loan || null; G.closed = save.closed || null;
  G.rnd = save.rnd || G.rnd;
  G.stoppedFor = save.stoppedFor || null; G.stoppedOnDay = save.stoppedOnDay; G.toldOf = save.toldOf || {};
  G.lastAdvice = save.lastAdvice;
  G.streets = save.streets || null; G.story = save.story || null;

  G.eventSeq = save.eventSeq || 0;
  G.sites = (save.sites || []).map(deserialiseSite);
  if(!G.sites.length) return false;
  // Diary entries from before they had names of their own.
  for(const s of G.sites) for(const t of s.threads){
    const e = eventById(t.id);
    if(!t.uid) Object.assign(t, { uid:"e" + (G.eventSeq = (G.eventSeq || 0) + 1), state:"waiting", must:!!(e && e.must), until:null, data:t.data || {} });
  }
  if(!save.wear) for(const s of G.sites) slowerWear(s, G.day);
  // Saves from before staff had ids.
  G.staffSeq = save.staffSeq || 0;
  G.guestSeq = save.guestSeq || 0;
  G.policies = save.policies || {}; G.prefs = save.prefs || {}; G.firstWord = save.firstWord || 0;
  G.career = save.career || G.career;
  G.franchise = mendFranchise(save.franchise);
  G.tax = save.tax || G.tax;
  if(G.rival){
    const byId = x => { if(x && typeof x.site === "number") x.site = (G.sites[x.site] || G.sites[0]).id; };
    byId(G.rival.lent); byId(G.rival.cover);
    for(const p of (G.rival.cut && G.rival.cut.prices) || []) byId(p);
  }
  for(const s of G.sites) for(const p of [...s.cooks, ...s.servers, ...(s.applicants || [])])
    if(!p.id) p.id = nextStaffId();
  G.active = Math.min(save.active || 0, G.sites.length - 1);
  bindActiveSite(G);                           // rebind, or every site field reads undefined
  return true;
}
