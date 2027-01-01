/* THE FIRST WEEKS -- small things worth doing before you can afford an oven, and the first times
   that are worth remembering. A touch is bought once and helps a little for good. A first is noticed,
   never asked for: a line in the morning report, and the crew a shade prouder. No money in either.
   Load after projects.js. No page code and no chance. */
"use strict";

const TOUCHES = [
  { id:"board",  name:"A chalkboard on the sidewalk",    cost:90,  does:"A few more people stop and come in.",           draw:1.02 },
  { id:"labels", name:"A label gun for the fridge",      cost:120, does:"Everything dated, so food keeps a bit longer.", keeps:1.06 },
  { id:"knives", name:"Good knives, properly sharp",     cost:180, does:"Fewer plates go wrong.",                        mistakes:0.94 },
  { id:"locker", name:"Lockers and a decent coffee pot", cost:260, does:"Your crew are a little harder to tempt away.",  leaves:0.94 },
  { id:"lights", name:"Warm lights and some plants",     cost:340, does:"A nicer room to sit in.",                       room:0.05 },
  { id:"plates", name:"Plates that match",               cost:420, does:"Strangers become regulars a little more often.", adopt:1.12 }
];
const hasTouch = id => !!G.touches && G.touches[id] != null;
const touch = what => TOUCHES.reduce((a, t) => t[what] && hasTouch(t.id) ? a * t[what] : a, 1);
const touchRoom = () => TOUCHES.reduce((a, t) => t.room && hasTouch(t.id) ? a + t.room : a, 0);
/* For any screen: what is left to buy and what is already here. */
function touchBook(){
  return TOUCHES.map(t => ({ id:t.id, name:t.name, cost:t.cost, does:t.does, have:hasTouch(t.id), can:!hasTouch(t.id) && G.cash >= t.cost }));
}
function buyTouch(id){
  const t = TOUCHES.find(x => x.id === id);
  if(!t || hasTouch(id) || G.cash < t.cost) return false;
  bankIt("equipment", -t.cost);
  G.touches = Object.assign({}, G.touches, { [id]:G.day });
  didThat(`${siteLabel()}Bought ${t.name[0].toLowerCase() + t.name.slice(1)} — $${t.cost}. ${t.does}`);
  return true;
}

/* Each happens once in the life of the company. `is` looks at tonight's row and returns the line, or nothing. */
const companyMeals = () => G.sites.reduce((a, s) => a + (s.rep.meals || 0), 0);
function weekKept(w){
  return w.reduce((a, m) => a + m.revenue - m.labor - m.food - (m.hands || 0), 0) - rentNow() * 7 / 30;
}
const FIRSTS = [
  { id:"hundred", is: () => companyMeals() >= 100 && "Your hundredth guest ate here tonight. Nobody told them." },
  { id:"again",   is: () => { const p = G.guests.find(x => x.visits >= 2 && !isFamily(x) && !x.before); return p && `${p.name} came back. The first person who has.`; } },
  { id:"dish",    is: () => { const sold = [...G.onMenu].map(id => [id, (G.dishHistory[id] || []).slice(-7).reduce((a, b) => a + b, 0)]).sort((a, b) => b[1] - a[1]);
                              return G.metrics.length >= 14 && sold.length > 2 && sold[0][1] >= 20 && sold[0][1] >= sold[1][1] * 1.3 && `People are coming in and asking for the ${dishOf(sold[0][0]).name}. This place has a dish now.`; } },
  { id:"loved",   is: m => m.covers >= 10 && m.sat >= 0.76 && "The room rated tonight close to four stars. The best yet, and people said so on the way out." },
  { id:"full",    is: m => m.noTable >= 3 && "Every table was taken and people had to be turned away. That has not happened before." },
  { id:"regular", is: () => { const p = G.guests.find(x => wonRegular(x) && !x.before); return p && `${p.name} has started calling this place theirs. Your first regular.`; } },
  { id:"black",   is: () => { const w = G.metrics.slice(-7), kept = w.length === 7 ? weekKept(w) : 0;
                              return kept > 0 && `The week paid for itself, rent and all, with ${formatMoney(kept)} left over. The first one that has.`; } },
  { id:"machine", is: () => Object.values(G.stations).some(us => us.some(u => (EQUIPMENT.find(e => e.id === u.id) || {}).speed > 1.05)) &&
                            "A proper machine in the kitchen, and a full night on it. The old one was slower than anybody admitted." },
  { id:"grown",   is: () => { const p = hired().find(x => x.skill - (x.began == null ? x.skill : x.began) >= 0.08);
                              return p && `${p.name} is not the ${G.servers.includes(p) ? "server" : "cook"} you hired. They have got properly good.`; } },
  { id:"known",   is: () => awareness() >= 0.5 && "Half the neighborhood knows the name now. Strangers give directions by it." },
  { id:"earner",  is: () => { const s = G.metrics.length >= 30 ? incomeStatement() : null;
                              return s && s.profit > 0 && `Thirty days, everything paid, and ${formatMoney(s.profit)} left. A business, then.`; } }
];
function firstsAfterService(){
  for(const p of hired()) if(p.began == null) p.began = p.skill;
  const m = G.metrics[G.metrics.length - 1], done = G.firsts || (G.firsts = {});
  if(!m || !m.covers) return;
  for(const f of FIRSTS){
    if(done[f.id] != null) continue;
    const line = f.is(m);
    if(!line) continue;
    done[f.id] = G.day;
    cheer(hired(), 0.03); talk(40);
    G.firstNews = { day:G.day, id:f.id, line };
    say("good", siteLabel() + line);
    return;                                             // one a night: the rest will keep
  }
}
