/* THE RESTAURANT YOU ARE GIVEN -- a place that has been trading for years and is losing money. Plain figures here;
   every name and word is in the background's chapter_*.js, under the same short names (`sal`, `dolores`).
   Everything wrong with it is a real setting the player can see and change: nothing is scripted to fail or to recover.
   What doing nothing and doing it well come to: tools/probe-career.js. Load after the chapters. */
"use strict";

/* years: how old a machine is. Below half condition it can break; new is 0.  pay: of the going rate for their skill. */
const INHERITED = {
  heir: {
    street:"suburban-high-street", concept:"neighborhood-standard", supplier:"valley-produce",
    cash:16000, standing:0.47, known:0.60,
    card:["margherita", "house-focaccia", "caprese-salad", "sea-bass", "truffle-risotto"],
    price:0.85,
    hours:"Lunch + dinner",
    seats:32, comfort:0.55, yearsOfChairs:3,
    kitchen:[["oven-secondhand", 2.6], ["gm-basic", 1.2], ["grill-flat", 1.6], ["saute-basic", 1.9], ["cold-underbar", 0], ["dry-shelving", 0]],
    staff:{
      sal:    { role:"cook",   skill:0.62, best:0.66, trait:"loyal",     pay:1.0,  years:19, morale:0.62 },
      nico:   { role:"cook",   skill:0.34, best:0.86, trait:"ambitious", pay:0.94, years:1,  morale:0.58 },
      dolores:{ role:"server", skill:0.66, best:0.74, trait:"mentor",    pay:1.0,  years:14, morale:0.66 },
      pete:   { role:"server", skill:0.40, best:0.55, trait:"steady",    pay:1.0,  years:4,  morale:0.60 }
    },
    regulars:{
      okafor:  { kind:"Local",           persona:"neighbor",   size:1, favorite:"truffle-risotto", visits:210, loyalty:0.92, every:6,  next:0, taste:"rich",       server:"dolores", room:1.25 },
      brennans:{ kind:"Family",          persona:"family",     size:4, favorite:"margherita",      visits:88,  loyalty:0.80, every:9,  next:2, taste:"pizza",      server:"dolores", room:1.45 },
      ruth:    { kind:"Local",           persona:"bargain",    size:1, favorite:"house-focaccia",  visits:160, loyalty:0.78, every:4,  next:1, taste:"classic",    server:null,      room:1.30 },
      lindqvist:{kind:"RomanticCouple",  persona:"enthusiast", size:2, favorite:"sea-bass",        visits:41,  loyalty:0.72, every:12, next:4, taste:"seafood",    server:"dolores", room:1.50 },
      desmond: { kind:"Local",           persona:"neighbor",   size:2, favorite:"margherita",      visits:63,  loyalty:0.70, every:8,  next:3, taste:"classic",    server:"pete",    room:1.45 },
      amara:   { kind:"Local",           persona:"neighbor",   size:2, favorite:"caprese-salad",   visits:27,  loyalty:0.64, every:10, next:5, taste:"vegetarian", server:null,      room:1.40 }
    }
  }
};
chefStart.push((id, b = backgroundById(id)) => b && INHERITED[id] ? { ...b, cash:INHERITED[id].cash } : null);

const readyBackground = id => !!INHERITED[id] && !!CHAPTERS[id];

/* Build it, and make the company somebody who already owns it. */
function inherit(id, { seed, player, name, guided }){
  const h = INHERITED[id], c = CHAPTERS[id], b = backgroundById(id), back = years => G.day - Math.round(years * 360);
  G = newGame(SITES.find(s => s.id === h.street), seed);
  renameSite(0, name || c.restaurant);
  G.concept = h.concept; G.supplier = h.supplier;
  for(const [model, years] of h.kitchen){ buyEquipSilent(model); const st = EQUIPMENT.find(e => e.id === model).station; G.stations[st][G.stations[st].length - 1].fitted = back(years); }
  G.seats = h.seats; G.fittings = [{ seats:h.seats, comfort:h.comfort, installedOn:back(h.yearsOfChairs) }];
  G.onMenu = new Set(h.card);
  for(const r of RECIPES) G.prices[r.id] = Math.round(designedPrice(r) * h.price * 2) / 2;
  G.windows = justCopy(HOUR_PRESETS.find(p => p.name === h.hours).w);
  G.rep.standing = h.standing; G.rep.floor = h.known;

  const me = makeStaff("cook", b.skill);
  Object.assign(me, { name:player || "You", potential:Math.max(b.skill, 0.9) });
  G.cooks.push(me);
  for(const key of Object.keys(h.staff)){
    const x = h.staff[key], p = makeStaff(x.role, x.skill);
    Object.assign(p, { id:key, name:c.cast[key].name, potential:x.best, trait:x.trait, morale:x.morale, since:back(x.years), began:x.skill, story:[{ day:back(x.years), what:"first day" }] });
    p.wage = Math.round(marketWage(p) * x.pay * 100) / 100;
    (x.role === "cook" ? G.cooks : G.servers).push(p);
  }
  for(const key of Object.keys(h.regulars)){
    const x = h.regulars[key], fav = dishOf(x.favorite), sort = PERSONAS[x.persona], first = back(x.visits * x.every / 360);
    G.guests.push({ id:key, name:c.cast[key].name, persona:x.persona, job:c.cast[key].job || sort.jobs[0], diet:null, server:x.server, servedBy:x.server ? { [x.server]:9 } : {},
      moments:[{ day:first, what:"first came in" }], kind:x.kind, size:x.size, taste:x.taste, patience:34, picky:0.95, favorite:x.favorite, tally:{ [x.favorite]:Math.round(x.visits * 0.7) },
      price:G.prices[x.favorite], food:dishFood(fav), budget:+(G.prices[x.favorite] * x.room).toFixed(2), loyalty:x.loyalty, visits:x.visits, before:x.visits, since:first, every:x.every, next:G.day + x.next,
      birthday:yearDay(x.visits * 7), anniversary:x.kind === "RomanticCouple" ? yearDay(x.visits * 11) : null, history:[] });
  }
  for(let i = 0; i < 4; i++) G.applicants.push(makeStaff(i % 2 ? "server" : "cook"));
  openInDebt();
  // A shelf that has been filled by somebody who orders out of habit.
  const firstNight = Math.round(servableSeats() * 2.2);
  for(const ing of menuIngredients()){
    const keeps = keepsFor(ing), per = Math.max(...RECIPES.filter(r => G.onMenu.has(r.id) && r.ing[ing]).map(r => r.ing[ing]));
    orderStock(ing, keeps > 0 ? Math.max(2, Math.ceil(per * firstNight * 0.4 * Math.min(keeps, 2) * 1.25)) : 30);
  }
  // It was all there before you came. What you have is what is in the bank.
  G.cash = h.cash; G.books = newBooks(h.cash);
  Object.assign(G.ledger, { revenue:0, food:0, labor:0, rent:0, capex:0, running:0, by:{} });
  G.log = []; G.decisions = [];
  for(const s of G.sites) s.inherited = { day:G.day, as:id };
  nameTheMachines();
  say("", `${G.sites[0].name} is yours. ${formatMoney(G.cash)} in the bank.`);
  startChapter(id, { player, guided });
}
const justCopy = x => JSON.parse(JSON.stringify(x));
