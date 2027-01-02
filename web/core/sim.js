/* THE PUBLIC INTERFACE. Load last. A screen, 3D or not, needs nothing but SIM:

     read     SIM.room()  SIM.restaurant(i)  SIM.company()      plain copies; changing one changes nothing
     time     SIM.open()  SIM.tick(realMs, speed)  SIM.close()  SIM.skip(days)
     act      SIM.answer(uid, i)  SIM.do(name, args, key)       { ok, why, said, cash }
     keep     SIM.save()  SIM.load(save)

   The rules decide; the screen shows. An answer or a purchase sent twice happens once.
   Anything not on SIM may change without notice. Details: docs/interface.md. */

const SIM_VERSION = "1.0.0";      // first number: something here was removed or changed meaning
const SIM_MS_PER_MINUTE = 1000;   // a game minute at speed 1
const justData = x => x === undefined ? null : JSON.parse(JSON.stringify(x));

/* ---------- a machine keeps its name when the one beside it is sold ---------- */
function nameTheMachines(){
  for(const s of G.sites) for(const st in s.stations) for(const u of s.stations[st]) if(!u.uid) u.uid = "m" + (G.unitSeq = (G.unitSeq || 0) + 1);
}

/* ---------- the room, now ----------
   Everything a renderer has been told tonight, added up. It is built from the same events, so a room
   drawn from room() and one that followed every event are the same room. */
function roomNow(){
  if(!LIVE) return null;
  const S = LIVE.S, m = S.m, parties = {}, taken = {}, ready = {};
  for(const e of S.events || []) if(e.type === "plate_ready") ready[e.plate] = e.t;
  for(const e of (S.told || [])){
    const p = parties[e.party];
    if(e.type === "arrived") parties[e.party] = { party:e.party, size:e.size, guest:e.guest, name:e.name, look:e.look, profile:e.profile, known:e.known || null, occasion:e.occasion || null,
      stage:"arriving", since:e.t, mood:null, why:null, tables:null, server:null, plates:[], drinks:0 };
    else if(e.type === "table_free") for(const t of e.tables || []) if(taken[t] === e.party) delete taken[t];
    if(!p) continue;
    const plate = e.plate && p.plates.find(x => x.plate === e.plate), stage = s => { p.stage = s; p.since = e.t; };
    if(e.type === "renamed") p.name = e.name;
    else if(e.type === "mood"){ p.mood = e.mood; p.why = e.why; }
    else if(e.type === "seated"){ stage("seated"); p.tables = e.tables; p.server = e.server; for(const t of e.tables || []) taken[t] = e.party; }
    else if(e.type === "ordered"){ stage("waiting"); p.ordered = e.dishes; }
    else if(e.type === "cook_started") p.plates.push({ plate:e.plate, dish:e.dish, state:"cooking", station:e.station, unit:e.unit, machine:e.machine, cook:e.cook, since:e.t, ready:ready[e.plate] || null });
    else if(e.type === "plate_ready" && plate){ plate.state = "ready"; plate.ready = e.t; }
    else if(e.type === "plate_served"){ if(plate) plate.state = "served"; stage("eating"); }
    else if(e.type === "guest_walked_out"){ if(plate) plate.state = "wasted"; }
    else if(e.type === "drink_served") p.drinks++;
    else if(e.type === "turned_away" || e.type === "party_left") delete parties[e.party];
  }
  return onNight(S, () => ({
    night:S.nightId, day:G.day, minute:m, opens:LIVE.startM, closes:LIVE.endM, site:G.sites[S.site].id, restaurant:G.sites[S.site].name || G.site.name,
    lastEvent:(S.told || []).length ? S.told[S.told.length - 1].key : null, waiting:!!S.ask,
    parties:Object.values(parties), tables:Object.keys(taken).map(id => ({ id, party:taken[id] })),
    tonight:{ covers:S.d.covers, takings:Math.round(S.d.revenue), walkouts:S.d.walkouts, turnedAway:S.d.noTable + S.d.balkedWait + S.d.balkedPrice },
    situations:situations().filter(x => x.opened != null)
  }));
}

/* ---------- a restaurant ---------- */
function restaurantNow(i){
  if(!G.sites[i]) return null;
  nameTheMachines();
  return withSite(i, () => {
    const machines = [], person = p => ({ id:p.id, name:p.name, you:!!(G.chefIsYou && p === G.cooks[0]), body:staffBody(p) });
    for(const st in G.stations) G.stations[st].forEach((u, index) => machines.push({ id:u.uid, station:st, index, model:u.id, name:(EQUIPMENT.find(e => e.id === u.id) || u).name || u.id,
      plates:u.holds || 1, condition:+unitCondition(u).toFixed(2), broken:!!u.down, size:u.foot }));
    return { index:i, id:G.sites[i].id, name:G.sites[i].name || G.site.name, street:G.site.id, streetName:G.site.name, brand:brandOf(i), concept:G.concept || null,
      seats:G.seats, servable:servableSeats(), floorArea:G.floorArea, freeArea:Math.round(freeArea()), comfort:+comfortOf().toFixed(2), fittings:G.fittings,
      machines, cooks:G.cooks.map(person), servers:G.servers.map(person), staff:staffBook(),
      menu:RECIPES.filter(r => G.onMenu.has(r.id)).map(r => ({ id:r.id, name:r.name, course:r.cat, station:r.station, price:G.prices[r.id], tags:r.tags, featured:G.featured === r.id, inStock:canCook(r) })),
      hours:G.windows, lead:leadView(), opensIn:Math.max(0, (G.sites[i].opensOn || 0) - G.day), supplier:G.supplier, standing:Math.round(G.rep.standing * 100), known:+awareness().toFixed(2), regulars:guestBook().filter(g => g.regular).length,
      small:touchBook(), floorPlan:G.floor, floorProblems:G.floor ? floorProblems(G.floor) : [], forecast:forecastDay(true) };
  });
}

/* ---------- things to do ----------
   Each says why not, or does it and returns nothing. `site` in the arguments means which restaurant. */
const modelOf = id => EQUIPMENT.find(e => e.id === id), staffById = id => [...G.cooks, ...G.servers].find(p => p.id === id);
const tooDear = cost => G.cash < cost ? `It costs ${formatMoney(cost)} and there is ${formatMoney(G.cash)}.` : null;
const noSpace = foot => freeArea() < foot ? `It needs ${Math.round(foot)} sq ft and ${Math.max(0, Math.round(freeArea()))} are free.` : null;
const SIM_ACTIONS = {
  buyMachine: a => { const e = modelOf(a.model); if(!e) return "There is no such machine."; const no = tooDear(e.cost) || noSpace(e.foot); if(no) return no; buyEquip(e); },
  sellMachine: a => { for(const st in G.stations) for(const u of G.stations[st]) if(u.uid === a.id){
      if(G.stations[st].length === 1 && RECIPES.some(r => G.onMenu.has(r.id) && r.station === st)) return "Dishes on the menu still need it.";
      G.stations[st] = [u, ...G.stations[st].filter(x => x !== u)]; sellEquip({ id:u.id, station:st }); return; }
    return "It is not here any more."; },
  repairAll: () => { const before = G.cash; repairAll(); if(G.cash === before) return "Nothing to repair, or not enough money."; },
  buySeats: a => { const f = FURNITURE.find(f => f.id === a.kind) || FURNITURE[0]; const no = tooDear(f.perSeat * 10) || noSpace(f.foot * 10); if(no) return no;
    const before = G.seats; buySeats(f); if(G.seats === before) return "Your servers cannot look after the seats you have."; },
  buyTouch: a => { const t = TOUCHES.find(x => x.id === a.id); if(!t) return "There is no such thing."; if(hasTouch(t.id)) return "You have that already."; const no = tooDear(t.cost); if(no) return no; buyTouch(t.id); },
  extend: () => { if(!canExtend()) return tooDear(extendCost()) || "The building cannot grow any further."; extendBuilding(); },
  hire: a => { const i = (G.applicants || []).findIndex(p => p.id === a.id), p = G.applicants[i]; if(!p) return "They have found something else."; takeOn(p); },
  letGo: a => { const p = staffById(a.id); if(!p) return "They do not work here."; if(G.chefIsYou && p === G.cooks[0]) return "That is you."; letGo(p); },
  putOnMenu: a => { const r = dishOf(a.dish); if(!r) return "There is no such dish."; if(G.onMenu.has(r.id)) return "It is already on."; putOnCard(r.id); },
  takeOffMenu: a => { if(!G.onMenu.has(a.dish)) return "It is not on the menu."; if(G.onMenu.size === 1) return "The menu needs something on it."; G.onMenu.delete(a.dish); if(G.featured === a.dish) G.featured = null; noteDecision(a.dish, "taken off the menu"); },
  setPrice: a => { const n = +a.price; if(!dishOf(a.dish) || !(n > 0) || n > 1000) return "That is not a price."; G.prices[a.dish] = Math.round(n * 100) / 100; noteDecision(a.dish, `price set to $${n.toFixed(2)}`); G.suggest = null; },
  setHours: a => { const h = HOUR_PRESETS.find(h => h.name === a.name); if(!h) return "Those are not hours we keep."; G.windows = justData(h.w); G.suggest = null; didThat(`${siteLabel()}Hours changed: ${h.name.toLowerCase()}.`); },
  setSupplier: a => { if(!SUPPLIERS.some(s => s.id === a.id)) return "There is no such supplier."; if(G.supplier === a.id) return "They already supply you."; switchSupplier(a.id); if(G.supplier !== a.id) return "They will not take you on yet."; },
  setFloorPlan: a => { const r = setFloorPlan(a.plan); if(!r.ok) return r.problems.join(" "); },
  renameGuest: a => renameGuest(a),
  rename: a => { renameSite(G.active, String(a.name || "").slice(0, 40)); },
  setPolicy: a => { if(!eventById(a.id)) return "There is no such situation."; setPolicy(a.id, a.index == null ? null : a.index); },
  takeAdvice: a => { const about = counsel().find(x => x.id === a.id), o = about && adviceButtons(about).find(o => o.id === a.option); if(!o) return "That advice no longer applies."; if(o.sure && !a.sure) return o.sure; o.act(); },
  declineAdvice: a => { declineAdvice(a.id); },
  setAmbition: a => { setAmbition(a.id || null); },
  setDifficulty: a => { if(!setDifficulty(a.id)) return "You are playing on that already, or there is no such setting."; },
  ...STORY_ACTIONS,
  ...TUTORIAL_ACTIONS,
  ...LEAD_ACTIONS,
  ...BRAND_ACTIONS,
  ...MARKET_ACTIONS,
  setPrefs: a => { setPrefs(justData(a)); },
  openRestaurant: a => { const site = SITES.find(s => s.id === a.street), c = a.concept ? CONCEPTS.find(c => c.id === a.concept) : null; if(!site) return "There is no such street."; if(!siteUnlocked(site)) return "Nobody leases there to a name they do not know. Earn some standing first."; if(!canOpenSite(site, c)) return `It takes ${formatMoney(siteKey(site) + fitOutCost(c))} to open there and there is ${formatMoney(G.cash)}.`; openSite(site, c); },
  sellRestaurant: a => { const i = G.sites.findIndex(s => s.id === a.id); if(i < 0) return "It is not yours."; if(!canSellSite(i)) return "You cannot sell your only restaurant."; sellSite(i); }
};
/* The night belongs to the restaurant it is happening in, so these wait until the doors are shut. */
const NOT_DURING = new Set(["signProperty", "inspectProperty", "openRestaurant", "sellRestaurant", "setFloorPlan", "setHours", "sellMachine", "setOwner", "setBrand", "setLogo"]);

let SIM_DONE = {};                // requests already carried out: key -> what was returned
let SIM_PART = 0;                 // the part of a minute left over from the last tick

const SIM = Object.freeze({
  version:SIM_VERSION,
  files:Object.freeze(["rules", "difficulty", "backgrounds", "books", "rival", "guests", "memories", "shifts", "events", "scenes", "openings", "people", "lead", "quiet", "calendar", "brand", "career", "franchise", "projects", "firsts", "streets", "years", "story", "tutorial", "tutorial_steps", "chapter_lessons", "chapter_heir", "chapter_heir_work", "chapter_chef", "chapter_entrepreneur", "schedule", "inherited", "advisor", "floor", "markets", "sim"]),
  actions:Object.freeze(Object.keys(SIM_ACTIONS)),

  start(o = {}){
    LIVE = null; LIVE_DONE = null; SIM_DONE = {}; SIM_PART = 0;
    chosenChef = o.chef || "cook"; chosenName = o.chefName || ""; chosenHouse = o.name || ""; chosenDifficulty = difficultyById(o.difficulty).id; LAUNCH_SPEND = o.launch || 0;
    if(o.background){ if(!readyBackground(o.background)) return null; chosenChef = o.background; inherit(o.background, { seed:(o.seed == null ? 1 : o.seed) >>> 0, player:o.chefName, name:o.name, guided:o.guided }); return SIM.company(); }
    const concept = CONCEPTS.find(c => c.id === (o.concept || "neighborhood-standard"));
    G = newGame(SITES.find(s => s.id === (o.street || "suburban-high-street")), (o.seed == null ? 1 : o.seed) >>> 0);
    if(concept) G.concept = concept.id;
    fitOutOpening(concept);
    if(o.name) renameSite(0, o.name);
    nameTheMachines();
    return SIM.company();
  },

  company(){
    return justData({ version:SIM_VERSION, day:G.day, season:seasonOf(G.day), cash:Math.round(G.cash * 100) / 100, worth:groupWorth(), closed:G.closed || null, live:!!LIVE, active:G.active, difficulty:G.difficulty, owner:G.owner || null, player:(G.chapter && G.chapter.player) || chosenName || null, firsts:G.firsts || {},
      restaurants:G.sites.map((s, i) => ({ index:i, id:s.id, name:s.name || s.site.name, street:s.site.id, standing:Math.round(s.rep.standing * 100), seats:s.seats })),
      desk:situations().filter(x => x.opened == null), careers:careerBook(), project:projectBook(), streets:streetBook(), lasting:yearsBook(),
      news:G.interrupt ? { kind:G.interrupt.kind || null, title:G.interrupt.title, body:G.interrupt.body || null, why:G.interrupt.why || null } : null,
      loan:G.loan, franchises:G.franchise ? franchiseBook() : null });
  },
  restaurant:(i = G.active) => justData(restaurantNow(i)),
  room:() => justData(roomNow()),
  /* What can be bought or chosen at the restaurant being looked at, priced as it is today. */
  catalog:() => justData({ machines:EQUIPMENT, furniture:FURNITURE, suppliers:SUPPLIERS.map(s => ({ id:s.id, name:s.name })), hours:HOUR_PRESETS, concepts:CONCEPTS.map(c => ({ id:c.id, name:c.name })),
    streets:SITES.map(s => ({ id:s.id, name:s.name, key:siteKey(s), open:siteUnlocked(s) })), extend:{ area:EXTEND_BY, cost:extendCost(), can:canExtend(), most:G.site.maxArea } }),
  applicants:() => justData((G.applicants || []).map(p => ({ id:p.id, name:p.name, role:p.role, wage:p.wage, claimed:p.claim }))),
  report:() => justData(dayReport()),
  situations:() => justData(situations()),
  /* What the Advisor would mention, at the restaurant being looked at. Take an option with do("takeAdvice", {id, option}). */
  advice:() => justData(counsel().map(a => ({ id:a.id, when:a.when, head:a.head, body:a.body, teach:a.teach, leave:a.leave || null, options:adviceButtons(a).map(({ act, ...o }) => o) }))),

  /* what the story has to say now; null in a sandbox game. See story.js */
  story:() => justData(storyBook()),
  /* everything that has been said so far, oldest first; empty in a sandbox game */
  storyHistory:() => justData(storyHistory()),
  /* the scrapbook: see memories.js */
  marketQuote:a => justData(marketQuote(a)),
  memories:() => justData(memoryBook()), quiet:() => justData(quietNow()), calendar:() => justData(calendarBook()), logo:() => G.logo || null,
  /* the tutorial step to show; null when none is running. See tutorial.js */
  tutorial:() => justData(tutorialBook()),
  tutorialSteps:TUTORIAL,                                   // the steps themselves, so that one can be tried from the console before it is in the file
  /* who the player can have been, and how hard it can be. `ready` is false until the restaurant that goes with it exists. */
  backgrounds:() => justData(BACKGROUNDS.map(b => ({ id:b.id, name:b.name, line:b.line, strengths:b.strengths, limits:b.limits, edge:b.edge,
    cash:readyBackground(b.id) ? INHERITED[b.id].cash : null, cooking:b.skill * 5, ready:readyBackground(b.id) }))),
  difficulties:() => justData(DIFFICULTIES.map(d => ({ id:d.id, name:d.name, line:d.says, means:d.means }))),

  /* time */
  open(){ if(LIVE) return SIM.room(); nameTheMachines(); SIM_PART = 0; return openNight() ? SIM.room() : null; },
  step(toMinute){
    if(!LIVE) return null;
    const night = LIVE.S.nightId, r = stepNight(toMinute);
    return justData({ night, minute:r.minute, events:r.events, stopped:r.decision ? situationView(r.decision) : null, done:r.done });
  },
  /* Real milliseconds in, whole minutes played. How often it is called changes nothing. */
  tick(realMs, speed = 1){
    if(!LIVE) return null;
    SIM_PART += Math.max(0, realMs) * Math.max(0, speed) / SIM_MS_PER_MINUTE;
    const whole = Math.floor(SIM_PART + 1e-9); SIM_PART = Math.max(0, SIM_PART - whole);
    const r = SIM.step(LIVE.S.m + whole);
    if(r.stopped) SIM_PART = 0;
    return r;
  },
  /* Everything that happened tonight after an event you have already drawn. For catching up. */
  eventsAfter(key){
    if(!LIVE) return [];
    const told = LIVE.S.told || [], i = key ? told.findIndex(e => e.key === key) : -1;
    return justData(told.slice(i + 1));
  },
  close(){ const night = LIVE && LIVE.S.nightId, r = closeNight(); return r && justData({ night, events:r.events, day:r.day, bills:r.bills, report:dayReport() }); },
  skip(days = 1){ if(LIVE) return null; const from = G.day; advance(days, true); return justData({ days:G.day - from, company:SIM.company() }); },
  visit(i){ if(!G.sites[i]) return null; G.active = i; return SIM.restaurant(i); },

  /* acting */
  answer(uid, index){ const cash = G.cash, said = answerSituation(uid, index); return { ok:said != null, said:said || null, why:said == null ? "It has already been settled." : null, cash:G.cash - cash }; },
  do(name, args = {}, key){
    if(key != null && SIM_DONE[key]) return Object.assign({}, SIM_DONE[key], { repeat:true });
    const act = SIM_ACTIONS[name], cash = G.cash, i = args.site == null ? G.active : G.sites.findIndex((s, n) => n === args.site || s.id === args.site);
    let why = !act ? `There is no action called ${name}.` : i < 0 ? "That restaurant is not yours." : isClosed() ? "The company has closed." : LIVE && NOT_DURING.has(name) ? "Wait until the doors are shut." : null;
    if(!why){
      nameTheMachines();
      const opened = G.sites.length;
      why = (LIVE && i === LIVE.S.site ? onNight(LIVE.S, () => act(args)) : name === "signProperty" || name === "openRestaurant" || name === "sellRestaurant" ? act(args) : withSite(i, () => act(args))) || null;
      if(G.sites.length > opened) nameTheMachines();
    }
    const out = { ok:!why, why, cash:Math.round((G.cash - cash) * 100) / 100 };
    if(key != null) SIM_DONE[key] = out;
    return Object.assign({}, out);
  },

  /* keeping */
  save:() => justData(saveState()),
  load(save){ const ok = loadState(save); SIM_DONE = {}; SIM_PART = 0; return { ok, why:ok ? null : LOAD_NOTES[0] || "This save cannot be read.", notes:LOAD_NOTES.slice(), room:ok ? SIM.room() : null }; }
});
