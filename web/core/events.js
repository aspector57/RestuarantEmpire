/* EVENTS -- the machinery. What happens is in scenes.js, openings.js, people.js, career.js, projects.js.

   THREE PIECES
   The diary   G.threads: promises with a date. Nothing leaves it without an ending (G.diary).
   A night     planTonight() decides roughly when; runAgenda() raises things only when what they are
               about is really there: that table, that plate, that person, that oven.
   Situations  what is waiting for an answer. Most do not stop the clock: they stay open a while and
               then the staff deal with it. Only `critical` ones pause a watched night.

   A watched night nobody answers is the same night as a skipped one: both settle a situation at the
   minute it runs out. Chance comes from S.eventLuck, a stream of its own. No page code. */
"use strict";

const EVENTS_PACE = {
  settleDays: 14,                            // the opening fortnight is the busiest
  earlyDays: 60,
  second: { opening:0.55, early:0.15 },      // chance of a second question on a night
  later: 0.4,                                // chance of any, once established; shared out in a group
  wait: 45,                                  // minutes a slot waits for something real before trying anything else
  gap: 15,                                   // minutes between two
  stays: 25,                                 // how long a question stays open
  most: 2,                                   // open at once
  asks: 3,                                   // in one night, promises aside
  desk: 7,                                   // days a question can wait between nights
  rest: 0.1,                                 // the day after a question, chance ones come up this often
  fresh: 0.75,                               // and after a day without one
  calm: 2                                    // trouble in the room waits this many times longer before it repeats
};

/* ---------- what a choice can do ---------- */
function spend(n, what = "events"){ bankIt(what, -n); }
function earn(n){ bankIt("functions", n); }
function nudge(x){ G.rep.standing = clamp01(G.rep.standing + x); }
const TALK = 0.25;          // one evening is worth a night or so of diners telling people, not a week
function talk(n){ G.rep.word = Math.max(0, (G.rep.word == null ? G.rep.meals : G.rep.word) + n * TALK); }
function cheer(people, x){ for(const p of people) p.morale = clamp01((p.morale == null ? 0.8 : p.morale) + x); }
function everyone(){ return [...G.cooks, ...G.servers]; }
function hired(){ return everyone().filter(p => !(G.chefIsYou && p === G.cooks[0])); }
/* Who is working this minute, you aside. */
function onShift(S){
  const service = serviceNameAt(Math.floor(S.m / 60));
  return service ? withDuty(service, () => [...cooksOn(), ...serversOn()]).filter(p => !(G.chefIsYou && p === G.cooks[0]) && !isAway(S, p)) : [];
}
function bestSeller(){
  const on = [...G.onMenu].map(id => RECIPES.find(r => r.id === id)).filter(r => r && !r.licence);
  return on.sort((a, b) => (G.sold[b.id] || 0) - (G.sold[a.id] || 0))[0] || null;
}
function kitchenSkill(){ return avgSkill(cooksOn()); }
const pickFrom = (S, list) => list.length ? list[Math.floor(S.eventLuck() * list.length)] : null;

/* The room is looked after a little worse, or better, for a while. */
function sour(S, x, minutes = 60){ (S.strain || (S.strain = [])).push({ x, until:S.m + minutes }); }
const strainAt = (S, m) => (S.strain || []).reduce((a, s) => s.until > m ? Math.min(a, s.x) : a, 1);
/* Somebody is pulled off their work: a cook's share of the pass, or a server's tables. */
function away(S, p, minutes){
  if(!p) return;
  (S.away || (S.away = [])).push({ id:p.id, until:S.m + minutes });
  if(G.servers.includes(p)) return holdSeats(S, Math.round(SEATS_PER_SERVER * (0.7 + p.skill * 0.6)), S.m, S.m + minutes, "short of hands");
  const hands = Math.min(S.cookFree.length - 1, Math.round(PLATES_PER_COOK * (0.7 + p.skill * 0.6)));
  for(let i = 0; i < hands; i++){
    const free = S.cookFree.indexOf(Math.min(...S.cookFree));
    S.cookFree[free] = Math.max(S.cookFree[free], S.m) + minutes;
  }
}
const isAway = (S, p) => (S.away || []).some(a => a.id === p.id && a.until > S.m);
/* Seats a walk-in cannot have: promised to a booking, or nobody free to serve them. */
function holdSeats(S, seats, from, to, why){ const h = { seats, from, to, why }; (S.holds || (S.holds = [])).push(h); return h; }
const heldSeats = (S, m) => (S.holds || []).reduce((a, h) => m >= h.from && m < h.to ? a + h.seats : a, 0);

/* ---------- the people in the room ---------- */
/* Every seated party is kept in S.parties: who they are, where, what they were served and how it is going. */
const inRoom = S => (S.parties || []).filter(p => p.until > S.m);
const eating = S => inRoom(S).filter(p => p.served && p.foodAt <= S.m && p.until > S.m + 3);
const guestOf = p => p && p.who ? G.guests.find(g => g.id === p.who) || null : null;
const seatsLeft = S => Math.max(0, freeSeats(S, S.m) - heldSeats(S, S.m));
const NUMBER = ["none","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve"];
const wordFor = n => NUMBER[n] || String(n);
const capital = s => s ? s[0].toUpperCase() + s.slice(1) : s;
function tableName(p){
  const g = guestOf(p);
  if(g) return g.name + (p.size > 1 ? "'s table" : "");
  return p.size === 1 ? "a guest eating alone" : `a table of ${wordFor(p.size)}`;
}
/* An evening goes better or worse for one table. It moves tonight's rating, what they remember, what
   they tell people, and your name, by as much as their plates count for. */
function please(S, p, x){
  if(!p || !p.served) return;
  const seen = p.seen, was = seen.score || 0;
  seen.score = +clamp01(was + x).toFixed(3);
  const moved = seen.score - was;
  S.d.satTotal = (S.d.satTotal || 0) + moved * p.served;
  G.rep.standing = clamp01(G.rep.standing + moved * REP.good * p.served);
  G.rep.word = Math.max(0, (G.rep.word || 0) + (wordOfMouthFrom(seen.score) - wordOfMouthFrom(was)) * p.served);
  const mood = moodOf(seen.score);
  if(mood !== seen.mood){
    seen.mood = mood;
    if(mood === "delighted" || mood === "content") seen.why = null;
    emit(S, S.m, "mood", { party:p.party, mood, why:seen.why || null });
  }
}
/* This table becomes somebody you know, from the evening they really had. */
function befriend(S, p, warmth = 0.1, why){
  if(!p || !p.served) return null;
  let g = guestOf(p);
  if(!g){
    g = newGuest(Object.assign({}, p.seen, { mood:p.seen.mood || "content" }), S.eventLuck);
    if(!g) return null;
    p.who = g.id; p.seen.met = true;                     // tonight is already in their memory
    g.next = G.day + 5 + Math.floor(S.eventLuck() * 6);
  }
  g.loyalty = +clamp01(g.loyalty + warmth).toFixed(3);
  if(why) guestMoment(g, why);
  return g;
}
/* A party that was not going to walk in otherwise. `share` of the bill goes back to them.
   `guest` brings somebody you know at the head of it. */
function seatExtra(S, size, share, more){
  const before = S.d.revenue, covers = S.d.covers, from = (S.parties || []).length;
  const guest = more && more.guest;
  if(guest) S.expected = (S.expected || []).filter(e => e.id !== guest.id);     // not twice in one night
  S.bringing = more || null;
  try { partyArrives(S, S.m, size); } finally { S.bringing = null; }
  const bill = S.d.revenue - before, party = (S.parties || []).slice(from)[0] || null;
  if(share && bill) spend(bill * share, "goodwill");        // comped: the bill is rung up and you pay it back
  return { bill, paid: bill * (1 - (share || 0)), seated: S.d.covers - covers, party };
}

/* A BREATHER. Most days ask nothing: the evening after a question is nearly always quiet, unless something was promised.
   A question counts whether or not anybody was watching, and only yesterday's count, so a watched night, a skipped one
   and the order the restaurants play in cannot change what comes up. Something the story asks today counts too. */
function storyAsked(story){
  const list = G.askedOn || (G.askedOn = []);
  if(list[list.length - 1] !== G.day) list.push(G.day);
  if(list.length > 7) list.shift();
  if(story) G.storyAsked = G.day;
}
const resting = () => (G.askedOn || []).includes(G.day - 1) || G.storyAsked === G.day;

/* ---------- the diary ---------- */
function eventId(){ return "e" + (G.eventSeq = (G.eventSeq || 0) + 1); }
/* Something that will happen. `must` things (a contract, a booking, a promise) wait as long as it takes;
   the rest are let go once `keeps` days have passed. `after` waits for another one to finish. */
function later(id, days, data, more){
  const e = eventById(id) || {}, kept = Object.assign({}, data);
  delete kept.party; delete kept.unit;                  // a table and a machine belong to tonight
  const t = Object.assign({ uid:eventId(), id, due:G.day + days, data:kept, state:"waiting", must:!!e.must,
                            until:e.must ? null : G.day + days + (e.keeps || 14) }, more);
  (G.threads || (G.threads = [])).push(t);
  return t;
}
/* The end of a diary entry, with a reason. The only way anything leaves. */
function closeEntry(t, state, why){
  G.threads = (G.threads || []).filter(x => x !== t);
  (G.diary || (G.diary = [])).unshift({ uid:t.uid, id:t.id, state, day:G.day, why:why || null });
  if(G.diary.length > 60) G.diary.pop();
}
function lapse(t, e, S){
  const said = e && e.lapse ? e.lapse(t.data, S) : null;
  closeEntry(t, "lapsed", said);
  if(said) say("warn", siteLabel() + said);
}
/* Selling up or closing down: everybody with a promise is told, and paid back. */
function clearDiary(why){
  for(const t of (G.threads || []).slice()){
    const e = eventById(t.id), said = e && e.undo ? e.undo(t.data) : null;
    closeEntry(t, "cancelled", said || why);
    if(said) say("", siteLabel() + said);
  }
}

/* ---------- the events ----------
   when(S, data)  what it is about, null for "not now", or { over:"why" } for "it never will"
   tell(f)        { title, body, why }
   choices(S, f)  [{ label, hint, cost, cue, run() -> what happened }]
   live           needs something in the room, so it may turn up at any minute
   critical       pauses a watched night, and is settled there and then
   safe, best     what happens if nobody answers; what a good manager would do
   routine        may be given a standing order; a manager handles it
   waits          nobody has to answer tonight: it goes to the desk. lapse(f) is what silence costs
   quiet          asks nothing. follow: only ever comes from the diary. must, keeps: see later()
   f.party is the table, f.id or f.staff the people, f.unit the machine, f.dish the dish           */
const HOUSE_EVENTS = [];
function eventById(id){ return HOUSE_EVENTS.find(e => e.id === id); }

/* ---------- a night ---------- */
/* The first day of a game is in spring. Ninety days to a season. */
function seasonOf(day){ return ["spring", "summer", "fall", "winter"][Math.floor(((day - 1) % 360) / 90)]; }
const peopleIn = d => [d && d.pid, d && d.id].filter(Boolean);
const metLately = e => {
  const seen = G.eventsSeen || {}, wait = e.aim && G.ambition === e.aim ? 0.5 : 1;      // what you say you are after finds you sooner
  if(seen[e.id] != null && G.day - seen[e.id] < (e.cooldown || 0) * wait * (e.trouble ? EVENTS_PACE.calm : 1)) return true;
  return !!e.rare && G.sites.some(s => (s.eventsSeen || {})[e.id] != null && G.day - s.eventsSeen[e.id] < e.rare * wait);
};

function planTonight(S){
  const luck = S.eventLuck, out = [];
  if(!openHoursRange()) return out;
  // Answers nobody gave, and things that waited too long.
  for(const t of (G.threads || []).slice()){
    const e = eventById(t.id);
    if(!e) closeEntry(t, "cancelled", "no longer in the game");
    else if((t.state === "asking" && G.day >= t.until) || (t.state !== "asking" && !t.must && t.until != null && G.day > t.until)) lapse(t, e, S);
  }
  const busy = new Set(), due = (G.threads || []).filter(t => t.state !== "asking" && t.due <= G.day &&
    !(t.after && G.threads.some(x => x.uid === t.after)));
  const rank = t => (t.must ? 0 : 10) - (eventById(t.id).priority || 0);
  due.sort((a, b) => rank(a) - rank(b) || a.due - b.due || (a.uid < b.uid ? -1 : 1));
  let asks = 0, n = 0;
  for(const t of due){
    const e = eventById(t.id);
    // One thing at a time with any one person, and no more than two questions, unless it was promised.
    if(!t.must && !e.quiet && (asks >= 2 || peopleIn(t.data).some(p => busy.has(p)))) continue;
    peopleIn(t.data).forEach(p => busy.add(p));
    if(!e.quiet) asks++;
    const at = openMinuteAt(e.share != null ? e.share : Math.min(0.75, 0.2 + n++ * 0.18));
    out.push({ thread:t.uid, id:t.id, at, until:t.must ? Infinity : at + EVENTS_PACE.wait });   // a promise waits all night
    if(t.data.seats) holdSeats(S, t.data.seats, at - 30, at + EVENTS_PACE.wait, "booked");
  }

  const opening = G.day <= 1 && !Object.keys(G.eventsSeen || {}).length;
  let want = opening ? 2
           : G.day <= EVENTS_PACE.settleDays ? 1 + (luck() < EVENTS_PACE.second.opening ? 1 : 0)
           : G.day <= EVENTS_PACE.earlyDays ? 1 + (luck() < EVENTS_PACE.second.early ? 1 : 0)
           : luck() < EVENTS_PACE.later * 2 / (1 + G.sites.length) ? 1 : 0;
  if(G.day > 1 && luck() >= (resting() ? EVENTS_PACE.rest : EVENTS_PACE.fresh)) want = 0;
  want = Math.max(0, want - asks);
  if(opening && want){ const first = planOpening(S); if(first){ out.push(first); want--; } }
  for(let i = 0; i < want; i++){
    const at = openMinuteAt((out.length === 0 ? 0.12 : 0.45) + luck() * 0.25);
    out.push({ slot:true, at, until:at + EVENTS_PACE.wait, order:shuffled(S, i) });
  }
  return out.sort((a, b) => a.at - b.at);
}
/* What might come up, likeliest first: things not met before, or longest ago. */
function shuffled(S){
  const seen = G.eventsSeen || (G.eventsSeen = {}), luck = S.eventLuck;
  return HOUSE_EVENTS.filter(e => !e.follow && !e.opening && !e.trouble && G.day >= (e.minDay || 0) && !metLately(e) &&
                                  !(G.threads || []).some(t => t.id === e.id && t.state === "asking"))
    .map(e => ({ id:e.id, w:Math.pow(luck(), 1 / (seen[e.id] == null ? 3 : Math.max(0.2, Math.min(2, (G.day - seen[e.id]) / (e.cooldown || 1) - 0.5)))) }))
    .sort((a, b) => b.w - a.w).map(x => x.id);
}

const standingAnswer = kind => (G.policies || {})[kind];
const PREFS = { pause:"critical", hand:{} };             // pause: critical | all | never.  hand: areas a manager decides
const prefs = () => Object.assign({}, PREFS, G.prefs);
function setPrefs(p){ G.prefs = Object.assign(prefs(), p); }

/* Half an hour later: the rest of a party, or a delivery at the back door. Plain data, so it can be saved. */
function arriveLate(S, g){
  if(g.seat) seatExtra(S, g.seat, 0);
  for(const b of g.buy || []){ const paid = orderStock(b.id, b.qty); if(paid) spend(paid * 0.6, "food"); }
}
/* Anything due at this minute. Returns true if a watched night has to stop. */
function runAgenda(S, m){
  S.m = m;
  const closes = S.closes > m ? S.closes : S.closes = closingAfter(m);
  if(S.ask){                                             // stopped here last time, and carried on
    const a = S.ask; S.ask = null;
    if(a.critical) decide(S, a, null, "nobody");
    return false;
  }
  for(const g of (S.coming || []).filter(g => g.at <= m)){ arriveLate(S, g); S.coming = S.coming.filter(x => x !== g); }
  for(const a of (S.open || []).slice()){
    if(a.staff.some(id => !everyone().some(p => p.id === id))) endSituation(S, a, "cancelled", null);
    else if(m >= a.expires) decide(S, a, null, "nobody");
  }
  if((S.open || []).length >= EVENTS_PACE.most || m < (S.quietUntil || 0) || closes - m < 10) return false;

  // Trouble in the room comes first, and at most once a night.
  if(!S.troubled && m % 5 === 0){
    for(const e of HOUSE_EVENTS){
      if(!e.trouble || metLately(e)) continue;
      const found = e.when(S, {});
      if(found && !found.over){ S.troubled = true; return raise(S, e, found, null); }
    }
  }
  for(const item of S.agenda.slice()){
    if(item.at > m) break;
    const over = () => S.agenda.splice(S.agenda.indexOf(item), 1);
    if(item.thread){
      const t = (G.threads || []).find(x => x.uid === item.thread), e = t && eventById(t.id);
      if(!e){ over(); continue; }
      const found = e.when(S, t.data);
      if(found && found.over){ over(); closeEntry(t, "cancelled", found.over); if(found.over !== true) say("", siteLabel() + found.over); continue; }
      if(found){ over(); return raise(S, e, Object.assign({}, t.data, found), t); }
      if(m >= item.until){ over(); notTonight(t); }
      continue;
    }
    if((S.asked || 0) >= EVENTS_PACE.asks){ over(); continue; }
    for(const id of item.order){
      const e = eventById(id);
      if(!e.live && m < item.until) continue;            // give the room a chance to supply something
      if(metLately(e)) continue;
      const found = e.when(S, {});
      if(found && !found.over){ over(); return raise(S, e, found, null); }
    }
    if(m >= item.until) over();                          // a quiet night, and nothing is made up to fill it
  }
  return false;
}

/* It stays in the diary for tomorrow. After a week of tomorrows the people concerned are told. */
function notTonight(t){
  t.due = G.day + 1; t.tries = (t.tries || 0) + 1;
  if(t.tries < 7) return;
  const e = eventById(t.id), said = e.undo ? e.undo(t.data) : null;
  closeEntry(t, "cancelled", said || "there was never a night for it");
  if(said) say("warn", siteLabel() + said);
}

/* The minute the doors next close. */
function closingAfter(m){ let h = Math.floor(m / 60); while(h < 24 && isOpenAt(h)) h++; return h * 60; }

/* What a screen needs to know about it, besides the words. */
function raise(S, e, f, t){
  if(!t) (G.eventsSeen || (G.eventsSeen = {}))[e.id] = G.day;
  const p = f.party || null, g = guestOf(p) || (f.pid && G.guests.find(x => x.id === f.pid)) || null;
  const stays = S.m + (e.stays || EVENTS_PACE.stays);
  const ask = Object.assign({ uid:t ? t.uid : eventId(), kind:e.id, event:true, state:"open",
    category: e.quiet ? "info" : e.critical ? "critical" : "interactive", critical:!!e.critical, area:e.area || "guests",
    priority: e.critical ? 3 : e.priority || (e.trouble ? 2 : 1), routine:!!e.routine, waits:!!e.waits, safe:e.safe || 0,
    site:G.sites[G.active].id, restaurant:G.name || "", partyId:p ? p.party : null, tables:p ? p.tables : null, guest:g ? { id:g.id, name:g.name } : null,
    mood:p && p.seen ? p.seen.mood || null : null, staff:[f.id, ...(f.staff || [])].filter(id => id && everyone().some(x => x.id === id)), server:p ? p.server || null : null,
    unit:f.unit ? { station:f.unit.station, index:f.unit.index } : null, dish:f.dish || null,
    place:e.place || (p ? "table" : f.unit ? "station" : "door"), cue:e.cue || null,
    day:G.day, opened:S.m, expires:e.critical ? S.m : Math.min(S.closes - 1, Math.max(S.m + 5, p && p.served ? Math.min(stays, p.until - 1) : stays)),
    data:Object.assign({}, f), thread:t ? t.uid : null }, e.tell(f));
  delete ask.data.party; delete ask.data.unit;
  ask.facts = f;                                          // what its answers act on, for a save made while it is open
  ask.acts = e.choices(S, f).map((a, i) => ({ label:a.label, hint:a.hint || "", cost:a.cost || 0, cue:a.cue || null, run:a.run,
                                              fn:() => answerSituation(ask.uid, i) }));
  if(e.start) e.start(S, f);
  if(!e.quiet) S.asked = (S.asked || 0) + 1;
  S.quietUntil = S.m + EVENTS_PACE.gap;

  const order = standingAnswer(e.id), boss = S.led ? leadOf() : managerOf();
  const handled = e.quiet || ask.acts.length < 2 ? "nobody" : order != null ? "order"
                : S.led && boss ? (e.waits ? "nobody" : "lead") : boss && !e.critical && (e.routine || prefs().hand[ask.area]) ? "manager" : null;
  if(!handled || handled === "nobody" && e.waits && ask.acts.length > 1) storyAsked();
  if(!e.quiet) emit(S, S.m, "house_event", Object.assign(situationView(ask), { asked:!!S.watched && !handled }));
  if(handled){ decide(S, ask, handled === "order" ? order : ["manager", "lead"].includes(handled) ? managersChoice(S, e, ask, boss) : null, handled); return false; }
  if(e.critical && !S.watched){ decide(S, ask, null, "nobody"); return false; }
  if(!e.critical) (S.open || (S.open = [])).push(ask);
  const pause = prefs().pause;
  // Only a critical one stops the clock, and the very first question of a new game.
  const first = G.day <= 1 && S.asked === 1 && !e.quiet;
  if(S.watched && pause !== "never" && (e.critical || pause === "all" || first)){ S.ask = ask; return true; }
  return false;
}
/* Good managers see what the moment needs. Weaker ones do the cautious thing. */
function managersChoice(S, e, ask, boss){
  const best = typeof e.best === "function" ? e.best(S, ask.data) : e.best;
  return best != null && ask.acts[best] && G.cash > ask.acts[best].cost * 10 && S.eventLuck() < judgment(boss) ? best : ask.safe;
}

/* by: you | order | manager | lead | nobody */
function decide(S, ask, index, by){
  if(ask.state !== "open") return null;
  const e = eventById(ask.kind), nobody = by === "nobody";
  if(nobody && ask.waits && standingAnswer(ask.kind) == null){ toTheDesk(ask); endSituation(S, ask, "waiting", null); return null; }
  const choice = ask.acts[index] || ask.acts[ask.safe] || ask.acts[0], i = ask.acts.indexOf(choice);
  ask.state = "deciding";
  const before = { cash:G.cash, standing:G.rep.standing, word:G.rep.word || 0 };
  const here = (S.parties || []).length, said = choice.run();
  const result = { by, choice:i, label:choice.label, cue:choice.cue, said,
                   cash:Math.round((G.cash - before.cash) * 100) / 100, standing:+(G.rep.standing - before.standing).toFixed(4),
                   word:Math.round((G.rep.word || 0) - before.word),
                   seated:(S.parties || []).slice(here).map(p => p.party) };      // anybody it brought to a table
  S.happened.push({ uid:ask.uid, id:ask.kind, title:ask.title, choice:choice.label, said, auto:by !== "you", by });
  endSituation(S, ask, "resolved", result);
  const boss = by === "lead" ? leadOf() : by === "manager" && managerOf();
  if(said) say(by === "you" ? "you" : "", siteLabel() + (by !== "you" && ask.title ? `${ask.title} ${boss ? boss.name + " dealt with it: " : ""}${said}` : said));
  return said;
}
function endSituation(S, ask, state, result){
  ask.state = state; ask.result = result;
  S.open = (S.open || []).filter(a => a !== ask);
  if(S.ask === ask) S.ask = null;
  const t = ask.thread && (G.threads || []).find(x => x.uid === ask.thread);
  if(t && state !== "waiting") closeEntry(t, state === "resolved" ? "done" : state, result && result.said);
  emit(S, S.m, "house_event_decided", { party:ask.partyId, uid:ask.uid, id:ask.kind, state, choice:result ? result.choice : null,
                                        auto:!result || result.by !== "you", result });
}
/* Every question still open when the doors close. */
function settleTheNight(S){
  if(S.ask){ const a = S.ask; S.ask = null; if(a.critical) decide(S, a, null, "nobody"); }
  for(const a of (S.open || []).slice()) decide(S, a, null, "nobody");
  for(const g of S.coming || []) arriveLate(S, g);
  S.coming = [];
  for(const item of S.agenda || []){ const t = item.thread && (G.threads || []).find(x => x.uid === item.thread); if(t && t.state !== "asking") notTonight(t); }
  if(S.agenda) S.agenda = [];
}

/* ---------- the desk: questions that can wait until morning ---------- */
function toTheDesk(ask){
  const t = (ask.thread && (G.threads || []).find(x => x.uid === ask.thread)) || later(ask.kind, 0, ask.data, { uid:ask.uid });
  t.state = "asking"; t.until = G.day + EVENTS_PACE.desk; t.fresh = true;
}
/* An evening that is not one: enough for a choice made in the office. */
function office(uid){
  let salt = 0; for(const c of uid) salt = Math.imul(salt ^ c.charCodeAt(0), 16777619) >>> 0;
  return { site:G.active, office:true, m:0, d:{ revenue:0, covers:0, walkouts:0 }, eventLuck:rng(nightSeed(G.seed ^ salt, G.active, G.day)),
           luck:null, happened:[], parties:[], open:[], cookFree:[0], seatsBusy:[], visits:[], agenda:[] };
}
function deskItem(t){
  const S = office(t.uid), e = eventById(t.id), f = e.when(S, t.data);
  if(!f || f.over) return null;
  const all = Object.assign({}, t.data, f, e.keep ? t.data : null), told = e.tell(all);
  return { S, e, t, all, ask:Object.assign({ uid:t.uid, kind:t.id, event:true, state:"open", desk:true, category:e.critical ? "critical" : "interactive",
    critical:!!e.critical, area:e.area || "guests", priority:e.critical ? 3 : 1, routine:!!e.routine, waits:true, safe:e.safe || 0, site:G.sites[G.active].id, restaurant:G.name || "",
    partyId:null, tables:null, guest:t.data.pid ? { id:t.data.pid, name:t.data.who } : null, mood:null, staff:[all.id].filter(Boolean), unit:null, dish:all.dish || null,
    place:"office", cue:null, day:G.day, opened:null, expires:null, until:t.until, thread:t.uid, data:t.data,
    acts:e.choices(S, all).map((a, i) => ({ label:a.label, hint:a.hint || "", cost:a.cost || 0, cue:a.cue || null, run:a.run, fn:() => answerSituation(t.uid, i) })) }, told) };
}

/* ---------- for any screen ---------- */
/* A situation as plain data: safe to save, send or draw. */
function situationView(a){
  return { uid:a.uid, id:a.kind, category:a.category, priority:a.priority, state:a.state, area:a.area, site:a.site, restaurant:a.restaurant,
           title:a.title, body:a.body, why:a.why || null, party:a.partyId, tables:a.tables, guest:a.guest, staff:a.staff, unit:a.unit, dish:a.dish,
           place:a.place, server:a.server || null, mood:a.mood, cue:a.cue, day:a.day, opened:a.opened, expires:a.expires, until:a.until || null, routine:a.routine, safe:a.safe,
           choices:a.acts.map((c, i) => ({ index:i, label:c.label, hint:c.hint, cost:c.cost, affordable:c.cost <= Math.max(0, G.cash), cue:c.cue })),
           result:a.result || null };
}
/* Everything waiting for an answer: in the room tonight, then on the desk, at every restaurant. */
function situations(){
  const out = [];
  if(LIVE) onNight(LIVE.S, () => { for(const a of [LIVE.S.ask, ...(LIVE.S.open || [])]) if(a && !out.some(x => x.uid === a.uid)) out.push(situationView(a)); });
  G.sites.forEach((s, i) => withSite(i, () => {
    for(const t of (s.threads || []).filter(t => t.state === "asking")){ const d = deskItem(t); if(d) out.push(situationView(d.ask)); }
  }));
  return out.sort((a, b) => b.priority - a.priority);
}
/* Answer one by its uid. Returns what happened, or null if it is no longer there to answer. */
function answerSituation(uid, index){
  if(LIVE){
    const S = LIVE.S, a = [S.ask, ...(S.open || [])].find(x => x && x.uid === uid);
    if(a) return a.acts[index] ? onNight(S, () => decide(S, a, index, "you")) : null;
  }
  for(let i = 0; i < G.sites.length; i++){
    const t = (G.sites[i].threads || []).find(t => t.uid === uid && t.state === "asking");
    if(!t) continue;
    return withSite(i, () => { const d = deskItem(t); return d && d.ask.acts[index] ? decide(d.S, d.ask, index, "you") : null; });
  }
  return null;
}
/* Something on a desk that should stop a player who is skipping days. Said once. */
function urgentDesk(){
  for(let i = 0; i < G.sites.length; i++) for(const t of G.sites[i].threads || [])
    if(t.state === "asking" && t.fresh){ t.fresh = false; const d = (eventById(t.id).critical || eventById(t.id).stops) && withSite(i, () => deskItem(t)); if(d) return { site:i, ask:d.ask }; }
  return null;
}
/* A standing order for a routine event; null clears it. */
function setPolicy(id, index){
  G.policies = G.policies || {};
  if(index == null) delete G.policies[id]; else G.policies[id] = index;
}

/* THE END OF THE DAY, in a few lines: what happened, the biggest reason trade was lost, who is worth
   remembering, and what tomorrow holds. Read from G.lastNight; nothing is computed twice. */
const LOST_BECAUSE = {
  walked:n => `${n} sat down and gave up waiting. The kitchen could not keep up.`,
  wait:n => `${n} saw the wait and went elsewhere.`,
  full:n => `${n} found no free table.`,
  price:n => `${n} read the prices and kept walking.`
};
function dayReport(){
  const last = G.lastNight;
  if(!last) return null;
  const lost = Object.entries(last.lost).sort((a, b) => b[1] - a[1])[0];
  const moments = G.career.news && G.career.news.day === G.day ? G.career.news.lines.slice() : [], page = memoryOf(last.day);
  // One highlight: a page in the scrapbook is the same news as somebody's first return or the first regular.
  if(G.firstNews && G.firstNews.day === last.day && !(page && ["again", "regular"].includes(G.firstNews.id))) moments.unshift(G.firstNews.line);
  const quiet = !page && quietOf(last.day, G.sites[G.active].id);           // what was seen in the room has been seen
  if(quiet) moments.unshift(quiet);
  if(page) moments.unshift(page);
  for(const v of last.guests){
    const p = v.id && G.guests.find(x => x.id === v.id);
    if(v.critic) moments.push("A food critic may have been in.");
    else if(p && v.gripe) moments.push(`${p.name}: ${v.gripe}`);
    else if(p && v.occasion && v.mood === "delighted") moments.push(`${p.name} had a ${v.occasion.replace("_", " ")} to remember.`);
    else if(p && isRegular(p) && v.mood === "upset") moments.push(`${p.name} left upset.`);
    else if(p && isRegular(p) && v.mood === "delighted") moments.push(`${p.name} went home delighted.`);
  }
  const tomorrow = [];
  for(const p of G.guests){
    const o = daysToOccasion(p);
    if(isRegular(p) && o.days === 0) tomorrow.push(`It is ${p.name}'s ${o.kind}.`);
    else if(isRegular(p) && p.next <= G.day) tomorrow.push(`${p.name} is likely in.`);
  }
  const soon = (G.threads || []).filter(t => t.state !== "asking" && t.due - G.day <= 3).sort((a, b) => b.due - a.due);
  for(const t of soon){
    const e = eventById(t.id), what = e && e.ahead && e.ahead(t.data, t.due - G.day);
    if(what) tomorrow.unshift(what);
  }
  const due = taxOwed(), left = taxDay() - G.day;
  if(due > 0 && left <= 5) tomorrow.unshift(`Tax of ${formatMoney(due)} is due in ${left} day${left === 1 ? "" : "s"}.`);
  return {
    day:last.day, covers:last.covers, takings:last.takings,
    why: lost && lost[1] >= 4 ? LOST_BECAUSE[lost[0]](lost[1]) : null,
    cost: last.cost || null, led: last.led || null,
    decisions: last.events.filter(e => e.said).map(e => e.said),
    project: G.projectNews ? G.projectNews.line : null,
    moments: moments.slice(0, 3), tomorrow: tomorrow.slice(0, 3)
  };
}
const whenIs = days => days <= 0 ? "tonight" : days === 1 ? "tomorrow" : `in ${days} days`;
