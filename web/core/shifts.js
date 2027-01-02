/* SHIFTS -- who works which service. A person's `off` lists the services they sit out; no list
   means they work them all, so a restaurant with no rota behaves exactly as before. No page code. */
"use strict";

let DUTY = null;      // the service being worked while the rules run one; null = the whole staff

function onDuty(list, service = DUTY){
  if(!service) return list;
  const on = list.filter(p => !(p.off && p.off.includes(service)));
  return on.length ? on : list;            // if everyone who was rostered has gone, the rest cover
}
function cooksOn(){ return onDuty(ownerOut() ? G.cooks.slice(1) : G.cooks); }      // you are not there on a night somebody else runs
function serversOn(){ return onDuty(G.servers); }

function withDuty(service, fn){
  const was = DUTY;
  DUTY = service;
  try { return fn(); } finally { DUTY = was; }
}

function serviceHours(w){ return w.to > w.from ? w.to - w.from : (24 - w.from) + w.to; }
function serviceAt(h){
  return (G.windows || []).find(w => w.to > w.from ? h >= w.from && h < w.to : h >= w.from || h < w.to % 24) || null;
}
function serviceNameAt(h){ const w = serviceAt(h); return w ? w.name : null; }

function hasRota(){ return [...G.cooks, ...G.servers].some(p => p.off && p.off.length); }
function hoursFor(person){
  return (G.windows || []).reduce((a, w) => a + (person.off && person.off.includes(w.name) ? 0 : serviceHours(w)), 0);
}
/* NOBODY HAS MORE THAN NINE GOOD HOURS IN THEM. Longer days are paid time and a half after that, and the person gets no
   more done: two cooks open fifteen hours are worth about as much at any moment as one and a bit. Without this, opening all day
   with the same crew earned up to nine times what dinner did. */
const GOOD_HOURS = 9, OVERTIME = 1.5;
const freshness = p => { const h = hoursFor(p); return h > GOOD_HOURS ? GOOD_HOURS / h : 1; };
const hourlyCost = p => { const h = hoursFor(p); return h > GOOD_HOURS ? p.wage * (GOOD_HOURS + (h - GOOD_HOURS) * OVERTIME) / h : p.wage; };
const overworked = () => [...G.cooks, ...G.servers].filter(p => hoursFor(p) > GOOD_HOURS + 1);
/* Share the services out so that nobody works a longer day than they must: each service gets whoever has worked least. */
function shareTheDay(){
  for(const l of [G.cooks, G.servers]){
    if(l.length < 2) continue;
    for(const p of l) delete p.off;
    const long = [...G.windows].sort((a, b) => serviceHours(b) - serviceHours(a)), done = new Map(l.map(p => [p, 0]));
    const need = Math.max(1, Math.floor(l.length * GOOD_HOURS / openHours()));
    for(const w of long){ const by = [...l].sort((a, b) => done.get(a) - done.get(b));
      by.forEach((p, i) => { if(i < need || done.get(p) + serviceHours(w) <= GOOD_HOURS) done.set(p, done.get(p) + serviceHours(w)); else p.off = [...(p.off || []), w.name]; }); }
  }
}

/* A day's wages, service by service. */
function dailyWages(){
  return (G.windows || []).reduce((a, w) => a + serviceHours(w) * withDuty(w.name, wageBill), 0);
}

function setShift(person, service, working){
  const list = person.role === "cook" ? G.cooks : G.servers;
  if(!working && !list.some(p => p !== person && !(p.off && p.off.includes(service))))
    return { ok:false, why:`Somebody has to ${person.role === "cook" ? "cook" : "work the floor"} at ${service.toLowerCase()}.` };
  const off = new Set(person.off || []);
  if(working) off.delete(service); else off.add(service);
  if(off.size) person.off = [...off]; else delete person.off;
  didThat(`${siteLabel()}${person.name} ${working ? "now works" : "no longer works"} ${service.toLowerCase()}.`);
  return { ok:true };
}

/* What each service did over the last fortnight, for the rota and the Advisor. */
function serviceRecord(service){
  const rows = G.metrics.slice(-14).map(m => m.shifts && m.shifts[service]).filter(Boolean);
  if(!rows.length) return null;
  const mean = k => rows.reduce((a, r) => a + r[k], 0) / rows.length;
  return { days: rows.length, covers: mean("covers"), lost: mean("lost") };
}

/* A service where a smaller crew would do: somebody to stand down, or null. */
function quietService(){
  if((G.windows || []).length < 2) return null;
  // Quietest first, counting the people it lost: a service turning guests away is not quiet.
  const rate = w => { const seen = serviceRecord(w.name); return seen ? (seen.covers + seen.lost) / serviceHours(w) : Infinity; };
  for(const w of [...G.windows].sort((x, y) => rate(x) - rate(y))){
    const seen = serviceRecord(w.name);
    if(!seen || seen.days < 7) continue;
    for(const list of [G.servers, G.cooks]){
      const on = onDuty(list, w.name);
      if(on.length < 2) continue;
      // One fewer must still be able to carry the busiest hour comfortably: half again the average.
      const perHour = (seen.covers + seen.lost) / serviceHours(w) * 1.5;
      const each = list === G.servers ? SEATS_PER_SERVER * (60 / dwellNow()) : PLATES_PER_COOK * 4;
      if(perHour > (on.length - 1) * each * 0.6) continue;
      const person = on.filter(p => !(G.chefIsYou && p === G.cooks[0])).sort((a, b) => b.wage - a.wage)[0];
      if(person) return { service:w.name, person, covers:seen.covers, saves:person.wage * serviceHours(w) * 30 };
    }
  }
  return null;
}
