/* THE STORY MACHINE -- plays the chapters. A chapter (chapter_*.js) is plain data: who is in it, what is said, when,
   and the things worth trying. This file decides what is due, remembers what was said, and carries out the few things a
   choice may do. It gives nothing away for free and closes nothing: every screen works from the first minute, and an aim
   somebody has already dealt with is ticked off without a word.

     SIM.story()                       what to show now: a conversation, people who want a word, one aim
     SIM.do("storyRead", {line})       how far they have read
     SIM.do("storyChoose", {index})    answer
     SIM.do("storyNext")               close a conversation that asks nothing
     SIM.do("storyOpen", {id})         hear somebody who wants a word
     SIM.do("storySkip")               skip to the answer, or to the end
     SIM.do("aimSkip", {id})           not this one
     SIM.do("storyGuided", {on})       the aims, on or off

   Kept in G.chapter. A sandbox game and every older save have none. How to write one: docs/story-handoff.md.
   Load after people.js and career.js, before the chapters. No page code and no chance. */
"use strict";

const CHAPTERS = {};
const SHARED_AIMS = [];                          // aims every background shares: chapter_lessons.js
const chapterNow = () => (G && G.chapter && CHAPTERS[G.chapter.id]) || null;
const allAims = c => [...(c.aims || []), ...SHARED_AIMS].filter((a, i, l) => l.findIndex(b => b.id === a.id) === i);

/* ---------- who ---------- */
/* Somebody in the cast, as they are in the restaurant today; null if they have gone. */
function castMember(key){
  const c = chapterNow(), who = c && c.cast[key];
  if(!who) return null;
  if(who.as === "staff"){ for(const s of G.sites){ const p = [...s.cooks, ...s.servers].find(p => p.id === key); if(p) return p; } return null; }
  if(who.as === "guest"){ for(const s of G.sites){ const p = (s.guests || []).find(p => p.id === key); if(p) return p; } return null; }
  return who;                                // on the telephone, or remembered
}
const firstName = s => String(s || "").split(" ")[0];
function fillIn(text){
  return String(text).replace(/\{(\w+)\}/g, (all, k) => {
    if(k === "player") return firstName(G.chapter.player) || "boss";
    if(k === "restaurant") return G.sites[0].name;
    const p = castMember(k);
    if(p) return firstName(p.name);
    const c = chapterNow().cast[k];
    return c ? firstName(c.name) : all;
  });
}

/* ---------- what can be true ----------
   Every condition a chapter may use. `n` is what it wrote; true or false. */
const home = () => G.sites[0];
const lastNight = () => home().metrics[home().metrics.length - 1] || null;
/* What is theirs: a rescue by the bank is not money they have made. */
const ownMoney = () => G.cash - (G.loan ? G.loan.owed : 0);
const weekOf = k => home().metrics.slice(-7).reduce((a, m) => a + (m[k] || 0), 0);
/* What they have done since taking over, compared with how it was. */
function inventoryOf(s){
  return { prices:JSON.stringify([...s.onMenu].sort().map(id => s.prices[id])), menu:[...s.onMenu].sort().join(), supplier:s.supplier, hours:JSON.stringify(s.windows.map(w => [w.from, w.to])),
    staff:[...s.cooks, ...s.servers].map(p => p.id).sort().join(), wages:[...s.cooks, ...s.servers].map(p => p.id + p.wage).sort().join(),
    machines:Object.keys(s.stations).flatMap(st => s.stations[st].map(u => u.uid || u.id)).sort().join(), seats:s.seats, campaign:JSON.stringify(s.campaign), name:s.name, floor:JSON.stringify(s.floor && s.floor.tables), featured:s.featured };
}
let closing = false;
const FACTS = {
  day: n => G.day - (closing ? 1 : 0) >= n,                                   // at closing, the day that has just ended
  before: n => G.day < n,
  after: id => G.chapter.told[id] != null && G.chapter.told[id] < G.day,       // told on an earlier day
  told: id => G.chapter.told[id] != null,
  notTold: id => G.chapter.told[id] == null,
  daysSince: ([id, n]) => G.chapter.told[id] != null && G.day - G.chapter.told[id] >= n,
  chose: ([id, answer]) => G.chapter.chose[id] === answer,
  here: key => !!castMember(key),
  gone: key => !castMember(key),
  aimDone: id => (G.chapter.aims[id] || {}).done != null,
  nights: n => home().metrics.length >= n,
  served: n => !!lastNight() && lastNight().covers >= n,
  servedUnder: n => !!lastNight() && lastNight().covers < n,
  walkouts: n => !!lastNight() && lastNight().walkouts >= n,
  binned: n => weekOf("spoiled") >= n,                                       // dollars of food, this week
  lostMoney: () => home().metrics.length > 0 && ownMoney() < G.chapter.cash,             // since the beginning, after every bill, what the bank lent not counted
  madeMoney: () => home().metrics.length > 0 && ownMoney() >= G.chapter.cash,
  rescued: yes => ((G.books.by.loan || 0) > 0) === yes,                      // the bank has had to cover the account, whether or not it is paid back
  owes: yes => !!G.loan === yes,
  cashUnder: n => G.cash < n, cashOver: n => G.cash >= n,
  standingUnder: n => home().rep.standing * 100 < n, standingOver: n => home().rep.standing * 100 >= n,
  knownUnder: n => withSite(0, () => awareness()) * 100 < n,
  onMenu: id => home().onMenu.has(id), offMenu: id => !home().onMenu.has(id),
  soldUnder: ([id, n]) => home().metrics.length >= 3 && (home().dishHistory[id] || []).slice(-7).reduce((a, b) => a + b, 0) < n,
  worn: st => (home().stations[st] || []).some(u => withSite(0, () => unitCondition(u)) < WEAR.breakBelow),
  broken: st => (home().stations[st] || []).some(u => u.down), working: st => (home().stations[st] || []).some(u => !u.down),
  changed: what => inventoryOf(home())[what] !== G.chapter.was[what],         // prices menu supplier hours staff wages machines seats campaign name floor featured
  same: what => inventoryOf(home())[what] === G.chapter.was[what],
  cardUnder: n => home().onMenu.size < n,
  advertising: yes => !!home().campaign === yes,
  came: key => { const p = castMember(key); return !!(p && p.history && p.history[0] && p.history[0].day === G.day - 1 && p.history[0].mood !== "turned_away"); },
  turnedAway: key => { const p = castMember(key); return !!(p && p.history && p.history[0] && p.history[0].day === G.day - 1 && p.history[0].mood === "turned_away"); },
  restaurants: n => G.sites.length >= n,
  saw: tab => (G.chapter.saw || {})[tab] != null,                            // a page of the office: menu team pantry service books build
  // during dinner only
  open: n => !!LIVE && LIVE.S.m - LIVE.startM >= n,                           // minutes since the doors opened
  servedTonight: n => !!LIVE && LIVE.S.d.covers >= n,
  walkoutsTonight: n => !!LIVE && LIVE.S.d.walkouts >= n,
  seated: key => !!LIVE && !!tableOf(key)
};
const PAIRS = new Set(["chose", "daysSince", "soldUnder"]);      // these take two things; any other list means "all of these"
const TONIGHT = new Set(["open", "servedTonight", "walkoutsTonight", "seated"]);
const isTrue = when => Object.keys(when || {}).every(k => [].concat(PAIRS.has(k) ? [when[k]] : when[k]).every(v => FACTS[k](v)));
/* Where a guest of ours is sitting tonight. */
function tableOf(key){
  const seat = LIVE && (LIVE.S.told || []).find(e => e.type === "arrived" && e.known && e.known.id === key);
  const at = seat && LIVE.S.told.find(e => e.type === "seated" && e.party === seat.party);
  return at && !LIVE.S.told.some(e => e.type === "party_left" && e.party === seat.party) ? (at.tables || ["?"])[0] : null;
}

/* ---------- what a choice may do ----------
   Small, and always the same rules as the rest of the game. Costs are taken like any other; `cost` on the choice is shown. */
const DOES = {
  morale: ({ who, by }) => { const all = who === "everyone" ? hired() : [castMember(who)].filter(Boolean); cheer(all, Math.max(-0.3, Math.min(0.3, by))); },
  loyalty: ({ who, by }) => { const p = castMember(who); if(p && p.loyalty != null) p.loyalty = clamp01(p.loyalty + Math.max(-0.3, Math.min(0.3, by))); },
  settle: who => { const p = castMember(who); if(p) settled(p); },            // not looking for another job this year
  restless: who => { const p = castMember(who); if(p) p.restless = true; },
  remember: ({ who, what }) => { const p = castMember(who), c = chapterNow().cast[who]; if(p) (c.as === "staff" ? staffMoment : guestMoment)(p, fillIn(what)); },
  word: n => talk(Math.max(-200, Math.min(200, n))),                          // people telling people
  price: ({ dish, to }) => { home().prices[dish] = to; },
  prices: by => { for(const id of home().onMenu) home().prices[id] = Math.round(home().prices[id] * Math.max(0.7, Math.min(1.5, by)) * 2) / 2; },
  takeOff: id => { if(home().onMenu.size > 1) home().onMenu.delete(id); if(home().featured === id) home().featured = null; },
  feature: id => { if(home().onMenu.has(id)) home().featured = id; },
  breaks: st => { const u = (home().stations[st] || []).find(u => unitCondition(u) < WEAR.breakBelow); if(u) u.down = true; },
  repair: () => { repairAll(); },
  wage: ({ who, by }) => { const p = castMember(who); if(p) p.wage = Math.round(p.wage * Math.max(0.8, Math.min(1.4, by)) * 100) / 100; },
  supplier: id => { switchSupplier(id); },
  hours: name => { const h = HOUR_PRESETS.find(h => h.name === name); if(h){ G.windows = JSON.parse(JSON.stringify(h.w)); G.suggest = null; } },
  develop: ({ dish, by }) => { developDish(dish, Math.max(0, Math.min(3000, by))); },      // dollars' worth of work on a dish, at most its first step
  advertise: c => { home().campaign = c; },                                   // { channel, claim }, or null to stop
  buy: id => { const e = EQUIPMENT.find(e => e.id === id); if(e) buyEquip(e); },       // pays for itself: give the choice cost:{ machine:id } as well
  putOn: id => { if(!home().onMenu.has(id)) putOnCard(id); },
  letGo: who => { const p = castMember(who); if(p) letGo(p); },
  hint: () => {}
};
const costOf = ch => ch.cost && ch.cost.machine ? EQUIPMENT.find(e => e.id === ch.cost.machine).cost : ch.cost === "repair" ? withSite(0, () => downUnits().reduce((a, d) => a + repairCostOf(d.u), 0)) : ch.cost || 0;
function carryOut(does){ withSite(0, () => { for(const k of Object.keys(does || {})) for(const v of [].concat(does[k])) DOES[k](v); }); }

/* ---------- time ---------- */
function startChapter(id, { player, guided }){
  G.chapter = { id, player:player || "", guided:guided !== false, since:G.day, cash:G.cash, told:{}, chose:{}, line:0, now:null, queue:[], waiting:[], aims:{}, saw:{}, was:null };
  G.chapter.was = inventoryOf(home());
  storyTime("morning");
}
/* A beat can play if everybody who speaks in it is still here. */
const canPlay = b => (b.lines || []).every(l => !l.who || l.who === "you" || castMember(l.who));
/* Called every morning, at closing, and each minute of a dinner somebody is watching. */
function storyTime(at){ closing = at === "closed"; try{ return dueNow(at); } finally{ closing = false; } }
function dueNow(at){
  const c = chapterNow(), s = G && G.chapter;
  if(!c || isClosed()) return false;
  const passing = id => c.beats.some(b => b.id === id && b.at === "service");
  if(at !== "service") s.waiting = s.waiting.filter(id => !passing(id));    // something at a table is over when the table is
  if(at === "morning"){
    // Somebody who has left, or whose moment has passed, no longer wants a word.
    s.waiting = s.waiting.filter(id => { const b = c.beats.find(b => b.id === id); return b && canPlay(b) && !(b.until && G.day > b.until); });
  }
  for(const b of c.beats){
    if(b.at !== at || s.told[b.id] != null || s.now === b.id || s.queue.includes(b.id) || s.waiting.includes(b.id)) continue;
    if(b.until && G.day > b.until || !isTrue(b.when) || !canPlay(b)) continue;
    if(at === "service" && (s.now || s.queue.length)) return false;          // one thing at a time while people are eating
    if(at !== "service" && STORY_CALM && canWait(b)) continue;
    if(isOverheard(b)){ overhear(b, at); if(at === "service") break; continue; }
    if(b.start) carryOut(b.start);
    (b.plays === "now" ? s.queue : s.waiting).push(b.id);
    if((b.choices || []).length) storyAsked(true);                               // the evening keeps quiet for it
    if(at === "service") break;
  }
  nextBeat(); tickAims();
  return !!s.now;
}
/* One thing at a time. A second remark keeps for tomorrow; a question keeps while another is unanswered or yesterday had one,
   for four days at the most and never past its last. The first week keeps its days: late help with the prices cost a tenth of the month's sales. */
let STORY_CALM = false;
function canWait(b){
  const s = G.chapter, first = (b.when && b.when.day) || 0;
  if(b.until == null || G.day >= b.until) return false;
  if(isOverheard(b)) return (s.passing || []).some(x => x.day === G.day);
  if(first < 6 || b.plays === "now" || b.start || !(b.choices || []).length || G.day >= first + 4) return false;
  return resting() || s.queue.concat(s.now || [], s.waiting).some(id => { const o = chapterNow().beats.find(x => x.id === id); return !!o && (o.choices || []).length > 0; });
}
/* SOMETHING OVERHEARD asks nothing: one line in passing, no card and no button. It counts as told at once, so it can never be
   left behind, and the whole of it is kept in storyHistory(). One that asks or does something is never overheard, whatever it
   says it is: nobody's answer is given for them. */
const isOverheard = b => b.plays === "overheard" && !(b.choices || []).length && !b.start;
function overhear(b, at){
  const s = G.chapter;
  s.told[b.id] = G.day;
  s.passing = (s.passing || []).filter(x => x.day === G.day).concat({ id:b.id, day:G.day, at });
}
/* The line that is heard: `heard` if the beat has one, otherwise the first thing anybody says. */
function heardLine(b){
  const first = b.lines.find(l => l.who) || b.lines[0], said = b.heard || first;
  return { who:speaker(said.who), say:fillIn(said.say) };
}
/* Everything said so far, oldest first, with what the player answered. */
function storyHistory(){
  const c = chapterNow(), s = G && G.chapter;
  if(!c) return [];
  return c.beats.filter(b => s.told[b.id] != null).map((b, i) => ({ id:b.id, day:s.told[b.id], at:b.at, order:i, title:b.title ? fillIn(b.title) : null, overheard:isOverheard(b),
    lines:(b.lines || []).map(l => ({ who:speaker(l.who), say:fillIn(l.say) })),
    answer:s.chose[b.id] == null ? null : { label:fillIn(b.choices[s.chose[b.id]].label), then:b.choices[s.chose[b.id]].then ? fillIn(b.choices[s.chose[b.id]].then) : null } }))
    .sort((a, b) => a.day - b.day || (a.at === "closed") - (b.at === "closed") || a.order - b.order).map(({ order, ...x }) => x);
}
function nextBeat(){ const s = G.chapter; if(!s.now && s.queue.length){ s.now = s.queue.shift(); s.line = 0; } }
function endBeat(){ const s = G.chapter; s.told[s.now] = G.day; s.now = null; s.line = 0; nextBeat(); tickAims(); }
const beatNow = () => { const c = chapterNow(); return c && G.chapter.now && c.beats.find(b => b.id === G.chapter.now) || null; };
/* Dinner is starting without the story having been heard out (somebody skipped ahead): what asks nothing is let go. */
const storyWants = () => { const b = beatNow(); return !!b && b.at !== "service"; };

/* ---------- aims: one at a time, and only when it has come up ---------- */
function tickAims(){
  const c = chapterNow(), s = G.chapter;
  if(!c) return;
  const aims = allAims(c);
  for(const a of aims){ const x = s.aims[a.id]; if((!x || x.done == null) && !(x && x.skipped != null) && isTrue(a.done)) s.aims[a.id] = { opened:x ? x.opened : null, done:G.day }; }
  if(!s.guided || aims.some(a => { const x = s.aims[a.id]; return x && x.done == null && x.skipped == null; })) return;
  const next = aims.find(a => !s.aims[a.id] && isTrue(a.when));
  if(next) s.aims[next.id] = { opened:G.day, done:null };
}

/* ---------- for the screen ---------- */
/* Places in a shot are written by name; the screen needs the real table, person or machine. */
function realPlace(p){
  if(!p || typeof p !== "object" || Array.isArray(p)) return p;
  if(p.person){ const who = castMember(p.person); return who ? { person:who.id, off:p.off } : "room"; }
  if(p.guest){ const t = tableOf(p.guest); return t ? { table:t, off:p.off } : "room"; }
  if(p.station){ const u = (home().stations[p.station] || [])[0]; return u ? { machine:u.uid, off:p.off } : "kitchen"; }
  return p;
}
function speaker(key){
  if(!key) return null;
  if(key === "you") return { key, id:null, name:G.chapter.player || "You", role:"you" };
  const c = chapterNow().cast[key], p = castMember(key);
  return { key, id:c.as === "staff" || c.as === "guest" ? key : null, name:(p && p.name) || c.name, role:c.as, about:fillIn(c.about || "") };
}
function aimView(a){ return a && { id:a.id, about:a.about, title:fillIn(a.title), body:fillIn(a.body), where:a.where || null }; }
function storyBook(){
  const c = chapterNow(), s = G.chapter;
  if(!c) return null;
  nameTheMachines();
  const b = beatNow(), aims = allAims(c);
  return {
    chapter:s.id, guided:s.guided, player:s.player,
    now:b && { id:b.id, at:b.at, title:b.title ? fillIn(b.title) : null, line:s.line, lines:(b.lines || []).map(l => ({ who:speaker(l.who), mood:l.mood || null, say:fillIn(l.say) })),
      shots:(b.shots || []).map(x => ({ ...x, from:realPlace(x.from), to:realPlace(x.to), look:realPlace(x.look), lookTo:realPlace(x.lookTo) })),
      choices:(b.choices || []).map((ch, index) => { const cost = costOf(ch); return { index, label:fillIn(ch.label), hint:fillIn(ch.hint || ""), cost, can:G.cash >= cost }; }) },
    said:s.says || null,                       // what came of the last answer, to show once
    overheard:(s.passing || []).filter(x => x.day === G.day).map(x => { const b = c.beats.find(b => b.id === x.id); return b && { id:x.id, at:x.at, title:b.title ? fillIn(b.title) : null, ...heardLine(b) }; }).filter(Boolean),
    // Whoever will not wait comes first: the screen has room for three.
    waiting:s.waiting.map(id => c.beats.find(b => b.id === id)).sort((a, b) => (b.at === "service") - (a.at === "service") || (a.until == null ? 1e9 : a.until) - (b.until == null ? 1e9 : b.until)).map(({ id }) => { const w = c.beats.find(b => b.id === id), l = w.lines.find(l => l.who && l.who !== "you"); return { id, who:speaker(l && l.who), title:fillIn(w.title || (w.lines[0].say.match(/^.*?[.?!]/) || [w.lines[0].say])[0]), at:w.at, lastDay:w.until != null && w.until <= G.day }; }),
    aim:aimView(aims.find(a => { const x = s.aims[a.id]; return x && x.done == null && x.skipped == null; })) || null,
    done:aims.filter(a => (s.aims[a.id] || {}).done != null && s.aims[a.id].opened != null).map(a => ({ id:a.id, title:fillIn(a.title), day:s.aims[a.id].done })),
    cast:Object.keys(c.cast).map(k => ({ ...speaker(k), here:!!castMember(k) }))
  };
}

/* ---------- answers ---------- */
const STORY_ACTIONS = {
  storySaw: a => { if(G.chapter && ["menu", "team", "pantry", "service", "books", "build"].includes(a.tab)){ G.chapter.saw[a.tab] = G.day; tickAims(); } },
  storyRead: a => { const b = beatNow(); if(!b) return "Nobody is talking."; G.chapter.line = Math.max(0, Math.min(b.lines.length - 1, Math.floor(+a.line) || 0)); },
  storyNext: () => { const b = beatNow(); if(!b) return "Nobody is talking."; if((b.choices || []).length) return "They are waiting for an answer."; endBeat(); },
  storyChoose: a => {
    const b = beatNow(), ch = b && (b.choices || [])[a.index];
    if(!ch) return "That is not one of the answers.";
    const cost = costOf(ch);
    if(G.cash < cost) return `It costs ${formatMoney(cost)} and there is ${formatMoney(G.cash)}.`;
    if(typeof ch.cost === "number" && ch.cost) withSite(0, () => bankIt("events", -cost));
    carryOut(ch.does);
    G.chapter.chose[b.id] = a.index;
    G.chapter.says = ch.then ? { id:b.id, text:fillIn(ch.then) } : null;
    didThat(`${b.title ? fillIn(b.title) + ": " : ""}${fillIn(ch.label)}.`);
    endBeat();
  },
  storyOpen: a => { const s = G.chapter; if(!s || !s.waiting.includes(a.id)) return "They have gone home."; if(s.now) return "Somebody is already talking."; s.waiting = s.waiting.filter(x => x !== a.id); s.now = a.id; s.line = 0; },
  storySkip: () => { const b = beatNow(); if(!b) return "Nobody is talking."; if((b.choices || []).length){ G.chapter.line = b.lines.length - 1; return; } endBeat(); },
  aimSkip: a => { const x = G.chapter && G.chapter.aims[a.id]; if(!x || x.done != null) return "There is nothing to skip."; x.skipped = G.day; tickAims(); },
  storyGuided: a => { if(!G.chapter) return "There is no story in a sandbox game."; G.chapter.guided = !!a.on; if(!a.on) for(const k in G.chapter.aims){ const x = G.chapter.aims[k]; if(x.done == null && x.skipped == null) delete G.chapter.aims[k]; } tickAims(); }
};
