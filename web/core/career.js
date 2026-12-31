/* WHERE A LIFE IN RESTAURANTS CAN GO -- six ambitions, all open at once, none of them a lock on
   anything -- plus failing restaurants you can take over. Load after people.js, before franchise.js.
   No page code. */
"use strict";

/* ---------- what the whole group is worth ---------- */
function groupWorth(){
  let n = G.cash - (G.loan ? G.loan.owed : 0) - taxOwed() - depositsHeld();
  for(let i = 0; i < G.sites.length; i++) n += restaurantValue(i).total;
  return Math.round(n + franchiseWorth());
}
/* The kind of restaurant a card makes, whatever it was opened as. */
function kindOf(site){
  let best = null, score = 0;
  for(const c of CONCEPTS){
    const shared = c.card.filter(id => site.onMenu.has(id)).length;
    const fit = shared / (c.card.length + site.onMenu.size - shared);
    if(fit > score){ score = fit; best = c.id; }
  }
  return score >= 0.4 ? best : null;
}
const goodSites = () => G.sites.filter(s => siteProven(s) && s.rep.standing >= 0.6);

/* ---------- taking over somebody else's place ---------- */
function takeoverParts(site, c){
  const seats = Math.max(TAKEOVER.seats, c.seats);
  const food = c.card.map(dishOf).filter(r => r && r.cat !== "drink"), bar = c.card.some(id => (dishOf(id) || {}).licence);
  const spend = food.reduce((a, r) => a + r.base, 0) / food.length * c.pricePosition * (bar ? 1.5 : 1);
  const kit = c.kit.reduce((a, id) => a + EQUIPMENT.find(e => e.id === id).cost, 0);
  return { key:site.key, trade:Math.round(spend * TAKEOVER.seats * 1.5 * 30 * TAKEOVER.months),
           fitOut:kit + Math.round(FIT_OUT_TABLES * (seats/12) * (0.7 + c.comfort*0.6)) + (bar ? LICENCE_FEE : 0) };
}
/* The pitch, everything in it, and two months of what a place like that takes. */
function takeoverPrice(site, c){ const p = takeoverParts(site, c); return p.key + p.fitOut + p.trade; }
const TAKEOVER = { seats:32, months:2, standing:0.45, morale:0.55, known:0.6, askShare:0.85 };
/* Their room, kit and people, and the name of somewhere that was failing. One price for the lot. */
function takeOver(site, c, price, name, standing){
  const had = G.cash, s = newSite(site, nextSiteId(), name);
  G.sites.push(s);
  withSite(G.sites.length - 1, () => {
    fitOutBranch(c);
    const more = TAKEOVER.seats - c.seats;
    if(more > 0){ G.seats += more; G.fittings.push({ seats:more, comfort:c.comfort, installedOn:G.day }); }
    for(const id of c.kit) if(!STORAGE_STATIONS_JS[EQUIPMENT.find(e => e.id === id).station]) buyEquipSilent(id);
    G.cooks.push(makeStaff("cook", 0.45));
    G.servers.push(makeStaff("server", 0.45));
    G.rep.standing = Math.min(standing, TAKEOVER.standing);
    G.rep.floor = Math.max(G.rep.floor || 0, TAKEOVER.known);
    for(const p of everyone()) p.morale = TAKEOVER.morale;
  });
  s.takenOver = { day:G.day, price };
  bankIt("takeover", (had - price) - G.cash);      // the lot was one price; the fitting out above is part of it
  return s;
}

/* ---------- the six ambitions ---------- */
const trophies = () => Object.keys(G.comps.won || {}).length;
const regularsBest = () => Math.max(...G.sites.map((s, i) => withSite(i, () => G.guests.filter(isRegular).length)));
const kindsEarning = () => new Set(G.sites.map((s, i) => siteProven(s) && kindOf(s)).filter(Boolean)).size;
const locations = () => G.sites.filter((s, i) => siteProven(s)).length + profitableUnits();
const rescued = () => Object.keys(G.career.rescued).length;
/* Coming back for years is the point, not having been counted once. */
const LEGEND = { faithful:25, visits:20, standing:0.9 };
const faithful = () => G.guests.filter(p => isRegular(p) && p.visits >= LEGEND.visits).length;
const beloved = () => Math.max(...G.sites.map((s, i) => withSite(i, () => Math.min(faithful() / LEGEND.faithful, G.rep.standing / LEGEND.standing))));
/* step: how far, against `need`. gives: cash, name (people hear of you), crew (morale), stand (standing). */
const PATHS = [
  { id:"entrepreneur", name:"The Entrepreneur", goal:"Build a $100 million restaurant group.", now:groupWorth, money:true, steps:[
    { need:100000,    title:"Solvent",            gives:{ crew:0.1 } },
    { need:500000,    title:"Worth a phone call", gives:{ name:600 } },
    { need:2500000,   title:"A real company",     gives:{ name:1500, crew:0.15 } },
    { need:15000000,  title:"In the business pages", gives:{ name:3000, stand:0.02 } },
    { need:100000000, title:"The Entrepreneur",   gives:{ name:6000, stand:0.05, crew:0.3 } } ] },
  { id:"chef", name:"The Chef", goal:"Win the World's Table, the highest prize in cooking.", now:trophies, unit:"titles", steps:[
    { need:1, title:"Best on the street",    gives:{ stand:0.01, crew:0.1 } },
    { need:2, title:"Best in the county",    gives:{ stand:0.015, name:500 } },
    { need:3, title:"Best in the state",     gives:{ stand:0.02, name:1000 } },
    { need:4, title:"Best in the country",   gives:{ stand:0.03, name:2000 } },
    { need:5, title:"The Chef",              gives:{ stand:0.05, name:4000, crew:0.3 } } ] },
  { id:"franchise", name:"The Franchise King", goal:"Fifty profitable locations.", now:locations, unit:"locations", steps:[
    { need:2,  title:"Twice is a pattern",    gives:{ crew:0.1 } },
    { need:5,  title:"A small chain",         gives:{ name:500 } },
    { need:15, title:"On the highway signs",  gives:{ name:1500 } },
    { need:30, title:"In every town",         gives:{ name:2500, cash:25000 } },
    { need:50, title:"The Franchise King",    gives:{ name:5000, cash:100000, crew:0.3 } } ] },
  { id:"legend", name:"The Neighborhood Legend", goal:"The most beloved restaurant in the city: 25 regulars who have each come twenty times, and a standing of 90.",
    now:() => Math.round(beloved() * 100), unit:"points", steps:[
    { need:20,  title:"They know your name",     gives:{ crew:0.1 } },
    { need:40,  title:"A second living room",    gives:{ name:400 } },
    { need:60,  title:"Where the street eats",   gives:{ name:800, stand:0.01 } },
    { need:80,  title:"People move here for it", gives:{ name:1500, stand:0.015 } },
    { need:100, title:"The Neighborhood Legend", gives:{ name:3000, stand:0.03, crew:0.3 } } ] },
  { id:"restaurateur", name:"The Restaurateur", goal:"Five different kinds of restaurant, all earning.", now:kindsEarning, unit:"kinds", steps:[
    { need:1, title:"A place of your own",  gives:{ crew:0.05 } },
    { need:2, title:"Two different doors",  gives:{ name:600 } },
    { need:3, title:"A taste for variety",  gives:{ name:1200, crew:0.1 } },
    { need:4, title:"A little of everything", gives:{ name:2000, stand:0.02 } },
    { need:5, title:"The Restaurateur",     gives:{ name:4000, stand:0.04, crew:0.3 } } ] },
  { id:"investor", name:"The Investor", goal:"Take over five failing restaurants and make every one of them good.", now:rescued, unit:"rescued", steps:[
    { need:1, title:"The one everybody gave up on", gives:{ name:600, crew:0.1 } },
    { need:2, title:"Not a fluke",            gives:{ name:1000 } },
    { need:3, title:"Sellers call you first", gives:{ name:1500, cash:10000 } },
    { need:4, title:"A steady hand",          gives:{ name:2500, stand:0.02 } },
    { need:5, title:"The Investor",           gives:{ name:4000, cash:75000, crew:0.3 } } ] }
];
const giftSays = g => [g.cash && formatMoney(g.cash), g.name && "more people hear of you", g.stand && "your standing rises", g.crew && "the crew are proud"].filter(Boolean).join(", ");
/* Close of the day, for the company. What you have reached stays reached. */
function careerDay(){
  for(let i = 0; i < G.sites.length; i++){
    const s = G.sites[i];
    if(s.takenOver && !G.career.rescued[s.id] && s.rep.standing >= 0.6 && siteProven(s)){
      G.career.rescued[s.id] = G.day;
      say("good", `${s.name} was going under when you took it on. It is earning, and people like it.`);
    }
  }
  for(const p of PATHS){
    const got = G.career.done[p.id] || 0, step = p.steps[got];
    if(!step || p.now() < step.need) continue;
    G.career.done[p.id] = got + 1;
    const g = step.gives, best = G.sites.reduce((b, s, i) => s.rep.standing > G.sites[b].rep.standing ? i : b, 0);
    if(g.cash) bankIt("milestone", g.cash);
    withSite(best, () => { if(g.name) talk(g.name); if(g.stand) nudge(g.stand); });
    if(g.crew) for(let i = 0; i < G.sites.length; i++) withSite(i, () => cheer(hired(), g.crew));
    const line = `${p.name}: "${step.title}".`;
    G.career.news = { day:G.day, lines:(G.career.news && G.career.news.day === G.day ? G.career.news.lines : []).concat(line) };
    say("good", `${line} ${giftSays(g)}.`);
  }
}
function careerBook(){
  return PATHS.map(p => {
    const got = G.career.done[p.id] || 0, next = p.steps[got] || null, now = p.now();
    return { id:p.id, name:p.name, goal:p.goal, now, money:!!p.money, unit:p.unit || "", reached:p.steps.slice(0, got).map(s => s.title),
             next:next && { title:next.title, need:next.need, gives:giftSays(next.gives) }, share:next ? clamp01(now / next.need) : 1, finished:!next };
  });
}

/* ---------- a failing place comes up for sale ---------- */
HOUSE_EVENTS.push({
  id:"for-sale", minDay:75, cooldown:120, rare:120, safe:1, waits:true, stops:true, area:"group", priority:3, place:"phone", cue:"phone_rings",
  when(S, d){
    if(d && d.price) return SITES.some(x => x.id === d.site && siteUnlocked(x)) ? d : { over:"The restaurant that was for sale has gone to somebody else." };
    const site = pickFrom(S, SITES.filter(siteUnlocked)), c = pickFrom(S, CONCEPTS);
    if(!site) return null;
    const price = Math.round(takeoverPrice(site, c) * TAKEOVER.askShare / 500) * 500;
    return G.cash >= price * 1.1 ? { site:site.id, where:site.name, concept:c.id, kind:c.name.toLowerCase(), price } : null;
  },
  tell: f => ({ title:`A restaurant on ${f.where} is going under.`,
    body:`${/^[aeiou]/.test(f.kind) ? "An" : "A"} ${f.kind} place, still trading, badly run and poorly thought of. ${formatMoney(f.price)} for all of it, staff included.`,
    why:"You would be buying a trading room cheaply, along with whatever is wrong with it." }),
  lapse: f => `Somebody else bought the place on ${f.where}.`,
  choices: (S, f) => [
    { label:`Buy it for ${formatMoney(f.price)}`, hint:leavesYou(f.price),
      run(){ if(G.cash < f.price) return "The money is not there.";
             takeOver(SITES.find(x => x.id === f.site), CONCEPTS.find(c => c.id === f.concept), f.price, `The old place on ${f.where}`, 0.35);
             return `You own a failing restaurant on ${f.where}.`; } },
    { label:"Leave it alone", hint:"Somebody else's problem.", run(){ return `Passed on the place on ${f.where}.`; } }
  ]
});
