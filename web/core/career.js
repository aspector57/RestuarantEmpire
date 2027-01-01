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
const trophies = () => Object.keys(G.comps.won || {}).length + (G.comps.defended || 0);
const regularsBest = () => Math.max(...G.sites.map((s, i) => withSite(i, () => G.guests.filter(wonRegular).length)));
const kindsEarning = () => new Set(G.sites.map((s, i) => siteProven(s) && kindOf(s)).filter(Boolean)).size;
const locations = () => G.sites.filter((s, i) => siteProven(s)).length + profitableUnits();
const rescued = () => Object.keys(G.career.rescued).length;
/* Coming back for years is the point, not having been counted once. */
const LEGEND = { faithful:25, visits:30, standing:0.75 };
const faithful = () => G.guests.filter(p => wonRegular(p) && visitsHere(p) >= LEGEND.visits).length;
const beloved = () => Math.max(...G.sites.map((s, i) => withSite(i, () => Math.min(faithful() / LEGEND.faithful, G.rep.standing / LEGEND.standing))));
/* What a calling is worth once people take you for one: third step reached, kept for good. Read by the rules. */
const PERKS = {
  entrepreneur:"The bank takes your calls: loans cost you half as much.",
  chef:"Good cooks write to you first: every cook who applies is a cut above.",
  franchise:"Better people apply for your franchise.",
  legend:"The street forgives you: a bad night does half the harm to your name.",
  restaurateur:"People come to see what you have opened: a new restaurant starts half known already.",
  investor:"Sellers call you first, and ask for less."
};
const perk = id => ((G.career && G.career.done[id]) || 0) >= 3;
/* The step you are on. Past the last there is always one more, for whoever wants to go on. */
function careerStep(p, got){
  if(got < p.steps.length) return p.steps[got];
  if(!p.more) return null;
  const n = got - p.steps.length + 1, need = p.steps[p.steps.length - 1].need + p.more.by * n;
  return p.more.top && need > p.more.top() ? null : { need, title:p.more.title(n), gives:{ name:1500, crew:0.15 }, after:true };
}
/* step: how far, against `need`. gives: cash, name (people hear of you), crew (morale), stand (standing). */
const PATHS = [
  { id:"entrepreneur", name:"The Entrepreneur", goal:"Build a $100 million restaurant group.", more:{ by:100000000, title:n => `${n + 1} hundred million` }, now:groupWorth, money:true, steps:[
    { need:100000,    title:"Solvent",            gives:{ crew:0.1 } },
    { need:500000,    title:"Worth a phone call", gives:{ name:600 } },
    { need:2500000,   title:"A real company",     gives:{ name:1500, crew:0.15 } },
    { need:15000000,  title:"In the business pages", gives:{ name:3000, stand:0.02 } },
    { need:100000000, title:"The Entrepreneur",   gives:{ name:6000, stand:0.05, crew:0.3 } } ] },
  { id:"chef", name:"The Chef", goal:"Win the World's Table, the highest prize in cooking.", more:{ by:1, title:n => n === 1 ? "Held on to it" : `Held on to it ${n} times` }, now:trophies, unit:"titles", steps:[
    { need:1, title:"Best on the street",    gives:{ stand:0.01, crew:0.1 } },
    { need:2, title:"Best in the county",    gives:{ stand:0.015, name:500 } },
    { need:3, title:"Best in the state",     gives:{ stand:0.02, name:1000 } },
    { need:4, title:"Best in the country",   gives:{ stand:0.03, name:2000 } },
    { need:5, title:"The Chef",              gives:{ stand:0.05, name:4000, crew:0.3 } } ] },
  { id:"franchise", name:"The Franchise King", goal:"Fifty profitable locations.", more:{ by:25, title:n => `${50 + 25 * n} doors` }, now:locations, unit:"locations", steps:[
    { need:2,  title:"Twice is a pattern",    gives:{ crew:0.1 } },
    { need:5,  title:"A small chain",         gives:{ name:500 } },
    { need:15, title:"On the highway signs",  gives:{ name:1500 } },
    { need:30, title:"In every town",         gives:{ name:2500, cash:25000 } },
    { need:50, title:"The Franchise King",    gives:{ name:5000, cash:100000, crew:0.3 } } ] },
  { id:"legend", name:"The Neighborhood Legend", goal:"The most beloved restaurant in the city: 25 regulars who have each come thirty times, and a standing of 75.", more:null,
    now:() => Math.round(beloved() * 100), unit:"points", steps:[
    { need:20,  title:"They know your name",     gives:{ crew:0.1 } },
    { need:40,  title:"A second living room",    gives:{ name:400 } },
    { need:60,  title:"Where the street eats",   gives:{ name:800, stand:0.01 } },
    { need:80,  title:"People move here for it", gives:{ name:1500, stand:0.015 } },
    { need:100, title:"The Neighborhood Legend", gives:{ name:3000, stand:0.03, crew:0.3 } } ] },
  { id:"restaurateur", name:"The Restaurateur", goal:"Five different kinds of restaurant, all earning.", more:{ by:1, top:() => CONCEPTS.length, title:n => `${5 + n} kinds` }, now:kindsEarning, unit:"kinds", steps:[
    { need:1, title:"A place of your own",  gives:{ crew:0.05 } },
    { need:2, title:"Two different doors",  gives:{ name:600 } },
    { need:3, title:"A taste for variety",  gives:{ name:1200, crew:0.1 } },
    { need:4, title:"A little of everything", gives:{ name:2000, stand:0.02 } },
    { need:5, title:"The Restaurateur",     gives:{ name:4000, stand:0.04, crew:0.3 } } ] },
  { id:"investor", name:"The Investor", goal:"Take over five failing restaurants and make every one of them good.", more:{ by:2, title:n => `${5 + 2 * n} places saved` }, now:rescued, unit:"rescued", steps:[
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
    const got = G.career.done[p.id] || 0, step = careerStep(p, got);
    if(!step || p.now() < step.need) continue;
    G.career.done[p.id] = got + 1;
    const g = step.gives, best = G.sites.reduce((b, s, i) => s.rep.standing > G.sites[b].rep.standing ? i : b, 0);
    if(g.cash) bankIt("milestone", g.cash);
    withSite(best, () => { if(g.name) talk(g.name); if(g.stand) nudge(g.stand); });
    if(g.crew) for(let i = 0; i < G.sites.length; i++) withSite(i, () => cheer(hired(), g.crew));
    const line = `${p.name}: "${step.title}".` + (got === 2 ? ` ${PERKS[p.id]}` : "");
    G.career.news = { day:G.day, lines:(G.career.news && G.career.news.day === G.day ? G.career.news.lines : []).concat(line) };
    say("good", `${line} ${giftSays(g)}.`);
  }
}
function careerBook(){
  return PATHS.map(p => {
    const got = G.career.done[p.id] || 0, next = careerStep(p, got), now = p.now();
    return { id:p.id, name:p.name, goal:p.goal, now, money:!!p.money, unit:p.unit || "", reached:Array.from({ length:got }, (_, i) => careerStep(p, i)).filter(Boolean).map(s => s.title),
             next:next && { title:next.title, need:next.need, gives:giftSays(next.gives) }, share:next ? clamp01(now / next.need) : 1, finished:got >= p.steps.length,
             perk:PERKS[p.id], hasPerk:got >= 3 };
  });
}

/* ---------- a failing place comes up for sale ----------
   One thing is really wrong with it. The seller will not say, but it shows; an evening there tells you.
   Each is put right with the ordinary tools: kit, people, prices, or months of good dinners. */
const FLAWS = {
  kit:  { sign:"The room is pleasant. The food takes forever.", truth:"The kitchen is worn out: every machine in it is near the end.",
          make(){ for(const st in G.stations) for(const u of G.stations[st]) u.fitted = Math.min(u.fitted || G.day, G.day - Math.round(0.62 / WEAR.perYear * 360)); } },
  crew: { sign:"Nobody looks up when you walk in.", truth:"The staff are beaten. They cook badly and mean to leave.",
          make(){ for(const p of everyone()){ p.skill = Math.min(p.skill, 0.3); p.morale = 0.32; } } },
  card: { sign:"A handsome menu, and half the tables empty.", truth:"They have been charging half as much again as the food is worth.",
          make(){ priceCardAt(1.6); } },
  name: { sign:"Everybody on the street has a story about it.", truth:"There is nothing wrong in the building. It is hated, and that will take months.",
          make(){ G.rep.standing = Math.min(G.rep.standing, 0.24); G.rep.floor = Math.max(G.rep.floor, 0.75); } }
};

HOUSE_EVENTS.push({
  id:"for-sale", aim:"investor", minDay:75, cooldown:120, rare:120, safe:1, waits:true, stops:true, area:"group", priority:3, place:"phone", cue:"phone_rings",
  when(S, d){
    if(d && d.price) return SITES.some(x => x.id === d.site && siteUnlocked(x)) ? d : { over:"The restaurant that was for sale has gone to somebody else." };
    const site = pickFrom(S, SITES.filter(siteUnlocked)), c = pickFrom(S, CONCEPTS);
    if(!site) return null;
    const price = Math.round(takeoverPrice(site, c) * TAKEOVER.askShare * (perk("investor") ? 0.88 : 1) * comesWith("deals") / 500) * 500;
    return G.cash >= price * 1.1 ? { site:site.id, where:site.name, concept:c.id, kind:c.name.toLowerCase(), price, flaw:pickFrom(S, Object.keys(FLAWS)) } : null;
  },
  tell: f => ({ title:`A restaurant on ${f.where} is going under.`,
    body:`${f.kind[0].toUpperCase() + f.kind.slice(1)}. Still trading, badly run and poorly thought of. ${formatMoney(f.price)} for all of it, staff included.`,
    why: !FLAWS[f.flaw] ? "You would be buying a trading room cheaply, along with whatever is wrong with it." : f.looked ? FLAWS[f.flaw].truth : `${FLAWS[f.flaw].sign} You would be buying whatever is behind that, too.` }),
  lapse: f => `Somebody else bought the place on ${f.where}.`,
  choices: (S, f) => [
    { label:`Buy it for ${formatMoney(f.price)}`, hint:leavesYou(f.price),
      run(){ if(G.cash < f.price) return "The money is not there.";
             takeOver(SITES.find(x => x.id === f.site), CONCEPTS.find(c => c.id === f.concept), f.price, `The old place on ${f.where}`, 0.35);
             const s = G.sites[G.sites.length - 1], flaw = FLAWS[f.flaw];
             if(flaw){ s.takenOver.flaw = f.flaw; withSite(G.sites.length - 1, () => flaw.make()); }
             return `You own a failing restaurant on ${f.where}.` + (flaw && f.looked ? ` ${flaw.truth}` : ""); } },
    { label:"Leave it alone", hint:"Somebody else's problem.", run(){ return `Passed on the place on ${f.where}.`; } }
  ].concat(FLAWS[f.flaw] && !f.looked ? [{ label:"Eat there first, and ask around ($300)", hint:"Two days. You will know what is wrong with it.",
      run(){ if(G.cash < 300) return "The money is not there."; spend(300); later("for-sale", 2, Object.assign({}, f, { looked:true })); return `Booked a table at the place on ${f.where}.`; } }] : [])
});
