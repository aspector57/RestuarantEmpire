/* THE TUTORIAL MACHINE -- plays the steps in tutorial_steps.js, in a career or a sandbox game, and notices when the
   player has really done what a step asks. It never counts clicks: it looks at the restaurant, so a button can move, and
   doing the thing some other way counts. Nothing is ever locked. The steps and their words are ChatGPT's.

     SIM.tutorial()                        the step to show, or null
     SIM.do("tutorialStart", {from})       from the first step, or the one named
     SIM.do("tutorialNext")  "tutorialBack"
     SIM.do("tutorialLeave") "tutorialResume"
     SIM.do("tutorialNotice", {tab, what}) the screen says what is open and what was looked at; web/room/noticing.js does this

   Kept in G.tour. How to write a step: docs/tutorial-handoff.md. Load after story.js. No page code and no chance. */
"use strict";

const TUTORIAL = [];
const NOTICEABLE = ["guest", "advisor", "arrange", "speed", "skip"];        // things only the screen can know were looked at

const staffCount = () => G.sites.reduce((a, s) => a + s.cooks.length + s.servers.length, 0);
const unitsOf = s => Object.fromEntries(Object.keys(s.stations).map(st => [st, s.stations[st].length]));
function asItIs(){
  return { day:G.day, nights:home().metrics.length, live:!!LIVE, staff:staffCount(), seats:home().seats, units:unitsOf(home()),
    prices:Object.assign({}, home().prices), was:inventoryOf(home()), noticed:[] };
}

/* What a step may ask about: everything a chapter may, except what belongs to a story, and these. "Since" is since the step began. */
const STORY_ONLY = ["after", "told", "notTold", "daysSince", "chose", "aimDone", "lostMoney", "madeMoney"];
const LEARNED = Object.assign({}, FACTS, {
  changed: what => inventoryOf(home())[what] !== G.tour.since.was[what],
  same: what => inventoryOf(home())[what] === G.tour.since.was[what],
  priced: way => Object.keys(home().prices).some(id => { const d = home().prices[id] - G.tour.since.prices[id]; return way === "up" ? d > 0.005 : way === "down" ? d < -0.005 : Math.abs(d) > 0.005; }),
  bought: what => what === "seats" ? home().seats > G.tour.since.seats : ((home().stations[what] || []).length > (G.tour.since.units[what] || 0)),
  hired: yes => (staffCount() > G.tour.since.staff) === yes,
  doorsOpened: yes => (!!LIVE && !G.tour.since.live || G.day > G.tour.since.day) === yes,
  nightOver: yes => (!LIVE && home().metrics.length > G.tour.since.nights) === yes,
  eating: yes => !!LIVE === yes,                                            // the doors are open now
  on: tab => G.tour.tab === tab,                                           // that page of the office is open now
  saw: tab => !!G.tour.saw[tab],                                           // it has been, at some time in the tutorial
  noticed: what => G.tour.since.noticed.includes(what),
  held: what => tonightHeldBy() === what,                                  // what tonight is short of: seats, kitchen or demand
  advised: yes => (counsel().length > 0) === yes,
  career: id => !!G.chapter && (id === true || G.chapter.id === id),
  sandbox: yes => !G.chapter === yes
});
for(const k of STORY_ONLY) delete LEARNED[k];
const tonightHeldBy = () => { const f = withSite(0, () => forecastDay()); return f ? f.constraint : null; };
const namesDish = s => /\{(dish|price|plate|kept)\}/.test([s.title, s.body, s.ask, s.then].join(" "));
const suits = s => learned(s.when) && !(namesDish(s) && !dishOf(tourDish()));
const learned = when => Object.keys(when || {}).every(k => [].concat(PAIRS.has(k) ? [when[k]] : when[k]).every(v => LEARNED[k](v)));

/* Words that are filled in with the numbers on the screen at that moment. */
const LIVE_WORDS = {
  player: () => firstName((G.chapter && G.chapter.player) || chosenName) || "boss",
  restaurant: () => home().name, day: () => G.day, cash: () => formatMoney(G.cash), rent: () => formatMoney(withSite(0, rentNow)),
  seats: () => home().seats, tables: () => tablesFrom(home().seats), servable: () => withSite(0, servableSeats),
  cooks: () => home().cooks.length, servers: () => home().servers.length, dishes: () => home().onMenu.size,
  standing: () => Math.round(home().rep.standing * 100), known: () => Math.round(withSite(0, awareness) * 100) + "%",
  expected: () => guessFor().covers, held: () => guessFor().held,
  dish: () => dishOf(tourDish()).name, price: () => dollars(home().prices[tourDish()]), plate: () => dollars(plateOf(tourDish())), kept: () => dollars(home().prices[tourDish()] - plateOf(tourDish())),      // a step that names a dish is passed over while the menu is empty
  served: () => lastNight() ? lastNight().covers : 0, taken: () => formatMoney(lastNight() ? lastNight().revenue : 0),
  food: () => formatMoney(lastNight() ? lastNight().food : 0), wages: () => formatMoney(lastNight() ? lastNight().labor : 0),
  lost: () => { const m = lastNight(); return m ? m.noTable + m.balkWait + m.balkPrice + m.lostMenu + m.walkouts : 0; },
  advice: () => (counsel()[0] || { head:"nothing needs you right now" }).head
};
/* The estimate the player was shown, kept until the next step that asks for one: after a service a new one would be about tomorrow. */
function guessFor(){
  const t = G.tour, f = withSite(0, () => forecastDay());
  const now = { site:home().id, day:G.day, covers:f ? Math.round(f.covers) : 0, held:!f || f.constraint === "closed" ? "hours" : f.demand - f.covers < f.demand * 0.1 ? "street" : ({ seats:"seats", kitchen:"kitchen" })[f.constraint] || "street" };      // one odd party turned away is not a limit
  if(!t) return now;
  // Kept while nothing has been served; from then on, the last thing it said before the doors opened.
  if(!LIVE && (!t.guess || home().metrics.length === t.guess.nights)) t.guess = Object.assign(now, { nights:home().metrics.length });
  return t.guess || now;
}
const dollars = n => "$" + n.toFixed(2);
const plateOf = id => withSite(0, () => plateCost(dishOf(id)));
const tourDish = () => [...home().onMenu].find(id => dishOf(id) && dishOf(id).cat !== "drink") || [...home().onMenu][0];
const inWords = text => text == null ? null : String(text).replace(/\{(\w+)\}/g, (all, k) => LIVE_WORDS[k] ? LIVE_WORDS[k]() : castMember(k) ? firstName(castMember(k).name) : all);

const stepNow = () => (G && G.tour && G.tour.finished == null && TUTORIAL.find(s => s.id === G.tour.step)) || null;
function stepTo(i, by){
  const t = G.tour;
  t.since = asItIs(); t.did = false;
  for(; i >= 0 && i < TUTORIAL.length; i += by) if(suits(TUTORIAL[i])){ t.step = TUTORIAL[i].id; lookAround(); return true; }
  return false;
}
/* Has it been done? Once it has, it stays done, even if it is undone again. */
function lookAround(){
  const s = stepNow(), t = G && G.tour;
  if(!s || t.left || t.did || !s.done || !learned(s.done)) return;
  t.did = true;
  if(s.go) forward();
}
function forward(){ const was = Object.assign({}, G.tour); if(!stepTo(TUTORIAL.indexOf(stepNow()) + 1, 1)) G.tour = Object.assign(was, { finished:G.day }); }

/* Where to point: a mark on the page as it was written, or a real person, table or machine. */
function pointAt(p){
  if(p === "dish") return `[data-dish="${tourDish()}"]`;                          // the one {dish} is about
  if(!p || typeof p !== "object" || Array.isArray(p)) return p || null;
  if(p.person){ const who = p.person === "cook" ? home().cooks[0] : p.person === "server" ? home().servers[0] : castMember(p.person); return who ? { person:who.id } : null; }
  if(p.station){ const u = (home().stations[p.station] || [])[0]; return u ? { machine:u.uid } : null; }
  return p;
}
function tutorialBook(){
  const s = stepNow(), t = G && G.tour;
  if(!s) return null;
  nameTheMachines();
  const i = TUTORIAL.indexOf(s), mine = TUTORIAL.filter(x => x === s || suits(x) || comesLater(x));      // only the steps this restaurant will see are counted
  return { id:s.id, at:mine.indexOf(s) + 1, of:mine.length, part:s.part || null, title:inWords(s.title), body:inWords(t.did && s.then ? s.then : s.body), ask:t.did ? null : inWords(s.ask), did:t.did, left:!!t.left,
    where:s.where || null, during:inWords(s.during) || null, point:pointAt(s.point), first:!TUTORIAL.slice(0, i).some(suits), last:!TUTORIAL.slice(i + 1).some(suits) };
}
/* Not true yet, and only because too few nights have passed: it will be by the time they get there. */
const comesLater = s => !!(s.when && s.when.nights) && (({ nights, ...rest }) => learned(rest))(s.when) && !(namesDish(s) && !dishOf(tourDish()));
const noTour = "There is no tutorial running.";
const TUTORIAL_ACTIONS = {
  tutorialStart: a => {
    const i = a.from == null ? 0 : TUTORIAL.findIndex(s => s.id === a.from);
    if(i < 0 || !TUTORIAL.length) return "There is no such step.";
    const was = G.tour;
    G.tour = { step:null, since:null, did:false, left:false, tab:null, saw:{}, finished:null };
    if(!stepTo(i, 1)){ G.tour = was; return "Nothing in it suits this restaurant."; }
  },
  tutorialNext: () => { if(!stepNow()) return noTour; forward(); },
  tutorialBack: () => { const s = stepNow(), was = s && Object.assign({}, G.tour); if(!s) return noTour; if(!stepTo(TUTORIAL.indexOf(s) - 1, -1)){ G.tour = was; return "This is the first step."; } },
  tutorialLeave: () => { if(!stepNow()) return noTour; G.tour.left = true; },
  tutorialResume: () => { if(!stepNow()) return noTour; G.tour.left = false; lookAround(); },
  tutorialNotice: a => {
    if(!stepNow()) return noTour;
    if("tab" in a){ G.tour.tab = a.tab || null; if(a.tab) G.tour.saw[a.tab] = true; }
    if(a.what && NOTICEABLE.includes(a.what) && !G.tour.since.noticed.includes(a.what)) G.tour.since.noticed.push(a.what);
    lookAround();
  }
};
