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
  match: 0.90, matchRegard: -5, coverDays: 14,
  // Money, 0 to 1. Below `trouble` they ask for help; at nothing they close.
  health: 0.6, trouble: 0.25, matchHurts: 0.08, outshone: 0.15,
  loan: 8000, loanRepay: 1.1, loanDays: 180, loanRegard: 20, loanLift: 0.35,
  order: 0.15, orderRegard: 25, orderDays: 90, orderDiscount: 0.94,
  bid: 0.15, bidRich: 0.6, bidSign: 1.10, bidPremium: 1.25, bidDays: 360,
  poachWage: 1.15, poachEvery: 90, poachRegard: -25, poachStanding: 0.06, poachHealth: 0.08,
  lentStanding: 0.03
};

function regardWord(v){
  return v <= -40 ? "hostile" : v < -10 ? "wary" : v <= 10 ? "neutral" : v < 40 ? "friendly" : "close";
}
function rivalFirst(){ return G.rival.name.split(" ")[0]; }
function rivalOpen(){ return !!(G.rival && G.rival.closed == null); }
function rivalConcept(){ return CONCEPTS.find(c => c.id === G.rival.concept); }
function rivalSite(){ return SITES.find(s => s.id === G.rival.site); }
/* Key money for a pitch today: dearer for a year if they outbid you for it. */
function siteKey(site){
  const b = G.rival && G.rival.bid;
  return b && b.lost && b.site === site.id && G.day < b.until ? Math.round(site.key * RIVAL.bidPremium) : site.key;
}
function orderingTogether(){ return !!(rivalOpen() && G.rival.together && G.day < G.rival.together.until); }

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
              standing: 0.45 + G.randRival() * 0.2, health: RIVAL.health, regard: 0, since: G.day,
              hello: G.day + RIVAL.answer, told: null,
              ask: null, askBy: 0, cut: null, lent: null, cover: null, owes: false };
  say("warn", `${G.rival.name} has opened a ${concept.name.toLowerCase()} place on ${G.site.name}. ` +
      (why === "street" ? "They came because you have been turning people away."
       : why === "competition" ? "They are on the same competition circuit as you."
       : "The street has been noticed."));
}

/* Their share of the footfall on their street. Your standing defends it; a shared card costs more. */
function namedRivalShare(){
  if(!rivalOpen() || G.site.id !== G.rival.site) return 1;
  const theirs = rivalConcept().card;
  // Ordering together, the two cards drift alike whatever is printed on them.
  const shared = orderingTogether() ? 1 : theirs.filter(id => G.onMenu.has(id)).length / theirs.length;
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

function siteById(id){ return G.sites.find(s => s.id === id); }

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
    r.lent = { person, site: G.sites[i].id, back: G.day + RIVAL.favorDays };
  });
  r.standing = Math.min(1, r.standing + RIVAL.lentStanding);      // a friend you help does better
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
      r.cut.prices.push({ site: s.id, id, was, now });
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

/* Ordering together: cheaper ingredients on their street, and you split more guests. */
function joinOrder(){
  const r = G.rival;
  if(!rivalOpen() || r.ask !== "order") return false;
  r.ask = null; r.together = { until: G.day + RIVAL.orderDays };
  didThat(`Started ordering with ${rivalFirst()} until day ${r.together.until}.`);
  moveRegard(5);
  return true;
}
function declineOrder(){
  if(!G.rival || G.rival.ask !== "order") return false;
  G.rival.ask = null;
  didThat(`Kept your ordering to yourself.`);
  return true;
}

/* They go after a pitch you could nearly afford. */
function signPrice(){ return Math.round(SITES.find(s => s.id === G.rival.bid.site).key * RIVAL.bidSign); }
function signNow(){
  const r = G.rival;
  if(!rivalOpen() || r.ask !== "bid") return false;
  const site = SITES.find(s => s.id === r.bid.site), extra = signPrice() - site.key;
  if(G.cash < signPrice() + fitOutCost() || !siteUnlocked(site)) return false;
  r.ask = null; r.bid = null;
  G.cash -= extra; G.ledger.capex += extra;
  openSite(site);
  moveRegard(-10);
  return true;
}
function letBidGo(){
  const r = G.rival;
  if(!r || r.ask !== "bid") return false;
  r.ask = null; r.bid.lost = true; r.bid.until = G.day + RIVAL.bidDays;
  say("warn", `${r.name} got in first: ${SITES.find(s => s.id === r.bid.site).name} costs ` +
      `$${siteKey(SITES.find(s => s.id === r.bid.site)).toLocaleString()} in key money until day ${r.bid.until}.`);
  return true;
}

/* In trouble: lend, buy them out, or let it happen. */
function lendMoney(){
  const r = G.rival;
  if(!rivalOpen() || r.ask !== "trouble" || G.cash < RIVAL.loan) return false;
  r.ask = null; r.loan = { amount: RIVAL.loan, due: G.day + RIVAL.loanDays };
  G.cash -= RIVAL.loan;
  r.health = Math.min(1, r.health + RIVAL.loanLift); r.owes = true;
  didThat(`Lent ${rivalFirst()} $${RIVAL.loan.toLocaleString()}, due back on day ${r.loan.due}.`);
  moveRegard(RIVAL.loanRegard);
  return true;
}
/* Half the key money, and their fit-out at what it cost. */
function buyoutPrice(){
  const c = rivalConcept();
  const kit = c.kit.reduce((a, id) => a + EQUIPMENT.find(e => e.id === id).cost, 0);
  const tables = Math.round(FIT_OUT_TABLES * (c.seats/12) * (0.7 + c.comfort*0.6));
  const licence = c.card.some(id => (RECIPES.find(x => x.id === id) || {}).licence) ? LICENCE_FEE : 0;
  return Math.round(rivalSite().key * 0.5) + kit + tables + licence;
}
function buyOutRival(){
  const r = G.rival;
  if(!rivalOpen() || r.ask !== "trouble" || G.cash < buyoutPrice()) return false;
  const site = rivalSite(), c = rivalConcept(), key = Math.round(site.key * 0.5);
  const s = newSite(site, nextSiteId(), `${rivalFirst()}'s old place`);
  G.cash -= key; s.ledger.capex += key;
  G.sites.push(s);
  r.closed = G.day; r.ask = null; r.bought = true;
  withSite(G.sites.length - 1, () => {
    fitOutBranch(c);
    G.cooks.push(makeStaff("cook", 0.45));          // their brigade stays
    G.rep.standing = r.standing;                    // and so does the name they had
    G.rep.floor = Math.max(G.rep.floor || 0, 0.6);
  });
  didThat(`Bought out ${r.name}. Their place on ${site.name} is yours.`);
  return true;
}
function leaveThemToIt(){
  if(!G.rival || G.rival.ask !== "trouble") return false;
  G.rival.ask = null;
  didThat(`Left ${rivalFirst()} to sort it out alone.`);
  return true;
}

function rivalCloses(){
  const r = G.rival;
  r.closed = G.day; r.ask = null; r.hello = null; r.together = null; r.cut && (r.cut.until = G.day);
  say("note", `${r.name} has closed. Their guests are looking for somewhere to go.`);
  if(r.loan){ say("warn", `The $${r.loan.amount.toLocaleString()} you lent them is gone.`); r.loan = null; }
}

/* Your move, any time: offer their best cook a job. A friend will not forgive it quickly. */
function canHireFromRival(){
  return rivalOpen() && G.site.id === G.rival.site &&
         (G.rival.poached == null || G.day - G.rival.poached >= RIVAL.poachEvery);
}
function theirCookWage(){
  const skill = Math.min(0.9, 0.45 + G.rival.standing * 0.35);
  return +(marketWage({ role:"cook", skill }) * RIVAL.poachWage).toFixed(2);
}
function hireFromRival(){
  if(!canHireFromRival()) return false;
  const r = G.rival, wage = theirCookWage();
  const person = makeStaff("cook", Math.min(0.9, 0.45 + r.standing * 0.35));
  person.wage = wage;
  G.cooks.push(person);
  r.poached = G.day;
  r.standing = Math.max(0.2, r.standing - RIVAL.poachStanding);
  r.health = Math.max(0, r.health - RIVAL.poachHealth);
  didThat(`Hired ${person.name} from ${rivalFirst()}'s kitchen at $${wage.toFixed(2)}/hr.`);
  moveRegard(RIVAL.poachRegard);
  return true;
}

/* What is waiting for an answer, told once for both the pop-up and the Advisor. */
function rivalMove(){
  const r = G.rival;
  if(!rivalOpen()) return null;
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
      body: `${who.name} would work there for ${RIVAL.favorDays} days. You keep paying them and ` +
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
  if(r.ask === "order")
    return { kind: "order", title: `${r.name} suggests ordering together.`,
      body: `Ingredients ${Math.round((1 - RIVAL.orderDiscount) * 100)}% cheaper on ${rivalSite().name} for ` +
            `${RIVAL.orderDays} days. Your cards will drift alike, so you split more guests.`,
      why: `It pays when your kitchen is full anyway, and costs when you are short of guests.`,
      acts: [{ label: `Order together`, fn: () => joinOrder() },
             { label: `Order alone`, fn: () => declineOrder() }] };
  if(r.ask === "bid" && r.bid){
    const site = SITES.find(s => s.id === r.bid.site);
    const acts = [{ label: `Let them have it`, fn: () => letBidGo() }];
    if(siteUnlocked(site) && G.cash >= signPrice() + fitOutCost())
      acts.unshift({ label: `Sign now — $${signPrice().toLocaleString()}`, fn: () => signNow() });
    return { kind: "bid", title: `${r.name} is bidding for the pitch on ${site.name}.`,
      body: `Sign now for ${Math.round((RIVAL.bidSign - 1) * 100)}% over the key money and open there, or ` +
            `let it go and pay ${Math.round((RIVAL.bidPremium - 1) * 100)}% more for a year.`,
      why: `They are bidding because they think you want it.`, acts };
  }
  if(r.ask === "trouble"){
    const acts = [{ label: `Leave them to it`, fn: () => leaveThemToIt() }];
    if(G.cash >= buyoutPrice())
      acts.unshift({ label: `Buy them out — $${buyoutPrice().toLocaleString()}`, fn: () => buyOutRival() });
    if(G.cash >= RIVAL.loan)
      acts.unshift({ label: `Lend $${RIVAL.loan.toLocaleString()}`, fn: () => lendMoney() });
    return { kind: "trouble", title: `${r.name} is running out of money.`,
      body: `Lend, and they pay back ${Math.round((RIVAL.loanRepay - 1) * 100)}% more in ${RIVAL.loanDays} days ` +
            `if they are still open. Buy them out, and their place and staff are yours.`,
      why: `Left alone they may close, and the guests they take come back to the street.`, acts };
  }
  return null;
}

/* Every day, for the company: deadlines, the end of a cut, a lent cook coming home, favors returned. */
function rivalDay(){
  const r = G.rival;
  if(!r) return;
  if(r.hello != null && G.day > r.hello) r.hello = null;
  if(r.ask && G.day > r.askBy){ if(r.ask === "bid") letBidGo(); r.ask = null; }
  if(r.cut && G.day >= r.cut.until){
    for(const p of r.cut.prices || []){
      const s = siteById(p.site);
      if(s && s.prices[p.id] === p.now) s.prices[p.id] = p.was;
    }
    r.cut = null;
    if(r.ask === "cut") r.ask = null;
  }
  if(r.lent && G.day >= r.lent.back){
    const home = siteById(r.lent.site) || G.sites[0];     // sold meanwhile: they come to you
    home.cooks.push(r.lent.person);
    say("good", `${r.lent.person.name} is back from ${rivalFirst()}'s.`);
    r.lent = null;
  }
  if(r.cover && G.day >= r.cover.until){
    const s = siteById(r.cover.site);
    if(s) s.cooks = s.cooks.filter(p => p.id !== r.cover.id);
    say("note", `The cook ${rivalFirst()} lent you has gone back.`);
    r.cover = null;
  }
  if(r.loan && r.closed == null && G.day >= r.loan.due){
    const back = Math.round(r.loan.amount * RIVAL.loanRepay);
    G.cash += back; r.loan = null;
    say("good", `${r.name} has paid you back $${back.toLocaleString()}.`);
  }
  // A favor owed is paid once, the first time you are in trouble and still on good terms.
  if(r.closed != null || !r.owes || r.regard <= 10) return;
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
        r.cover = { site: s.id, id: person.id, until: G.day + RIVAL.coverDays };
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
  if(r.closed != null) return;
  r.standing = Math.max(0.2, Math.min(1, r.standing + (G.randRival() - 0.47) * 0.04));
  if(r.health == null) r.health = RIVAL.health;                   // saves from before they had money
  // A better restaurant of yours on their street takes their trade, and it shows in their money.
  const yours = Math.max(0, ...G.sites.filter(s => s.site.id === r.site).map(s => s.rep.standing));
  r.health = Math.max(0, Math.min(1, r.health + (r.standing - 0.55) * 0.12 - Math.max(0, yours - r.standing) * RIVAL.outshone + (G.randRival() - 0.5) * 0.10 -
             (r.cut ? (r.cut.matched ? RIVAL.matchHurts : 0.02) : 0)));
  if(r.health <= 0){ rivalCloses(); return; }
  if(r.regard) moveRegard(r.regard > 0 ? -Math.min(RIVAL.drift, r.regard) : Math.min(RIVAL.drift, -r.regard));

  if(r.hello != null || r.ask) return;
  if(r.health < RIVAL.trouble && !r.loan && (r.askedForHelp == null || G.day - r.askedForHelp >= 180)){
    r.ask = "trouble"; r.askBy = G.day + 20; r.askedForHelp = G.day;
    say("warn", `${r.name} is running out of money.`);
    return;
  }
  const want = SITES.filter(s => s.id !== r.site && !G.sites.some(x => x.site.id === s.id) && siteUnlocked(s))
                    .sort((a, b) => a.key - b.key)[0];
  if(want && r.regard < -10 && !r.bid && G.cash >= want.key * RIVAL.bidRich && G.randRival() < RIVAL.bid){
    r.bid = { site: want.id, until: G.day + 10, lost: false };
    r.ask = "bid"; r.askBy = G.day + 10;
    say("warn", `${r.name} is bidding for the pitch on ${want.name}.`);
    return;
  }
  if(r.bid && r.bid.lost && G.day >= r.bid.until) r.bid = null;
  if(r.regard >= RIVAL.orderRegard && !orderingTogether() && G.randRival() < RIVAL.order){
    r.ask = "order"; r.askBy = G.day + 10;
    say("note", `${r.name} suggests ordering together.`);
    return;
  }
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
  if(rivalOpen() && person.offer && person.offer.from === G.rival.name)
    G.rival.standing = Math.min(1, G.rival.standing + 0.05 * person.skill);
}

/* Their plate at a competition, or null when the tier is far above or below them. */
function rivalPlate(c){
  if(!rivalOpen()) return null;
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
