/* THE PEOPLE WHO WORK FOR YOU -- a character each, getting better by cooking, friends and feuds, and
   what they do when they leave. Character comes from who they are (a hash of their id), so old saves
   and every hire have one without shifting any other chance. Load after events.js. No page code. */
"use strict";

const PEOPLE = {
  knownAfter: 14,            // days before you can tell what somebody is like
  learn: 0.004,              // of the gap to their best, per busy night
  headroom: 0.35,            // the most anybody can improve by
  bond: 0.012,               // nightly chance two people become close, or fall out
  fades: 0.03,               // nightly chance a feud blows over by itself
  feud: 0.12, grief: 0.25,   // morale: a feud while it lasts, a friend leaving
  managerRise: 1.15, managerDays: 150, leadDays: 50,
  tweakDays: 60, tweak: 0.85
};
/* learn: how fast they improve · leaves: how takeable they are · plus what they bring up (HOUSE_EVENTS) */
const TRAITS = {
  ambitious:{ label:"ambitious",             learn:1.7, leaves:1.4, says:"Learns fast, and wants their name on something." },
  steady:   { label:"steady",                learn:0.9, leaves:0.6, says:"The same good shift, every shift." },
  talented: { label:"talented, unreliable",  learn:1.2, leaves:1.1, says:"Wonderful, when they turn up." },
  mentor:   { label:"a natural teacher",     learn:0.7, leaves:0.8, says:"Everybody around them gets better." },
  hothead:  { label:"hot-headed",            learn:1.0, leaves:1.2, says:"Cares a great deal, loudly." },
  loyal:    { label:"loyal",                 learn:1.0, leaves:0.4, says:"Would follow you to the next place." }
};
/* How you run the room. Each is better at something and worse at something. */
const STYLES = {
  even:     { label:"Even-handed", says:"No strong effect either way.",                                  mistakes:1,    learn:1,   morale:0,     leaves:1 },
  exacting: { label:"Exacting",    says:"Fewer mistakes on the plate. A harder place to work.",          mistakes:0.65, learn:1.1, morale:-0.10, leaves:1.2 },
  teaching: { label:"Teaching",    says:"People improve much faster, and make mistakes while they do.",  mistakes:1.3,  learn:1.9, morale:0,     leaves:1 },
  warm:     { label:"Warm",        says:"Hard to tempt away, and guests come back sooner. Standards slip.", mistakes:1.2, learn:0.9, morale:0.08, leaves:0.6, back:0.75 }
};
const styleOf = () => STYLES[G.style] || STYLES.even;
function setStyle(id){
  if(!STYLES[id] || G.style === id) return false;
  G.style = id;
  didThat(`You run the place differently now: ${STYLES[id].label.toLowerCase()}.`);
  return true;
}

function traitOf(p){
  if(!p || (G.chefIsYou && p === G.cooks[0])) return null;
  if(p.trait) return p.trait;
  let h = G.seed >>> 0;
  for(const c of String(p.id) + p.name) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return Object.keys(TRAITS)[(h >>> 8) % Object.keys(TRAITS).length];
}
const traitKnown = p => p.since != null && G.day - p.since >= PEOPLE.knownAfter;
const workedDays = p => p.since == null ? 0 : G.day - p.since;
const managerOf = () => everyone().find(p => p.id === G.managerId) || null;
const bondsOf = p => (G.bonds || []).filter(b => b.a === p.id || b.b === p.id);
const otherIn = (b, p) => everyone().find(x => x.id === (b.a === p.id ? b.b : b.a));
/* What the people around somebody do to how they feel. Read by moraleTarget(). */
function companyMorale(p){
  return styleOf().morale + (crewShare() ? 0.06 : 0) - (bondsOf(p).some(b => b.kind === "feud" && otherIn(b, p)) ? PEOPLE.feud : 0);
}
function leaveFactor(p){
  const t = TRAITS[traitOf(p)];
  return (t ? t.leaves : 1) * styleOf().leaves * hard("leaves") * habitLeaves() * (p.restless ? 3 : 1) * (crewShare() ? 0.5 : 1) * (p.settled > G.day ? 0.35 : 1) * (p.ownDish ? 0.5 : 1) * comesWith("leaves") * (p.id === G.managerId ? 0.3 : 1);
}
function mistakeFactor(){ return styleOf().mistakes * habitMistakes() * (G.tweakUntil > G.day ? PEOPLE.tweak : 1) * ledMistakes(); }

/* Close of business: people learn from the night they worked, and from each other. */
const workTogether = (a, b) => (G.windows || []).some(w => ![a, b].some(p => p.off && p.off.includes(w.name)));
/* What has happened to somebody here. It is theirs, and goes where they go. */
/* Somebody whose word was kept is not looking elsewhere this year. */
function settled(p){ p.restless = false; p.settled = G.day + 270; }
function staffMoment(p, what){
  if(!p) return;
  p.story = (p.story || []).concat({ day:G.day, what });
  if(p.story.length > 10) p.story.splice(1, 1);                  // the first day is kept
}
function peopleAfterService(S){
  const busy = Math.min(1, S.d.covers / 40), teacher = everyone().some(p => traitOf(p) === "mentor");
  for(const p of everyone()){
    if(p.since == null){ p.since = G.day; staffMoment(p, "first day"); }
    const t = traitOf(p);
    if(p.potential == null)                             // what they could become, fixed by who they are
      p.potential = +Math.min(1, p.skill + PEOPLE.headroom * (((p.name.length * 7 + String(p.id).length * 13 + p.name.charCodeAt(0)) % 10) / 10)).toFixed(3);
    if(p.potential <= p.skill) continue;
    const was = Math.floor(p.skill * 5);
    p.skill += (p.potential - p.skill) * PEOPLE.learn * habitLearn() * comesWith("learn") * busy * styleOf().learn * (t ? TRAITS[t].learn : 1) *
               (teacher && t !== "mentor" ? 1.4 : 1);
    if(t && Math.floor(p.skill * 5) > was) staffMoment(p, `reached ${Math.floor(p.skill * 5)} out of 5`);
    if(t && Math.floor(p.skill * 5) > was) say("good", `${siteLabel()}${p.name} is getting better: ${(p.skill * 5).toFixed(1)}/5 now.`);
  }
  besideTheLead();
  const team = hired(), luck = S.eventLuck;
  G.bonds = (G.bonds || []).filter(b => [b.a, b.b].every(id => everyone().some(p => p.id === id) || onLoan(id)));
  const old = G.bonds.find(b => b.kind === "feud" && ![b.a, b.b].some(onLoan));
  if(old && luck() < PEOPLE.fades){
    G.bonds = G.bonds.filter(b => b !== old);
    say("", `${siteLabel()}${everyone().find(p => p.id === old.a).name} and ${everyone().find(p => p.id === old.b).name} are speaking again.`);
  }
  if(team.length < 2 || G.bonds.length >= 2 || luck() >= PEOPLE.bond) return;
  const a = team[Math.floor(luck() * team.length)], rest = team.filter(p => p !== a && workTogether(a, p) && !bondsOf(a).some(b => otherIn(b, a) === p));
  if(!rest.length) return;
  const b = rest[Math.floor(luck() * rest.length)];
  const feud = luck() < (traitOf(a) === "hothead" || traitOf(b) === "hothead" ? 0.7 : 0.25);
  G.bonds.push({ a:a.id, b:b.id, kind:feud ? "feud" : "friends", since:G.day });
  staffMoment(a, `${feud ? "fell out with" : "became close to"} ${b.name}`); staffMoment(b, `${feud ? "fell out with" : "became close to"} ${a.name}`);
  say(feud ? "warn" : "good", siteLabel() + (feud ? `${a.name} and ${b.name} have fallen out.` : `${a.name} and ${b.name} have become close.`));
}

/* Somebody has gone, however it happened. Their friends feel it, and the ambitious ones have plans. */
function personLeft(person){
  rememberLeaver(person, person.fired ? "fired" : "left");
  for(const b of bondsOf(person)){
    const other = otherIn(b, person);
    if(other && b.kind === "friends"){
      cheer([other], -PEOPLE.grief); other.restless = true; staffMoment(other, `lost a friend when ${person.name} left`);
      say("warn", `${siteLabel()}${other.name} has taken ${person.name} leaving badly.`);
    }
  }
  G.bonds = (G.bonds || []).filter(b => b.a !== person.id && b.b !== person.id);
  if(G.managerId === person.id) G.managerId = null;
  if(G.leadId === person.id) G.leadId = null;
  // A good cook with nowhere to grow opens their own place, and becomes the rival you made.
  if(!G.rival && person.role === "cook" && person.skill >= 0.55 && workedDays(person) >= 60){
    const t = traitOf(person);
    rivalArrives("former", { name:person.name, former:true,
      type:{ ambitious:"showman", talented:"artisan", steady:"artisan", hothead:"undercutter" }[t] || "neighbor",
      regard:(person.morale == null ? 0.8 : person.morale) >= 0.6 && !person.restless ? 15 : -25 });
    rivalRemember("they used to cook for you");
  }
}
/* Somebody who applied starts work. */
function takeOn(cand){
  (cand.role === "cook" ? G.cooks : G.servers).push(cand);
  G.applicants = G.applicants.filter(x => x !== cand);
  didThat(`Hired ${cand.name} — ${cand.role}, $${cand.wage}/hr, CV reads "${reads(cand.claim)}". ` +
          `${G.cooks.length} cook(s) and ${G.servers.length} server(s) now.`);
}
/* Letting somebody go is remembered by the people who stay. */
function letGo(person){
  const list = person.role === "cook" ? G.cooks : G.servers, i = list.indexOf(person);
  if(i < 0 || (G.chefIsYou && person === G.cooks[0])) return false;
  list.splice(i, 1);
  person.fired = true;
  if(workedDays(person) >= 60) cheer(hired(), -0.08);
  personLeft(person);
  didThat(`Let ${person.name} go: ${person.role} on $${person.wage}/hr. ` +
          `${G.cooks.length} cook(s) and ${G.servers.length} server(s) left.`);
  return true;
}

/* Everyone here, ready to show or to click on. */
function staffBook(){
  return everyone().map(p => {
    const t = traitOf(p), known = t && traitKnown(p);
    return { id:p.id, name:p.name, role:p.role, you:!t, skill:p.skill, wage:p.wage, morale:p.morale == null ? null : p.morale,
             trait:known ? t : null, character:known ? TRAITS[t].label : null, says:known ? TRAITS[t].says : null,
             days:workedDays(p), manager:p.id === G.managerId, lead:p.id === G.leadId, led:p.led || 0, restless:!!p.restless,
             story:p.story || [], ownDish:p.ownDish ? (dishOf(p.ownDish) || {}).name : null,
             bonds:bondsOf(p).map(b => ({ kind:b.kind, id:(otherIn(b, p) || {}).id, name:(otherIn(b, p) || {}).name })).filter(b => b.name) };
  });
}

/* ---------- what they bring to you ---------- */
const personIn = f => everyone().find(p => p.id === f.id);
const withTrait = (t, days) => hired().filter(p => traitOf(p) === t && workedDays(p) >= days);
HOUSE_EVENTS.push(
  {
    id:"feud", minDay:10, cooldown:12, safe:2, waits:true, area:"staff", place:"pass", cue:"staff_argue",
    when(S, d){
      if(d && d.a && !(G.bonds || []).some(b => b.kind === "feud" && b.a === d.a && b.b === d.b)) return { over:`${d.an} and ${d.bn} sorted it out without you.` };
      const b = (G.bonds || []).find(b => b.kind === "feud"), a = b && everyone().find(p => p.id === b.a), c = b && everyone().find(p => p.id === b.b);
      return a && c ? { a:a.id, b:c.id, an:a.name, bn:c.name, staff:[a.id, c.id] } : null;
    },
    tell: f => ({ title:`${f.an} and ${f.bn} are not speaking.`,
      body:"They are passing plates without looking at each other, and the rest of the crew are picking sides.",
      why:"Left alone it wears on both of them for as long as it lasts." }),
    choices: (S, f) => {
      const end = kind => { G.bonds = G.bonds.filter(b => !(b.kind === "feud" && b.a === f.a && b.b === f.b)); if(kind) G.bonds.push({ a:f.a, b:f.b, kind, since:G.day }); };
      const one = id => everyone().filter(p => p.id === id);
      return [
        { label:"Sit them both down", hint:"May clear the air. May not.",
          run(){ if(S.eventLuck() < 0.55){ end(S.eventLuck() < 0.4 ? "friends" : null); return `${f.an} and ${f.bn} have shaken hands.`; }
                 cheer(one(f.a).concat(one(f.b)), -0.08); return `It ended with ${f.bn} walking out of the room.`; } },
        { label:`Back ${f.an}`, hint:`It ends tonight. ${f.bn} will not forget.`,
          run(){ end(null); cheer(one(f.a), 0.1); cheer(one(f.b), -0.3); for(const p of one(f.b)) p.restless = true; return `You backed ${f.an}.`; } },
        { label:"Leave them to sort it out", hint:"Costs nothing today.", run(){ return `${f.an} and ${f.bn} are still not speaking.`; } }
      ];
    }
  },
  {
    id:"own-dish", minDay:25, cooldown:40, safe:1, waits:true, area:"staff", place:"pass", cue:"ask_for_a_word",
    lapse(f){ const p = personIn(f); if(!p) return null; cheer([p], -0.1); return `${f.who} has given up asking about the ${f.name}.`; },
    when(S, d){
      if(d && d.dish) return personIn(d) ? d : { over:`${d.who} left before you answered about their dish.` };
      const p = pickFrom(S, withTrait("ambitious", 25).filter(p => p.role === "cook" && !p.ownDish));
      if(!p) return null;
      const can = RECIPES.filter(r => r.cat !== "drink" && !r.licence && cookable(r)), fresh = can.filter(r => !G.onMenu.has(r.id));
      const r = pickFrom(S, fresh.length ? fresh : can);
      return r ? { id:p.id, who:p.name, dish:r.id, name:r.name, fresh:fresh.length > 0 } : null;
    },
    tell: f => ({ title:`${f.who} wants a dish of their own on the card.`,
      body:`"${f.name}. My way, my name next to it."`, why:"Somebody who has something of their own here is hard to tempt away." }),
    choices: (S, f) => [
      { label:"Put it on, with their name", hint:f.fresh ? "Another dish to stock and cook. They will stay for it." : "$80 of trials and reprinted menus. They will stay for it.",
        run(){ if(f.fresh){ G.onMenu.add(f.dish); for(const k in dishOf(f.dish).ing) orderStock(k, 10); } else spend(80, "development");
               const p = personIn(f); if(p){ p.ownDish = f.dish; p.restless = false; staffMoment(p, `put the ${f.name} on the card`); cheer([p], 0.25); }
               return `${f.name}, by ${f.who}, is on the card.`; } },
      { label:"Tell them to earn it", hint:"They might take it as a challenge.",
        run(){ const p = personIn(f); if(p && S.eventLuck() < 0.5){ p.potential = Math.min(1, p.potential + 0.05); return `${f.who} has something to prove now.`; }
               if(p) cheer([p], -0.12); return `${f.who} took it as a no.`; } },
      { label:"It is your menu", hint:"Simple, and they will start looking around.",
        run(){ const p = personIn(f); if(p){ p.restless = true; cheer([p], -0.2); } return `${f.who} went quiet.`; } }
    ]
  },
  {
    id:"no-show", minDay:12, cooldown:18, safe:0, area:"staff", place:"kitchen", cue:"late_arrival",
    when(S){ const p = pickFrom(S, withTrait("talented", 10).filter(p => (p.role === "cook" ? cooksOn() : serversOn()).length > 1 && !p.warned)); return p ? { id:p.id, who:p.name } : null; },
    tell: f => ({ title:`${f.who} is not here.`, body:"No call. Somebody has gone to knock on their door; it will be a couple of hours before they are any use. It is not the first time.",
      why:"The others are watching what you do." }),
    start(S, f){ away(S, personIn(f), 120); },
    choices: (S, f) => [
      { label:"Let it go", hint:"The example it sets costs something.",
        run(){ cheer(hired().filter(p => p.id !== f.id), -0.03); return `Nothing was said to ${f.who}.`; } },
      { label:"One warning, in private", hint:"They mend their ways, or they sulk.",
        run(){ const p = personIn(f); if(p){ if(S.eventLuck() < 0.55) p.warned = true; else cheer([p], -0.2); }
               return p && p.warned ? `${f.who} has not been late since.` : `${f.who} is sulking.`; } },
      { label:"Let them go", hint:"You lose the talent tonight.",
        run(){ const p = personIn(f); if(p) letGo(p); return `${f.who} is gone. Nobody else was late that week.`; } }
    ]
  },
  {
    id:"manager", minDay:PEOPLE.leadDays, cooldown:90, safe:2, waits:true, area:"staff", place:"pass",
    when(S, d){
      if(managerOf()) return d && d.id ? { over:true } : null;
      if(d && d.id) return personIn(d) ? d : { over:`${d.who} left before you made them manager.` };
      const p = pickFrom(S, withTrait("loyal", PEOPLE.managerDays).concat(withTrait("steady", PEOPLE.managerDays), withTrait("mentor", PEOPLE.managerDays), hired().filter(p => (p.led || 0) >= LEAD.nights)));      // or has already shown it
      return p ? { id:p.id, who:p.name, to:+(p.wage * PEOPLE.managerRise).toFixed(2) } : null;
    },
    tell: f => ({ title:`${f.who} could be running this place day to day.`,
      body:"They already open up, close up, and know every supplier by name.", why:"A manager answers the routine questions, the way a careful manager would." }),
    choices: (S, f) => [
      { label:"Make them manager", hint:`$${f.to.toFixed(2)} an hour. Routine questions stop reaching you.`,
        run(){ const p = personIn(f); if(!p) return "They have gone."; G.managerId = p.id; p.wage = f.to; staffMoment(p, "was made manager"); cheer([p], 0.3); return `${f.who} is your manager.`; } },
      { label:"A bonus and your thanks", hint:"$150.", run(){ spend(150, "wages"); cheer(everyone().filter(p => p.id === f.id), 0.12); return `${f.who} got a bonus.`; } },
      { label:"Keep things as they are", hint:"No cost.", run(){ return "You will keep running it yourself."; } }
    ]
  },
  {
    id:"better-way", minDay:15, cooldown:45, safe:2, best:0, area:"staff", place:"pass",
    when(S){ const p = pickFrom(S, hired().filter(p => p.role === "cook" && workedDays(p) >= 15)); return p && !(G.tweakUntil > G.day) ? { id:p.id, who:p.name } : null; },
    tell: f => ({ title:`${f.who} thinks the pass is set up wrong.`, body:"\"Move the cold section and nobody crosses behind the oven.\"",
      why:"Fewer collisions means fewer plates cooked twice." }),
    choices: (S, f) => [
      { label:"Get it done properly", hint:`$120. Fewer mistakes for ${PEOPLE.tweakDays} days.`,
        run(){ spend(120, "repairs"); G.tweakUntil = G.day + PEOPLE.tweakDays; cheer(everyone().filter(p => p.id === f.id), 0.1); return `The pass runs ${f.who}'s way now.`; } },
      { label:"Move it yourselves after close", hint:"Free. A late night, and it might not hold.",
        run(){ cheer(hired(), -0.04); if(S.eventLuck() < 0.5){ G.tweakUntil = G.day + PEOPLE.tweakDays; return "It took until two in the morning, and it works."; }
               return "By Thursday everything had drifted back."; } },
      { label:"It is fine as it is", hint:"No cost.", run(){ return `${f.who} shrugged and got on with it.`; } }
    ]
  }
);
