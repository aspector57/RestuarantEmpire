/* STREET_PACE CHANGE -- slowly, for good reasons, and with warning. Offices empty, apartments go up, a station
   opens. It is the crowd outside that changes: how many, at what hours, who they are and what they will
   pay. The answer is in the levers you already have: card, hours, prices, where to open next.
   A street belongs to nobody, so two restaurants on it see the same thing. Load after projects.js.
   No page code; chance is drawn from the seed, so nothing else reshuffles. */
"use strict";

const STREET_PACE = { first:[400, 700], every:[480, 720], notice:45, ramp:90, fades:60 };
/* on: where it can happen · hours(h): footfall, against before · add, drop: who is out, by part of the day
   share: what it does to rent, as a share of sales · purse: how closely people look at prices
   lasts: days, or for good · works: footfall while it is being built */
const STREET_NEWS = [
  { id:"offices-leave", on:["business-district","city-center"], name:"The offices emptied",
    head:"The insurance company is moving out.", body:"Two thousand people who eat lunch, gone by the end of the year. Nobody has said who is coming instead.",
    came:"The offices have started to empty. Mornings and lunches are thinner, and rents are coming down.",
    hours:h => h >= 7 && h < 16 ? 0.68 : 1, drop:{ breakfast:"BusinessLuncher", lunch:"BusinessLuncher" }, share:-0.03 },
  { id:"apartments", on:["business-district","city-center","nightlife-quarter"], name:"People moved in",
    head:"Four hundred apartments are going up.", body:"The warehouse is coming down. A year of cranes, and then families who will need somewhere to eat in the evening.",
    came:"The first families have moved into the new apartments. The evenings are filling up.",
    works:0.93, hours:h => h >= 17 && h < 22 ? 1.22 : 1, add:{ dinner:["Family","Family"], lunch:["Family"] } },
  { id:"magazine", on:["suburban-high-street","nightlife-quarter","city-center"], name:"The street became fashionable",
    head:"A magazine has called this the best street in the city.", body:"There is already a line outside the bakery. Landlords read magazines too.",
    came:"The street is fashionable now. Evenings are busier and dressier, and the rent knows it.",
    hours:h => h >= 18 || h < 2 ? 1.22 : 1, add:{ dinner:["Influencer","RomanticCouple"] }, share:0.02, purse:0.94 },
  { id:"station", on:["suburban-high-street","business-district"], name:"The station opened",
    head:"They are opening a train station at the end of the street.", body:"Commuters, twice a day, in a hurry. The rest of the time the street is as it was.",
    came:"The station is open. Mornings and lunches are busier, and nobody has long.",
    hours:h => h >= 6 && h < 15 ? 1.45 : 1, add:{ breakfast:["BusinessLuncher","BusinessLuncher"], lunch:["BusinessLuncher","BusinessLuncher"] }, share:0.01 },
  { id:"food-hall", on:["city-center","business-district","suburban-high-street"], name:"The food hall opened",
    head:"A food hall is opening: thirty stalls under one roof.", body:"Lunch for the price of a sandwich, a minute from your door. In the evening it brings people out who used to stay home.",
    came:"The food hall is open. Lunch has thinned, and there are more people about at night.",
    hours:h => h >= 11 && h < 16 ? 0.7 : h >= 18 && h < 23 ? 1.14 : 1, add:{ dinner:["Influencer"] } },
  { id:"hard-times", on:["suburban-high-street","business-district","nightlife-quarter"], name:"Hard times",
    head:"The biggest employer in the area is closing.", body:"Everybody knows somebody who works there. People will still go out, less often, and they will read the prices first.",
    came:"Money is short around here. People go out less, and look at the prices longer.",
    ended:"Things are picking up around here. People are spending again.",
    hours:() => 0.88, purse:1.25, share:-0.01, lasts:400 },
  { id:"dug-up", on:["city-center","suburban-high-street","nightlife-quarter"], name:"The street was dug up",
    head:"They are digging up the street.", body:"Five months of fences and noise. The drawings show trees and wide sidewalks afterwards.",
    came:"The street is closed to traffic and hard to walk down.",
    ended:"The fences are gone. The new sidewalks are wide, and people have started to linger.",
    hours:() => 0.76, lasts:150, after:1.08 }
];
const streetNews = id => STREET_NEWS.find(c => c.id === id);
/* One number from the seed and a word, 0 to 1. The same question always gets the same answer. */
function fated(what){
  let h = G.seed >>> 0;
  for(const c of what) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return rng(h)();
}
const yearsBetween = ([a, b], what) => Math.round(a + (b - a) * fated(what));
function streetOf(id){
  const all = G.streets || (G.streets = {});
  // A game from before streets changed starts counting from today.
  return all[id] || (all[id] = { next:Math.max(yearsBetween(STREET_PACE.first, "street" + id), G.day + 60 + Math.round(fated("late" + id) * 300)), had:[] });
}
/* How far in it is, 0 to 1: it arrives over a season, and what does not last fades. */
function settledIn(c){
  if(G.day < c.from) return 0;
  const left = c.until == null ? 1 : Math.max(0, 1 - Math.max(0, G.day - c.until) / STREET_PACE.fades);
  return Math.min(1, (G.day - c.from) / STREET_PACE.ramp, left);
}
/* A street is a kind of street in a city. Home is Jersey City, and an older save has no city written down: both read as
   the plain id, so what has changed on a street at home stays there and a restaurant in Chicago does not hear of it. */
const cityOf = site => site.market || "jc";
const streetKey = site => cityOf(site) === "jc" ? site.id : cityOf(site) + "/" + site.id;
const changesOn = id => ((G.streets || {})[id] || { had:[] }).had;

/* ---------- read by the rules ---------- */
function streetHours(id, h){
  return changesOn(id).reduce((a, c) => {
    const k = streetNews(c.id), x = settledIn(c);
    if(k.works && G.day >= c.told && G.day < c.from) return a * k.works;
    return a * (1 + (k.hours(h) - 1) * x) * (k.after && c.until != null && G.day > c.until ? 1 + (k.after - 1) * (1 - x) : 1);
  }, 1);
}
/* People passing the door in this hour of the day. */
const passing = (h, site = G.site) => site.traffic[h % 24] * streetHours(streetKey(site), h % 24);
function streetCrowd(id, dp, pool){
  for(const c of changesOn(id)) if(settledIn(c) >= 0.5){
    const k = streetNews(c.id), gone = k.drop && k.drop[dp];
    if(gone && pool.includes(gone)){ pool = pool.slice(); pool[pool.indexOf(gone)] = "Local"; }
    if(k.add && k.add[dp]) pool = pool.concat(k.add[dp]);
  }
  return pool;
}
const streetShare = id => changesOn(id).reduce((a, c) => a + (streetNews(c.id).share || 0) * settledIn(c), 0);
const streetPurse = id => changesOn(id).reduce((a, c) => a * (1 + ((streetNews(c.id).purse || 1) - 1) * settledIn(c)), 1);
/* What else is moving people toward this restaurant, or away from it, for now. */
const pullNow = () => (G.pulls || []).reduce((a, p) => G.day >= p.from && G.day < p.until ? a * p.x : a, 1);
function pullFor(x, days, why, wait = 0){ G.pulls = (G.pulls || []).filter(p => p.until > G.day).concat({ x, from:G.day + wait, until:G.day + wait + days, why }); }

/* ---------- once a day ---------- */
function streetsDay(){
  for(const site of SITES){
    const st = streetOf(site.id), mine = G.sites.findIndex(s => streetKey(s.site) === site.id);
    const tell = (kind, line) => { if(mine >= 0) say(kind, `${site.name}: ${line}`); };
    for(const c of st.had){
      const k = streetNews(c.id);
      if(G.day === c.from && k.came){ tell("warn", k.came); if(mine >= 0) storyShows({ id:k.id, title:k.name + ".", body:k.came, why:`${site.name}, from today. It will take about three months to settle.` }); }
      if(c.until != null && G.day === c.until && k.ended) tell("good", k.ended);
    }
    if(G.day < st.next) continue;
    // Not what this street has had, and not what another street is having now.
    const can = STREET_NEWS.filter(k => k.on.includes(site.id) && !st.had.some(c => c.id === k.id)
                                     && !SITES.some(x => streetOf(x.id).had.some(c => c.id === k.id && G.day - c.told < 400)));
    st.next = G.day + yearsBetween(STREET_PACE.every, "again" + site.id + G.day);
    if(!can.length) continue;
    const k = can[Math.floor(fated("which" + site.id + G.day) * can.length)], from = G.day + STREET_PACE.notice;
    st.had.push({ id:k.id, told:G.day, from, until:k.lasts ? from + k.lasts : null });
    if(mine >= 0) putOnDesk(mine, "street-news", { change:k.id, where:site.name, from }, 20);
  }
}
/* For any screen: what has changed around you, newest first. */
function streetBook(){
  const out = [];
  for(const site of SITES) for(const c of changesOn(site.id)){
    const k = streetNews(c.id), x = settledIn(c), over = c.until != null && G.day > c.until && !x;
    out.push({ site:site.id, where:site.name, id:c.id, name:over && k.after ? "Wide sidewalks" : k.name, yours:G.sites.some(s => streetKey(s.site) === site.id),
               state:G.day < c.from ? "coming" : over ? "over" : x < 1 ? "changing" : "settled", days:c.from - G.day, told:c.told,
               says:G.day < c.from ? k.head : over && k.ended ? k.ended : k.came });
  }
  return out.sort((a, b) => b.told - a.told);
}
