"use strict";

/* The seam between the rules and anything that draws a room. Documented in docs/interface.md.
   A floor plan is plain saved data, so a skipped night uses the same floor as a watched one.
   Events only report what the rules decided: recording them draws no random numbers. */

const WALK_TILES_PER_MINUTE = 4;       // a server or cook of skill 0.5
const KITCHEN_FREE_TILES = 8;          // cold -> station -> pass walk already inside a dish's prep time
const MAX_TABLE_SEATS = 8;

/* ---------- distances ---------- */
const cellKey = at => at[0] + "," + at[1];

/* WALLS STAND BETWEEN TILES, NOT ON THEM. `plan.walls` is { "x,z,back": kind, "x,z,left": kind }: the edge behind
   a tile (toward z-1) or to the left of it (toward x-1). People pass a door or an arch and nothing else.
   A plan without `walls` has none. */
const OPENINGS = { door:1, arch:1 };
const edgeBetween = (a, b) => a[0] === b[0] ? a[0] + "," + Math.max(a[1], b[1]) + ",back" : Math.max(a[0], b[0]) + "," + a[1] + ",left";
const wallBetween = (walls, a, b) => walls && walls[edgeBetween(a, b)] || null;
const wallStops = (walls, a, b) => { const k = wallBetween(walls, a, b); return !!k && !OPENINGS[k]; };

function walkField(plan, solid, from){
  const dist = { [cellKey(from)]: 0 };
  const queue = [from];
  for(let i = 0; i < queue.length; i++){
    const [x, z] = queue[i], here = dist[cellKey(queue[i])];
    for(const [u, v] of [[x+1,z],[x-1,z],[x,z+1],[x,z-1]]){
      const k = u + "," + v;
      if(u < 0 || v < 0 || u >= plan.width || v >= plan.depth || k in dist || wallStops(plan.walls, queue[i], [u, v])) continue;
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
  for(const k in plan.walls || {}){
    const [x, z, side] = k.split(",");
    if(!inside([+x, +z]) || !(side === "back" && +z > 0 || side === "left" && +x > 0)) bad.push(`There is no place for a wall at ${k}.`);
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
  return { tables, loop, walls:plan.walls || null };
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
  const all = PARTY_MIX.reduce((a,[n,p]) => a + n*p, 0);
  /* The share of people a table can be found for, with these tables free. */
  const fitOf = tables => {
    const seen = new Set();
    let largest = 0;
    for(const first of tables){
      if(seen.has(first)) continue;
      seen.add(first);
      const run = [first];
      for(let i=0;i<run.length;i++)
        for(const t of tables) if(!seen.has(t) && adjoins(run[i], t, floor.walls)){ seen.add(t); run.push(t); }
      largest = Math.max(largest, Math.min(MAX_TABLE_SEATS, run.reduce((a,t) => a + t.seats, 0)));
    }
    return PARTY_MIX.reduce((a,[n,p]) => a + (n <= largest ? n*p : 0), 0) / all;
  };
  // Tables fill in the order pickTables() takes them, so this is the room with one taken, two, and so on.
  const order = floor.tables.slice().sort((a,b) => a.seats-b.seats || a.entrance-b.entrance);
  const fits = order.map((_, k) => fitOf(order.slice(k))).concat(0), fit = fits[0];
  const usual = floor.tables.length ? floor.tables.reduce((a,t) => a + t.seats, 0) / floor.tables.length : 1;
  const each = PARTY_MIX.reduce((a,[n,p]) => a + p*Math.ceil(n/usual), 0) / PARTY_MIX.reduce((a,[,p]) => a + p, 0);
  /* The same, for a room with this many parties in it on average. */
  const fitWith = parties => {
    const busy = parties * each;
    let chance = Math.exp(-busy), sum = 0;
    for(let k=0;k<fits.length-1;k++){ sum += chance * fits[k]; chance *= busy / (k + 1); }
    return sum;
  };
  const mean = from => floor.tables.length
    ? floor.tables.reduce((a,t) => a + t[from], 0) / floor.tables.length : 0;
  return { floor, fit, fitWith, seats: floor.tables.reduce((a,t) => a + t.seats, 0),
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
/* Side by side with nothing built between them, not even a doorway. */
const adjoins = (a, b, walls) => Math.abs(a.at[0]-b.at[0]) + Math.abs(a.at[1]-b.at[1]) === 1 && !wallBetween(walls, a.at, b.at);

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
      const next = open.filter(t => !group.includes(t) && group.some(g => adjoins(g, t, S.floor.walls)))[0];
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
  if(S.events){ const n = S.emitted = (S.emitted || 0) + 1; S.events.push(Object.assign({ t:+t.toFixed(2), type, n, key:S.nightId + "." + n }, data)); }
}
/* Who looks after this table: they take turns. */
function serverFor(S){
  if(!G.servers.length) return null;
  S.serverTurn = (S.serverTurn || 0) + 1;
  const on = serversOn();
  return on.length ? on[(S.serverTurn - 1) % on.length].id : null;
}
function emitCooking(S, party, plate, dish, booked, serveMinute){
  if(!S.events) return;
  let box = 0, slots = 0, machine = null;
  for(const u of G.stations[dish.station] || []){
    slots += u.holds || 1; machine = u.uid || null;
    if(booked.si < slots) break;
    box++;
  }
  const cook = cooksOn().length ? cooksOn()[booked.ci % cooksOn().length].id : null;
  emit(S, booked.start, "cook_started", { party, plate, dish:dish.id, station:dish.station, unit:box, machine, cook });
  emit(S, booked.done, "plate_ready", { party, plate, dish:dish.id, station:dish.station, cook });
}
/* Events up to and including a minute, in order, removed from the night. */
function drainEvents(S, upTo){
  if(!S.events) return [];
  const due = S.events.filter(e => e.t <= upTo).sort((a,b) => a.t-b.t || a.n-b.n);
  S.events = S.events.filter(e => e.t > upTo);
  (S.told || (S.told = [])).push(...due);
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
  if(LIVE || isClosed() || notOpenYet(G.sites[G.active])) return null;
  const span = openHoursRange();
  if(!span) return null;

  const before = G.forecast || forecastDay(true);      // the belief the night is judged against
  const S = openService();
  S.nightId = G.day + "/" + G.sites[S.site].id;
  if(!options || options.record !== false) S.events = [];
  S.m = span.from;
  S.watched = S.present = true;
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
    if(S.watched && storyTime("service")) break;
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
  const was = Object.assign({}, G.books.by);
  advance(1, true);
  // What came and went at closing besides the evening itself: rent, the month's bills, tax, the bank.
  const bills = Object.keys(G.books.by).filter(k => !["sales", "food", "wages"].includes(k)).map(k => ({ name:BOOK[k][1], amount:Math.round(G.books.by[k] - (was[k] || 0)) })).filter(b => b.amount);
  const rows = G.sites[S.site].metrics;
  return { events, day:rows[rows.length-1], bills };
}

/* ---------- saving ----------
   A save is the company as it stood, and, if the doors are open, the night so far. Every person,
   table and machine the night refers to is written as a place in the company ({ "$at": "sites.0.cooks.1" }),
   so after loading it is the same cook, not a copy of one. */
function placesIn(root){
  const at = new Map();
  (function walk(x, path){
    if(!x || typeof x !== "object" || at.has(x)) return;
    at.set(x, path);
    for(const k of Object.keys(x)) walk(x[k], path ? path + "." + k : k);
  })(root, "");
  return at;
}
const COMPANY_PARTS = () => ({ sites:G.sites, rival:G.rival, franchise:G.franchise, comps:G.comps, story:G.story, streets:G.streets });
const lookUp = (root, path) => path.split(".").reduce((x, k) => x == null ? x : x[k], root);
function packNight(saved){
  if(!LIVE) return null;
  const places = placesIn(COMPANY_PARTS());
  for(const [x, path] of places) if(!path || lookUp(saved, path) == null) places.delete(x);      // only what the save itself keeps
  const seen = new Map(), dishes = new Map(RECIPES.map(r => [r, r.id]));
  const pack = (x, key, path) => {
    if(typeof x === "function"){
      if(x.state) return { $luck:x.state() };
      if(key === "run" || key === "fn") return undefined;              // an answer: put back by unpackNight
      throw new Error("a night cannot be saved with a function at " + path);
    }
    if(x === Infinity) return { $far:1 };
    if(!x || typeof x !== "object") return x;
    if(dishes.has(x)) return { $dish:dishes.get(x) };
    if(places.has(x)) return { $at:places.get(x) };
    if(seen.has(x)) return { $same:seen.get(x) };
    const id = seen.size; seen.set(x, id);
    if(Array.isArray(x)) return { $id:id, $list:x.map((v, i) => pack(v, i, path + "." + i)) };
    if(x instanceof Set) return { $id:id, $set:[...x].map((v, i) => pack(v, i, path + "." + i)) };
    const out = { $id:id };
    for(const k of Object.keys(x)) out[k] = pack(x[k], k, path + "." + k);
    return out;
  };
  return pack({ S:LIVE.S, before:LIVE.before, startM:LIVE.startM, endM:LIVE.endM, feed:LIVE.feed, seen:LIVE.seen }, "", "night");
}
function unpackNight(packed){
  const root = COMPANY_PARTS(), made = {};
  const open = x => {
    if(!x || typeof x !== "object") return x;
    if("$luck" in x){ const luck = rng(1); luck.restore(x.$luck); return luck; }
    if("$far" in x) return Infinity;
    if("$dish" in x) return dishOf(x.$dish);
    if("$at" in x) return lookUp(root, x.$at);
    if("$same" in x) return made[x.$same];
    if("$list" in x){ const out = made[x.$id] = []; for(const v of x.$list) out.push(open(v)); return out; }
    if("$set" in x){ const out = made[x.$id] = new Set(); for(const v of x.$set) out.add(open(v)); return out; }
    const out = made[x.$id] = {};
    for(const k of Object.keys(x)) if(k !== "$id") out[k] = open(x[k]);
    return out;
  };
  LIVE = open(packed);
  const S = LIVE.S;
  G.today = S.d;
  onNight(S, () => {
    const luck = S.eventLuck.state();
    for(const ask of new Set([S.ask, ...(S.open || [])].filter(Boolean))){
      const again = eventById(ask.kind).choices(S, ask.facts);
      ask.acts.forEach((a, i) => { a.run = again[i].run; a.fn = () => answerSituation(ask.uid, i); });
    }
    S.eventLuck.restore(luck);
  });
}

function saveState(){
  const saved = {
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
    guestSeq: G.guestSeq || 0, policies: G.policies || {}, eventSeq: G.eventSeq || 0, prefs: G.prefs || {}, firstWord: G.firstWord || 0, career: G.career, franchise: G.franchise, tax: G.tax,
    wear: 2,                                  // which wear rates this save has lived under
    rival: G.rival, rivalState: G.randRival.state(),
    day: G.day, minute: G.minute, cash: G.cash, books: G.books, name: G.name,
    active: G.active,
    sites: G.sites.map(serialiseSite),
    log: G.log, decisions: G.decisions, history: G.history,
    goals: G.goals, loan: G.loan, closed: G.closed, rnd: G.rnd, comps: G.comps,
    // The setup choices, because the archetype still decides who is cooking and the opening
    // buzz was computed from it.
    chef: chosenChef, chefName: chosenName, house: chosenHouse,
    stoppedFor: G.stoppedFor || null, stoppedOnDay: G.stoppedOnDay == null ? null : G.stoppedOnDay, toldOf: G.toldOf || {}, streets: G.streets || null, story: G.story || null, chapter: G.chapter || null, tour: G.tour || null,
    memories: G.memories || [], quiet: G.quiet || [], owner: G.owner || null, logo: G.logo || null, askedOn: G.askedOn || [], storyAsked: G.storyAsked == null ? null : G.storyAsked, keys: G.keys || null, keysNews: G.keysNews || null,
    lastAdvice: G.lastAdvice, unitSeq: G.unitSeq || 0,
    // What has just been said and not yet read, when it is only words.
    ambition: G.ambition || null, firsts: G.firsts || {}, difficulty: G.difficulty || "standard",
    news: G.interrupt && !(G.interrupt.acts || G.interrupt.actions) ? G.interrupt : null,
  };
  saved.night = packNight(saved);
  return JSON.parse(JSON.stringify(saved));             // a picture of now: playing on must not change it
}

/* A browser keeps about five million characters for all three restaurants together, and a game grows by about a
   thousand a day, nearly all of it one row a night. When there is no room left, the old rows go: nothing in the rules
   looks back further than a year. Only ever called because a save did not fit. */
function slimGame(){
  for(const s of G.sites) if(s.metrics.length > 400) s.metrics.splice(0, s.metrics.length - 400);
  for(const s of G.sites) for(const m of s.metrics.slice(0, -7)) m.tables = null;
  if(G.log.length > 1500) G.log.length = 1500;                                        // newest first
  if(G.history.length > 1500) G.history.splice(0, G.history.length - 1500);
}

/* HOW AN OLDER SAVE BECOMES THIS ONE, a step at a time. A new kind of save adds a step; none is ever edited.
   Fields that only ever appeared are filled in by loadState itself. */
const MIGRATIONS = {
  1: save => {                                            // before a night, or a machine's name, was saved
    let n = 0;
    for(const s of save.sites || []) for(const st in s.stations || {}) for(const u of s.stations[st]) if(!u.uid) u.uid = "m" + ++n;
    save.unitSeq = n; save.night = null;
    if(typeof save.rnd !== "object") delete save.rnd;
    return save;
  }
};
let LOAD_NOTES = [];               // what the last load had to leave out, or why it could not be done

/* Anything the game no longer knows is dropped and said so. It never stops the rest from loading. */
function dropTheUnknown(save){
  const gone = new Set(), known = (list, id) => list.some(x => x.id === id);
  for(const s of save.sites || []){
    s.onMenu = (s.onMenu || []).filter(id => known(RECIPES, id) || !gone.add("the dish " + id));
    if(!known(SUPPLIERS, s.supplier)){ gone.add("the supplier " + s.supplier); s.supplier = SUPPLIERS[0].id; }
    if(s.featured && !known(RECIPES, s.featured)) s.featured = null;
    const used = new Set(); for(const r of RECIPES) for(const k in r.ing) used.add(k);
    for(const id of Object.keys(s.pantry || {})) if(!(id in INGREDIENTS) && !used.has(id)){ gone.add("the ingredient " + id); delete s.pantry[id]; }
    for(const id of Object.keys(s.prices || {})) if(!known(RECIPES, id)) delete s.prices[id];
    for(const st in s.stations || {}) s.stations[st] = s.stations[st].filter(u => known(EQUIPMENT, u.id) || !gone.add("the machine " + u.id));
    s.threads = (s.threads || []).filter(t => eventById(t.id) || !gone.add("something you were waiting for (" + t.id + ")"));
  }
  return [...gone].map(x => `This version no longer has ${x}, so it was left out.`);
}

/* Returns true, or false with LOAD_NOTES saying why. A save that cannot be read changes nothing. */
function loadState(save){
  LOAD_NOTES = [];
  if(!save || typeof save !== "object" || !Array.isArray(save.sites) || !save.sites.length){ LOAD_NOTES = ["This is not a saved game."]; return false; }
  if(!(save.v <= SAVE_VERSION)){ LOAD_NOTES = [`This save is from a newer version of the game (${save.v}; this one reads up to ${SAVE_VERSION}). Nothing has been changed.`]; return false; }
  const was = { G, LIVE, LIVE_DONE, chosenChef, chosenName, chosenHouse };
  try {
    save = JSON.parse(JSON.stringify(save));             // what is loaded never shares anything with what was saved
    // Everything else missing has a sensible value. Without these there is no restaurant to go back to.
    for(const s of save.sites) for(const k of ["site", "stations", "cooks", "servers", "seats"]) if(s[k] == null) throw new Error("no " + k);
    for(let v = save.v; v < SAVE_VERSION; v++){ save = MIGRATIONS[v](save); save.v = v + 1; }
    const notes = dropTheUnknown(save);
    LIVE = null; LIVE_DONE = null;
    restoreState(save);
    if(save.night) try { unpackNight(save.night); }
      catch(e){ LIVE = null; notes.push("The night in progress could not be picked up. It starts again from opening time."); }
    LOAD_NOTES = notes;
    return true;
  } catch(e){
    ({ G, LIVE, LIVE_DONE, chosenChef, chosenName, chosenHouse } = was);
    LOAD_NOTES = ["This save is damaged and cannot be read. Nothing has been changed."];
    return false;
  }
}

function restoreState(save){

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
  G.loan = save.loan || null; G.closed = save.closed || null;
  G.rnd = save.rnd || G.rnd;
  G.stoppedFor = save.stoppedFor || null; G.stoppedOnDay = save.stoppedOnDay; G.toldOf = save.toldOf || {};
  G.lastAdvice = save.lastAdvice; G.firsts = save.firsts || {}; G.difficulty = difficultyById(save.difficulty).id;
  G.streets = save.streets || null; G.story = save.story || null; G.chapter = save.chapter || null; G.tour = save.tour || null;

  G.eventSeq = save.eventSeq || 0;
  G.sites = (save.sites || []).map(deserialiseSite);
  inviteFamily(G);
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
  G.memories = save.memories || []; G.quiet = save.quiet || []; G.owner = cleanOwner(save.owner); G.logo = save.logo || null; G.askedOn = save.askedOn || []; G.storyAsked = save.storyAsked == null ? null : save.storyAsked; G.keys = save.keys || null; G.keysNews = save.keysNews || null;
  G.unitSeq = save.unitSeq || 0; G.ambition = save.ambition || null; G.interrupt = save.news || null;
}
