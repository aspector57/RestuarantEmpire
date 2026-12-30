/* THE RIVAL -- one person who stays for the whole game (docs/rival.md). Who they are, how they arrive,
   what they think of you, competitions, staff offers, favors and price cuts. No page code.
   Company-level (G.rival), drawn from its own stream (G.randRival) so nothing else reshuffles. */
"use strict";

const RIVAL = {
  latest: 180,            // they turn up by this day whatever happens
  answer: 10,             // days to answer the arrival
  hello: 150, helloRegard: 15,
  openBesideThem: -25,
  drift: 2,               // regard moves back toward neutral by this much a month
  court: { hostile: 0.25, wary: 0.12 },     // monthly chance they come for your best cook
  bite: 0.10, biteShared: 0.12,             // footfall they take, more when your cards overlap
  favor: 0.25, favorDays: 14, lentRegard: 15, refusedRegard: -8,
  cut: { hostile: 0.20, wary: 0.15, neutral: 0.08 }, cutDays: 14,
  cutBite: 0.10,          // extra footfall they take while you hold your prices
  match: 0.90, matchRegard: -5, coverDays: 14
};

function regardWord(v){
  return v <= -40 ? "hostile" : v < -10 ? "wary" : v <= 10 ? "neutral" : v < 40 ? "friendly" : "close";
}
function rivalFirst(){ return G.rival.name.split(" ")[0]; }

function moveRegard(by){
  const was = regardWord(G.rival.regard);
  G.rival.regard = Math.max(-100, Math.min(100, G.rival.regard + by));
  const now = regardWord(G.rival.regard);
  if(now !== was) say(by > 0 ? "good" : "warn", `${G.rival.name} is now ${now} towards you.`);
}

function rivalArrives(why){
  if(G.rival) return;
  const pick = list => list[Math.floor(G.randRival() * list.length)];
  const concept = pick(CONCEPTS);
  G.rival = { name: pick(COMP_RIVAL_NAMES), site: G.site.id, concept: concept.id,
              standing: 0.45 + G.randRival() * 0.2, regard: 0, since: G.day,
              hello: G.day + RIVAL.answer, told: null,
              ask: null, askBy: 0, cut: null, lent: null, cover: null, owes: false };
  say("warn", `${G.rival.name} has opened a ${concept.name.toLowerCase()} place on ${G.site.name}. ` +
      (why === "street" ? "They came because you have been turning people away."
       : why === "competition" ? "They are on the same competition circuit as you."
       : "The street has been noticed."));
}

/* Their share of the footfall on their street. Your standing defends it; a shared card costs more. */
function namedRivalShare(){
  if(!G.rival || G.site.id !== G.rival.site) return 1;
  const theirs = CONCEPTS.find(c => c.id === G.rival.concept).card;
  const shared = theirs.filter(id => G.onMenu.has(id)).length / theirs.length;
  const defence = 0.55 + G.rep.standing * 0.45;
  const share = 1 - (RIVAL.bite + RIVAL.biteShared * shared) * (1 - defence * 0.75) * (0.6 + G.rival.standing * 0.8);
  const cut = G.rival.cut;
  return cut && !cut.matched && G.day < cut.until ? share * (1 - RIVAL.cutBite) : share;
}

/* ---------- their moves: one open at a time, each with time to answer, silence always allowed ------ */

function visitRival(){
  if(!G.rival || G.rival.hello == null || G.cash < RIVAL.hello) return false;
  G.cash -= RIVAL.hello;
  G.ledger.running = (G.ledger.running || 0) + RIVAL.hello;
  G.rival.hello = null;
  didThat(`Ate at ${rivalFirst()}'s place and said hello — $${RIVAL.hello}.`);
  moveRegard(RIVAL.helloRegard);
  return true;
}
function ignoreRival(){
  if(!G.rival) return false;
  G.rival.hello = null;
  return true;
}

/* The restaurant on their street with a cook to spare. */
function lendingSite(){
  return G.sites.findIndex(s => s.site.id === G.rival.site && s.cooks.length >= 2);
}
function lendCook(){
  const r = G.rival, i = r && r.ask === "favor" ? lendingSite() : -1;
  if(i < 0) return false;
  withSite(i, () => {
    const k = G.cooks.length - 1;                 // the last one hired, never you
    const person = G.cooks.splice(k, 1)[0];
    person.offer = null;
    r.lent = { person, site: i, back: G.day + RIVAL.favorDays };
  });
  r.ask = null; r.owes = true;
  didThat(`Lent ${r.lent.person.name} to ${rivalFirst()} until day ${r.lent.back}.`);
  moveRegard(RIVAL.lentRegard);
  return true;
}
function refuseFavor(){
  if(!G.rival || G.rival.ask !== "favor") return false;
  G.rival.ask = null;
  didThat(`Told ${rivalFirst()} you cannot spare anyone.`);
  moveRegard(RIVAL.refusedRegard);
  return true;
}

/* Cut your own prices for as long as theirs last. Put back afterwards, unless you repriced since. */
function matchCut(){
  const r = G.rival;
  if(!r || !r.cut || r.cut.matched || G.day >= r.cut.until) return false;
  r.cut.matched = true; r.ask = null;
  r.cut.prices = [];
  G.sites.forEach((s, i) => {
    if(s.site.id !== r.site) return;
    for(const id in s.prices){
      const was = s.prices[id], now = +(was * RIVAL.match).toFixed(2);
      s.prices[id] = now;
      r.cut.prices.push({ site: i, id, was, now });
    }
  });
  G.suggest = null;
  didThat(`Cut your prices ${Math.round((1 - RIVAL.match) * 100)}% to match ${rivalFirst()}, until day ${r.cut.until}.`);
  moveRegard(RIVAL.matchRegard);
  return true;
}
function holdPrices(){
  if(!G.rival || G.rival.ask !== "cut") return false;
  G.rival.ask = null;
  didThat(`Held your prices while ${rivalFirst()} cuts theirs.`);
  return true;
}

/* What is waiting for an answer, told once for both the pop-up and the Advisor. */
function rivalMove(){
  const r = G.rival;
  if(!r) return null;
  if(r.hello != null){
    const theirs = CONCEPTS.find(x => x.id === r.concept).name.toLowerCase();
    return { kind: "hello", title: `${r.name} has opened down the road.`,
      body: `A ${theirs} place. They will take some of the guests who would have come to you, more ` +
            `where your cards overlap, and you will meet them at competitions.`,
      why: `Going to say hello costs $${RIVAL.hello}. People who know you are slower to poach your staff.`,
      acts: [{ label: `Drop in — $${RIVAL.hello}`, fn: () => visitRival() },
             { label: `Leave them to it`, fn: () => ignoreRival() }] };
  }
  if(r.ask === "favor" && lendingSite() >= 0){
    const who = G.sites[lendingSite()].cooks.slice(-1)[0];
    return { kind: "favor", title: `${r.name} is short a cook and asks to borrow one.`,
      body: `${who.name} would work there for ${RIVAL.favorDays} days. You pay nothing for them and ` +
            `your kitchen runs without them. ${rivalFirst()} would owe you one.`,
      why: `Refusing is fine, but they will remember it.`,
      acts: [{ label: `Lend ${who.name}`, fn: () => lendCook() },
             { label: `Not this time`, fn: () => refuseFavor() }] };
  }
  if(r.ask === "cut" && r.cut && G.day < r.cut.until)
    return { kind: "cut", title: `${r.name} is cutting prices until day ${r.cut.until}.`,
      body: `Hold yours and some guests go to them. Match, and every plate earns less.`,
      why: `If you are turning people away, losing a few to them costs little.`,
      acts: [{ label: `Match — ${Math.round((1 - RIVAL.match) * 100)}% off`, fn: () => matchCut() },
             { label: `Hold your prices`, fn: () => holdPrices() }] };
  return null;
}

/* Every day, for the company: deadlines, the end of a cut, a lent cook coming home, favors returned. */
function rivalDay(){
  const r = G.rival;
  if(!r) return;
  if(r.hello != null && G.day > r.hello) r.hello = null;
  if(r.ask && G.day > r.askBy) r.ask = null;
  if(r.cut && G.day >= r.cut.until){
    for(const p of r.cut.prices || [])
      if(G.sites[p.site] && G.sites[p.site].prices[p.id] === p.now) G.sites[p.site].prices[p.id] = p.was;
    r.cut = null;
    if(r.ask === "cut") r.ask = null;
  }
  if(r.lent && G.day >= r.lent.back){
    const home = G.sites[r.lent.site] || G.sites[0];
    home.cooks.push(r.lent.person);
    say("good", `${r.lent.person.name} is back from ${rivalFirst()}'s.`);
    r.lent = null;
  }
  if(r.cover && G.day >= r.cover.until){
    const s = G.sites[r.cover.site];
    if(s) s.cooks = s.cooks.filter(p => p.id !== r.cover.id);
    say("note", `The cook ${rivalFirst()} lent you has gone back.`);
    r.cover = null;
  }
  // A favor owed is paid once, the first time you are in trouble and still on good terms.
  if(!r.owes || r.regard <= 10) return;
  G.sites.forEach((s, i) => {
    if(!r.owes || s.site.id !== r.site) return;
    if(s.supplierOut > 0){
      s.supplierOut = 0; r.owes = false;
      say("good", `${r.name} is sharing a delivery with you until your supplier is back.`);
    } else if(!s.cooks.length){
      withSite(i, () => {
        const person = makeStaff("cook", 0.5);
        person.name = `${rivalFirst()}'s cook`;
        G.cooks.push(person);
        r.cover = { site: i, id: person.id, until: G.day + RIVAL.coverDays };
      });
      r.owes = false;
      say("good", `${r.name} has lent you a cook for ${RIVAL.coverDays} days.`);
    }
  });
}

/* Once a month, for the company. */
function rivalMonth(){
  if(!G.rival){
    if(G.day >= RIVAL.latest) rivalArrives("time");
    return;
  }
  const r = G.rival;
  r.standing = Math.max(0.2, Math.min(1, r.standing + (G.randRival() - 0.47) * 0.04));
  if(r.regard) moveRegard(r.regard > 0 ? -Math.min(RIVAL.drift, r.regard) : Math.min(RIVAL.drift, -r.regard));

  if(r.hello != null || r.ask) return;
  const mood = regardWord(r.regard), roll = G.randRival();
  const cutOdds = RIVAL.cut[mood] || 0;
  if(!r.cut && roll < cutOdds){
    r.cut = { until: G.day + RIVAL.cutDays, matched: false };
    r.ask = "cut"; r.askBy = G.day + 7;
    say("warn", `${r.name} is cutting prices until day ${r.cut.until}.`);
    return;
  }
  if(!r.lent && r.regard >= -10 && roll >= 1 - RIVAL.favor && lendingSite() >= 0){
    r.ask = "favor"; r.askBy = G.day + 10;
    say("note", `${r.name} asks to borrow a cook.`);
    return;
  }
  const court = RIVAL.court[mood];
  if(!court || G.randRival() >= court) return;
  G.sites.forEach((s, i) => {
    if(s.site.id !== r.site) return;
    withSite(i, () => {
      if(staffWithOffers().length) return;
      const best = G.cooks.filter((p, k) => !(G.chefIsYou && k === 0))
                          .sort((a, b) => b.skill - a.skill)[0];
      if(best) makeOffer(best, marketWage(best), best.morale == null ? moraleTarget(best) : best.morale,
                         r.name, G.randRival());
    });
  });
}

/* Somebody you employ went elsewhere after an offer. If it was to them, they are stronger for it. */
function lostToRival(person){
  if(G.rival && person.offer && person.offer.from === G.rival.name)
    G.rival.standing = Math.min(1, G.rival.standing + 0.05 * person.skill);
}

/* Their plate at a competition, or null when the tier is far above or below them. */
function rivalPlate(c){
  if(!G.rival) return null;
  const q = 0.30 + G.rival.standing * 0.60;
  return q >= c.field[0] - 0.06 && q <= c.field[1] + 0.10 ? q : null;
}

function judgedAgainstRival(yours, theirs){
  const r = G.rival;
  if(yours > theirs){
    moveRegard(yours - theirs < 0.04 ? -10 : -5);
    r.standing = Math.max(0.2, r.standing - 0.02);
    say("good", `You finished above ${r.name}.`);
  } else {
    moveRegard(3);
    r.standing = Math.min(1, r.standing + 0.03);
    say("warn", `${r.name} finished above you.`);
  }
}
