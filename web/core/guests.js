/* GUESTS -- people who remember (docs/interface.md, "Guests"). A known guest takes the place of a
   walk-in, so nobody is added to the street; what happens at their table decides whether they come
   back. Chance comes from a stream of its own per night (S.luck), so watched and skipped nights
   agree. No page code. */
"use strict";

const GUESTS = {
  most: 40,                         // remembered at one restaurant
  adopt: { delighted:0.06, content:0.02 },   // a happy stranger becomes a face
  adoptCelebration: 0.25,
  regularVisits: 4, regularLoyalty: 0.6,
  gone: 0.12,                       // loyalty below this and they stop coming
  shift: { delighted:0.12, content:0.06, disappointed:-0.08, upset:-0.18, turned_away:-0.02 },
  every: [10, 30],                  // days between visits, before loyalty
  visit: 0.001, friends: 8, friendsStanding: 0.005, friendsWord: 120, lost: 0.01,
  treatCost: 6, treatLift: 0.08,
  celebrating: 0.02,                // of walk-ins have a birthday; couples as likely an anniversary
  critic: { first:[45, 90], every:[90, 150], known:0.25, swing:0.25, most:0.05, delay:3, word:400 }
};

/* WHAT SORT OF PERSON, on top of the kind of party: it sets what they will spend, how hard they are to
   please, how freely they tip, how often they come, and what they might bring you later. */
const PERSONAS = {
  enthusiast:{ label:"food enthusiast", kinds:["RomanticCouple","Influencer","Local"], budget:1.25, picky:1.10, generosity:0.6, every:1.0, brings:"friend",
               jobs:["wine importer","pastry teacher","food photographer","retired chef"] },
  family:    { label:"family",          kinds:["Family"],                              budget:1.0,  picky:1.0,  generosity:0.4, every:1.0, brings:"party",
               jobs:["nurse","electrician","schoolteacher","bus driver"] },
  executive: { label:"business executive", kinds:["BusinessLuncher"],                  budget:1.35, picky:1.05, generosity:0.7, every:0.8, brings:"catering",
               jobs:["sales director","attorney","bank manager","architect"] },
  bargain:   { label:"bargain hunter",  kinds:["Local","Family"],                      budget:0.95, picky:1.0,  generosity:0.1, every:0.9, brings:"friend",
               jobs:["student","market trader","pensioner","delivery rider"] },
  tourist:   { label:"tourist",         kinds:["RomanticCouple","Family","Local"],     budget:1.2,  picky:0.9,  generosity:0.5, every:4.0, brings:null,
               jobs:["visiting from Lisbon","visiting from Ohio","visiting from Osaka","here for a conference"] },
  influencer:{ label:"influencer",      kinds:["Influencer"],                          budget:1.1,  picky:1.1,  generosity:0.2, every:1.3, brings:"friend",
               jobs:["video creator","lifestyle blogger","radio presenter"] },
  wealthy:   { label:"wealthy regular", kinds:["RomanticCouple","BusinessLuncher","Local"], budget:1.7, picky:1.15, generosity:0.9, every:0.8, brings:"catering",
               jobs:["property developer","surgeon","gallery owner","retired shipowner"] },
  neighbor:  { label:"neighbor",        kinds:["Local","BusinessLuncher","RomanticCouple"], budget:1.0, picky:1.0, generosity:0.4, every:0.8, brings:"party",
               jobs:["florist","barber","librarian","pharmacist"] }
};
const personaOf = p => PERSONAS[p.persona] || PERSONAS[p.kind === "Family" ? "family" : p.kind === "Influencer" ? "influencer" : "neighbor"];
const DIETS = { vegetarian:{ label:"vegetarian", avoids:r => !r.tags.includes("vegetarian") && r.cat !== "drink" },
                noseafood:{ label:"no seafood", avoids:r => r.tags.includes("seafood") } };
const canEat = (p, r) => !p.diet || !DIETS[p.diet].avoids(r);
/* Something worth remembering about them, newest first. */
function guestMoment(p, what){
  (p.moments || (p.moments = [])).unshift({ day:G.day, what });
  if(p.moments.length > 8) p.moments.pop();
}

/* ---------- people ---------- */
const moodOf = s => s >= 0.74 ? "delighted" : s >= 0.60 ? "content" : s >= 0.46 ? "disappointed" : "upset";
const isRegular = p => p.visits >= GUESTS.regularVisits && p.loyalty >= GUESTS.regularLoyalty;
const yearDay = d => ((d % 360) + 360) % 360;      // a year is four seasons of ninety days; it was 365 here once, so stored dates are read through this
const between = (luck, [lo, hi]) => lo + Math.floor(luck() * (hi - lo + 1));
function cookable(r){ return (G.stations[r.station] || []).length > 0; }
function dishFood(r){ return ratingFor(r).food * 5; }
function dishOf(id){ return RECIPES.find(x => x.id === id); }
function celebrating(p, day){
  return yearDay(day) === yearDay(p.birthday) ? "birthday" : p.anniversary != null && yearDay(p.anniversary) === yearDay(day) ? "anniversary" : null;
}
/* Days until their next birthday or anniversary. */
function daysToOccasion(p){
  const to = d => d == null ? Infinity : yearDay(d - yearDay(G.day));
  const b = to(p.birthday), a = to(p.anniversary);
  return b <= a ? { days:b, kind:"birthday" } : { days:a, kind:"anniversary" };
}

function newGuest(seen, luck){
  const roll = list => list[Math.floor(luck() * list.length)];
  const taken = new Set(G.guests.map(p => p.name));
  let name = roll(FIRST) + " " + roll(LAST);
  for(let i = 0; taken.has(name) && i < 20; i++) name = roll(FIRST) + " " + roll(LAST);
  if(seen.name && !taken.has(seen.name)) name = seen.name;      // the name they gave tonight
  if(taken.has(name)) return null;
  if(G.guests.length >= GUESTS.most){
    // Room for a newcomer only by forgetting somebody who came once and made no impression.
    const faded = G.guests.filter(p => p.visits <= 1 && !isFamily(p)).sort((a, b) => a.loyalty - b.loyalty)[0];
    if(!faded) return null;
    G.guests.splice(G.guests.indexOf(faded), 1);
  }
  const fav = seen.dish ? dishOf(seen.dish) : null;
  // Family parties are families; anybody else is one of the sorts that kind of table holds.
  const sorts = Object.keys(PERSONAS).filter(k => PERSONAS[k].kinds.includes(seen.kind));
  const persona = sorts.length ? roll(sorts) : "neighbor", sort = PERSONAS[persona];
  const every = Math.round(between(luck, GUESTS.every) * sort.every);
  // A vegetarian's favorite is never a steak: the diet has to fit what they just enjoyed.
  const diet = luck() < 0.18 ? roll(Object.keys(DIETS).filter(k => !fav || !DIETS[k].avoids(fav))) || null : null;
  const p = {
    persona, job:roll(sort.jobs), diet, server:null, servedBy: seen.server ? { [seen.server]:1 } : {},
    moments:[{ day:G.day, what: seen.occasion ? `first came for a ${seen.occasion.replace("_", " ")}` : "first came in" }],
    id: "g" + (G.guestSeq = (G.guestSeq || 0) + 1), name, kind: seen.kind, size: seen.size,
    taste: seen.taste || roll(TASTES), patience: seen.patience,
    picky: +((0.85 + luck() * 0.3) * sort.picky).toFixed(2),
    favorite: fav ? fav.id : null, tally: fav ? { [fav.id]:1 } : {},
    price: fav ? G.prices[fav.id] : null, food: fav ? dishFood(fav) : null,
    budget: +((fav ? G.prices[fav.id] : ARCHETYPES[seen.kind].ph) * (1.1 + luck() * 0.3) * sort.budget).toFixed(2),
    loyalty: seen.mood === "delighted" ? 0.45 : 0.35, visits: 1, since: G.day, every, next: G.day + every,
    birthday: seen.occasion === "birthday" ? yearDay(G.day) : yearDay(Math.floor(luck() * 365)),
    anniversary: seen.occasion === "anniversary" ? yearDay(G.day)
               : seen.kind === "RomanticCouple" ? Math.floor(luck() * 365) : null,
    history: [{ day:G.day, mood:seen.mood, dish:seen.dish, why:seen.why, occasion:seen.occasion }]
  };
  if(seen.look && seen.look !== p.name) p.look = seen.look;
  if(seen.named && p.name === seen.name) p.named = true;
  G.guests.push(p);
  return p;
}

/* FAMILY: three couples who were always going to come. They turn up in the first nights, come back every few
   days, and never give up on the place. They take a walk-in's seat and pay like anybody, but friends are company,
   not an advantage: they do nothing for the restaurant's name, its servers' spirits, or any goal that counts regulars.
   The 3D room knows them by id (`pairs` in people.bin). */
const FAMILY = [
  { id:"jess-aaron",    name:"Jess",  with:"Aaron",    taste:"classic", birthday:96,  anniversary:263 },
  { id:"mitch-patty",   name:"Mitch", with:"Patty",    taste:"rich",    birthday:187, anniversary:141 },
  { id:"zach-caroline", name:"Zach",  with:"Caroline", taste:"pizza",   birthday:318, anniversary:222 }
];
const isFamily = p => FAMILY.some(f => f.id === p.id);
const visitsHere = p => p.visits - (p.before || 0);              // visits since you took over, if it was somebody else's first
const wonRegular = p => isRegular(p) && !isFamily(p) && visitsHere(p) >= GUESTS.regularVisits;      // a regular the restaurant earned
const fullName = p => p.with ? `${p.name} and ${p.with}` : p.name;
/* Whoever of them is not in anybody's book yet goes into the first restaurant's. */
function inviteFamily(G){
  FAMILY.forEach((f, i) => {
    if(G.sites.some(s => (s.guests || []).some(p => p.id === f.id))) return;
    G.sites[0].guests.push({ ...f, persona:"neighbor", job:"friends from the start", diet:null, server:null, servedBy:{}, moments:[],
      kind:"RomanticCouple", size:2, patience:40, picky:0.9, favorite:null, tally:{}, price:null, food:null,
      budget:+(ARCHETYPES.RomanticCouple.ph * 1.5).toFixed(2), loyalty:0.6, visits:0, since:G.day, every:4, next:G.day + i, history:[] });
  });
  return G;
}

/* Names for walk-ins. Whoever comes back keeps theirs. */
const WOMEN = ("Priya Nell Iris Sofia Aoife Marta Nadia Lena Clara Mei Ada Amara Anika Beth Bianca Camille Carmen Celia Chloe Daphne Delia Edith Elena Eva Farah Fern " +
  "Gemma Greta Hana Helen Ines Ivy Joan June Kaya Keiko Lila Lucia Maeve Maya Mina Naomi Nora Olive Opal Paula Petra Rosa Ruth Selma Simone Tara Thea Uma Vera Willa Yara Zelda").split(" ");
const MEN = ("Marco Tomas Kwame Yusuf Elias Bruno Hugo Otto Abel Adrian Amir Andre Arlo Basil Caleb Cedric Cyrus Darius Desmond Diego Edgar Emil Enzo Ezra Felix Finn " +
  "Gus Hank Idris Ivan Jamal Jonah Jude Kai Kenji Leo Lars Luca Malik Miles Nico Nolan Omar Oscar Pablo Quentin Rafael Rohan Silas Stefan Theo Tobias Umar Victor Wes Xavier Yann Zane").split(" ");
const SURNAMES = LAST.concat(("Abbott Adeyemi Aoki Barnes Becker Bellamy Bianchi Brandt Castillo Chandra Chen Cortez Dalton Diallo Eriksen Farrow Fontaine Garza Gupta Haddad Hale Hoang Ibarra " +
  "Ivanov Jimenez Kaplan Kim Kowalski Lamb Larsen Levy Mbeki Mercer Monroe Nakamura Navarro Nguyen Ortiz Osborne Park Patel Quinn Ramos Reyes Romano Santos Sato Schultz Shah Silva Sokolov Tanaka Torres Usman Vance Vega Walsh Weiss Yamada Zhou").split(" "));
/* What somebody looks like hangs on the name they first gave, so it never changes, whatever they are called later. */
function looksOf(key){
  const first = key.split(" ")[0];
  return { key, body:WOMEN.includes(first) ? "woman" : MEN.includes(first) ? "man" : null };
}
/* Call somebody what you like. Returns why not, or nothing. */
function renameGuest({ id, party, name }){
  name = String(name || "").replace(/[<>&"]/g, "").replace(/\s+/g, " ").trim().slice(0, 30);
  if(!name) return "They need a name.";
  const S = LIVE && LIVE.S.site === G.active ? LIVE.S : null, came = S && party != null ? (S.told || []).find(e => e.type === "arrived" && e.party === party) : null;
  const p = (G.guests || []).find(x => x.id === (id || (came && came.known && came.known.id)));
  if(!p && !came) return "They are not here any more.";
  if(p && isFamily(p)) return "Friends keep their own names.";
  if(p && p.name === name || !p && S.names && S.names[party] === name) return;
  if(G.guests.some(x => x !== p && x.name === name)) return "Somebody else here is called that.";
  if(p){ p.look = p.look || p.name; p.name = name; p.named = true; }
  const here = came ? party : S && p && ((S.told || []).find(e => e.type === "arrived" && e.known && e.known.id === p.id) || {}).party;
  if(here != null && S){
    (S.names = S.names || {})[here] = name;
    emit(S, S.m, "renamed", { party:here, name });
    drainEvents(S, S.m);
  }
}

/* Everybody has a name, also the first time. It comes from the night and the table and uses up no luck, so it
   changes nothing that happens; whoever comes back keeps it. */
function strangerName(S, party){
  const luck = rng(nightSeed(G.seed ^ 0x1f83d9ab, S.site || 0, G.day * 512 + party)), taken = new Set(G.guests.map(p => p.name));
  for(let i = 0; i < 5; i++) luck();
  for(let i = 0; ; i++){
    const name = [...WOMEN, ...MEN][Math.floor(luck() * (WOMEN.length + MEN.length))] + " " + SURNAMES[Math.floor(luck() * SURNAMES.length)];
    if(!taken.has(name) || i > 40) return name;
  }
}
/* What the house knows about whoever just walked in, for a card on the screen. */
function profileOf(p, kind, size){
  if(!p) return { sort:kind === "RomanticCouple" && size !== 2 ? size === 1 ? "on their own" : "table of friends" : ARCHETYPES[kind].label, job:null, visits:0, favorite:null, diet:null, server:null, next:null };
  const o = daysToOccasion(p), fav = p.favorite && dishOf(p.favorite);
  return { named:!!p.named, friend:isFamily(p), sort:isFamily(p) ? "couple" : personaOf(p).label, job:p.job || null, visits:p.visits, favorite:fav ? fav.name : null, diet:p.diet ? DIETS[p.diet].label : null,
           server:(G.servers.find(x => x.id === p.server) || {}).name || null, next:o.days <= 30 ? o : null };
}

/* ---------- a night ---------- */
const KIND_HOURS = { BusinessLuncher:["lunch","dinner"], RomanticCouple:["dinner"], Influencer:["dinner","latenight"],
                     Family:["dinner","lunch"], Local:["breakfast","lunch","dinner","latenight"] };

/* Who means to come tonight, and from what minute. */
function guestsExpected(S){
  const out = [];
  for(const p of G.guests || []){
    const occasion = celebrating(p, G.day);
    if(p.next > G.day && !(occasion && S.luck() < 0.4 + p.loyalty)) continue;
    const likes = KIND_HOURS[p.kind] || [];
    const suits = G.windows.filter(w => likes.includes(daypartAt(w.from)));
    const list = suits.length ? suits : G.windows;
    if(!list.length) continue;
    const w = list[Math.floor(S.luck() * list.length)];
    out.push({ id:p.id, at: (w.from * 60 + Math.floor(S.luck() * serviceHours(w) * 45)) % 1440 });
  }
  return out;
}

/* Who this walk-in is: a face we know, a critic, somebody celebrating, or nobody in particular. */
function guestArriving(S, m, forced, dp){
  if(forced){                                 // somebody you know, bringing people with them
    const p = S.bringing && S.bringing.guest;
    return p ? { guest:p, occasion:celebrating(p, G.day), kind:p.kind, patience:p.patience, taste:p.taste,
                 sensitivity: ARCHETYPES[p.kind].sens * p.picky * (1 - p.loyalty * 0.25) } : { occasion:null };
  }
  if(!S.luck) return { occasion:null };
  const i = S.expected.findIndex(e => e.at <= m);
  if(i >= 0){
    const p = G.guests.find(x => x.id === S.expected[i].id);
    S.expected.splice(i, 1);
    if(p){
      const occasion = celebrating(p, G.day)
        || (dp === "dinner" && p.kind === "RomanticCouple" ? "date_night" : null)
        || (dp === "dinner" && p.kind === "BusinessLuncher" ? "business_dinner" : null);
      return { guest:p, occasion, kind:p.kind, patience:p.patience, taste:p.taste,
               size: p.size + (occasion === "birthday" && !isFamily(p) ? 2 : 0),
               sensitivity: ARCHETYPES[p.kind].sens * p.picky * (1 - p.loyalty * 0.25) };
    }
  }
  const critic = G.critic || (G.critic = { next: G.day + between(S.luck, GUESTS.critic.first) });
  if(G.day >= critic.next && !S.criticSeen && !critic.review && awareness() >= GUESTS.critic.known){
    S.criticSeen = true;
    return { critic:true, occasion:"critic", kind:"Influencer", size:2, sensitivity:1.1 };
  }
  return { occasion:null, roll:S.luck() };
}

/* The label on a stranger's table, once we know what sort of party it is. */
function occasionFor(who, kind, dp){
  if(who.occasion || who.roll == null) return who.occasion || null;
  if(who.roll < GUESTS.celebrating) return "birthday";
  if(kind === "RomanticCouple" && who.roll < GUESTS.celebrating * 2) return "anniversary";
  if(dp === "dinner" && kind === "RomanticCouple") return "date_night";
  if(dp === "dinner" && who.roll > 0.94 && (G.site.id === "business-district" || G.site.id === "city-center"))
    return "business_dinner";
  return null;
}
const ARRIVING_MOOD = { birthday:"festive", anniversary:"festive", date_night:"romantic",
                        business_dinner:"businesslike", critic:"watchful" };
const CELEBRATIONS = new Set(["birthday", "anniversary"]);

/* What a known guest will order first, and anything about it they will remember. */
function guestOrder(p, options){
  if(p.diet && !options.some(r => r.cat !== "drink" && canEat(p, r)))
    return { dish:null, gripe:`"There is nothing here I can eat."` };
  if(!p.favorite) return { dish:null, gripe:null };
  const r = dishOf(p.favorite);
  if(!options.includes(r)) return { dish:null, gripe: guestComplaint(p) };
  if(G.prices[r.id] > p.budget) return { dish:null, gripe: guestComplaint(p) || `"The ${r.name} is more than I will pay."` };
  return { dish:r, gripe: guestComplaint(p) };
}

/* What would disappoint them about their favorite tonight, in their words, or null. */
function guestComplaint(p){
  if(!p.favorite) return null;
  const r = dishOf(p.favorite);
  if(!G.onMenu.has(r.id) || !cookable(r)) return `"Where has the ${r.name} gone?"`;
  if(G.prices[r.id] > p.budget)
    return `"The ${r.name} was $${p.price.toFixed(2)} when I started coming. It is $${G.prices[r.id].toFixed(2)} now."`;
  if(dishFood(r) < p.food - 0.75) return `"The ${r.name} is not what it was."`;
  return null;
}

/* Close of business: everyone remembers their evening, and the critic files. */
function guestsAfterService(S){
  if(!S.luck) return;
  for(const seen of S.visits){
    const called = S.names && S.names[seen.party];
    if(called){ seen.look = seen.look || seen.name; seen.name = called; seen.named = true; }
    if(seen.critic){ criticVisited(seen, S.luck); continue; }
    if(seen.id){ rememberVisit(seen, S.luck, S.present); continue; }
    if(seen.met || G.guests.length >= GUESTS.most || !seen.dish) continue;
    const chance = (GUESTS.adopt[seen.mood] || 0) && CELEBRATIONS.has(seen.occasion)
                 ? GUESTS.adoptCelebration : (GUESTS.adopt[seen.mood] || 0) * habitAdopt();
    if(S.luck() < chance) newGuest(seen, S.luck);
  }
  criticPublishes();
  announceOccasions();
  secondChance();
}
/* People who gave up on you hear when you get better. Once. */
function secondChance(){
  const p = (G.past || []).find(p => G.day - p.left.day >= 60 && G.rep.standing >= p.left.standing + 0.08);
  if(!p || G.guests.length >= GUESTS.most) return;
  G.past = G.past.filter(x => x !== p);
  p.loyalty = 0.35; p.next = G.day + 2; delete p.left;
  G.guests.push(p); guestMoment(p, "stopped coming, and gave you another chance");
  say("good", `${siteLabel()}${p.name} has heard things are better, and is giving you another chance.`);
}

function rememberVisit(seen, luck, present){
  const p = G.guests.find(x => x.id === seen.id);
  if(!p) return;
  const was = isRegular(p);
  const mood = seen.mood;
  const why = seen.why || null;
  let shift = GUESTS.shift[mood === "turned_away" ? "turned_away" : mood];
  if(seen.gripe) shift -= 0.08;
  if(shift > 0) shift *= comesWith("warmth");
  if(CELEBRATIONS.has(seen.occasion)) shift *= 1.5;      // an evening that mattered counts for more
  // The server they ask for: missed when gone, and pleased to be remembered when they are not.
  const theirs = p.server && G.servers.find(x => x.id === p.server);
  if(p.server && !theirs){
    if(isRegular(p)){ shift -= 0.06; guestMoment(p, "missed the server who used to look after them"); }
    p.server = null;
  } else if(theirs && mood === "delighted" && !isFamily(p)){
    theirs.morale = clamp01((theirs.morale == null ? 0.8 : theirs.morale) + 0.01 + 0.03 * personaOf(p).generosity);
  }
  if(CELEBRATIONS.has(seen.occasion) && mood !== "turned_away") guestMoment(p, `had their ${seen.occasion} here and was ${mood}`);
  p.loyalty = +Math.max(isFamily(p) ? 0.5 : 0, clamp01(p.loyalty + shift)).toFixed(3);
  p.history.unshift({ day:G.day, mood, dish:seen.dish || null, why:seen.gripe || why, occasion:seen.occasion || null });
  if(p.history.length > 6) p.history.pop();
  p.next = G.day + Math.max(2, Math.round(p.every * (1.6 - p.loyalty) * (styleOf().back || 1) * comesWith("back")));
  // Somebody who has come for years and found no table tries again tomorrow. Mrs. Okafor's first scene was missed for good in one Heir game of nine.
  if(mood === "turned_away" && p.before != null && seen.why === TURNED_AWAY.no_table) p.next = G.day + 1;

  if(mood !== "turned_away"){
    p.visits++;
    // Whoever has looked after them well most often is the one they ask for.
    if(seen.server && (mood === "delighted" || mood === "content")){
      p.servedBy = p.servedBy || {}; p.servedBy[seen.server] = (p.servedBy[seen.server] || 0) + 1;
      const best = Object.keys(p.servedBy).filter(id => G.servers.some(x => x.id === id)).sort((a, b) => p.servedBy[b] - p.servedBy[a])[0];
      if(best && p.servedBy[best] >= 2 && p.servedBy[best] > ((p.server && p.servedBy[p.server]) || 0)) p.server = best;
    }
    if(seen.dish && (mood === "delighted" || mood === "content")){
      p.tally[seen.dish] = (p.tally[seen.dish] || 0) + 1;
      const best = Object.keys(p.tally).sort((a, b) => p.tally[b] - p.tally[a])[0];
      if(best !== p.favorite && p.tally[best] > (p.tally[p.favorite] || 0)){
        const r = dishOf(best);
        p.favorite = best; p.price = G.prices[best]; p.food = dishFood(r);
        p.budget = +Math.max(p.budget, G.prices[best] * 1.15).toFixed(2);
      }
    }
  }

  if(mood !== "turned_away") rememberReturn(p, present);
  if(p.loyalty < GUESTS.gone){
    G.guests.splice(G.guests.indexOf(p), 1);
    if(p.visits >= GUESTS.regularVisits){
      p.left = { day:G.day, standing:G.rep.standing, why:seen.gripe || why };
      G.past = [p].concat(G.past || []).slice(0, 8);
      G.rep.standing = Math.max(0, G.rep.standing - GUESTS.lost);
      say("bad", `${siteLabel()}${p.name} has stopped coming, and is telling people why: ${seen.gripe || why || '"It is not worth it."'}`);
    }
    return;
  }
  if(seen.gripe && was) say("warn", `${siteLabel()}${p.name}, a regular: ${seen.gripe}`);
  if(!was && isRegular(p)) guestMoment(p, "became a regular");
  if(seen.gripe && was) guestMoment(p, `complained: ${seen.gripe}`);
  if(!was && isRegular(p))
    say("good", `${siteLabel()}${p.name} has become a regular${p.favorite ? `. They come for the ${dishOf(p.favorite).name}` : ""}.`);
  if(was && !isFamily(p) && (mood === "delighted" || mood === "content") && !seen.gripe){
    G.rep.standing = Math.min(1, G.rep.standing + GUESTS.visit);
    if(p.visits % GUESTS.friends === 0){
      G.rep.standing = Math.min(1, G.rep.standing + GUESTS.friendsStanding);
      G.rep.word = (G.rep.word == null ? G.rep.meals : G.rep.word) + GUESTS.friendsWord;
      say("good", `${siteLabel()}${p.name} brought friends.`);
    }
  }
}

function criticVisited(seen, luck){
  const c = GUESTS.critic;
  if(seen.mood === "turned_away"){ G.critic = { next: G.day + 30 }; return; }
  G.critic = { next: G.day + between(luck, c.every),
               review: { due: G.day + c.delay, score: seen.score, dish: seen.dish, why: seen.why || null } };
}
function criticPublishes(){
  const review = G.critic && G.critic.review;
  if(!review || G.day < review.due) return;
  const c = GUESTS.critic;
  const swing = Math.max(-c.most, Math.min(c.most, (review.score - 0.62) * c.swing));
  G.rep.standing = clamp01(G.rep.standing + swing);
  const good = review.score >= 0.68, bad = review.score < 0.55;
  if(good) G.rep.word = (G.rep.word == null ? G.rep.meals : G.rep.word) + c.word;
  const dish = review.dish ? dishOf(review.dish).name : "the food";
  say(bad ? "bad" : "good", `${siteLabel()}A food critic ate here, and has written it up: ` +
      (good ? `"Go for the ${dish}."` : bad ? `"${review.why || "I would not hurry back."}"` : `"Decent. The ${dish} was fine."`));
  G.critic = { next: G.critic.next };
}

function announceOccasions(){
  for(const p of G.guests){
    if(!isRegular(p)) continue;
    const o = daysToOccasion(p);
    if(o.days === 1) say("", `${siteLabel()}Tomorrow is ${p.name}'s ${o.kind}.` + (G.treats ? "" : " Nothing is planned."));
  }
}

/* ---------- for the Advisor and the screens ---------- */
function guestAtRisk(){
  for(const p of G.guests || []){
    if(!isRegular(p) && !(p.visits >= GUESTS.regularVisits)) continue;
    const gripe = guestComplaint(p);
    if(!gripe) continue;
    const r = dishOf(p.favorite), acts = [];
    if(changedLately(r.id) || (G.onMenu.has(r.id) && changedLately("__card"))) continue;      // not to undo this month what was decided this month
    if(!G.onMenu.has(r.id) && cookable(r))
      acts.push({ label:`Put the ${r.name} back`, fn:() => { putOnCard(r.id, `put back for ${p.name}`); return true; } });
    else if(G.onMenu.has(r.id) && G.prices[r.id] > p.budget){
      const to = Math.floor(p.budget * 100) / 100;               // down, so it clears the line
      acts.push({ label:`Price it at $${to.toFixed(2)}`, fn:() => { G.prices[r.id] = to; noteDecision(r.id, `brought down to $${to.toFixed(2)} for ${p.name}`); return true; } });
    }
    return { name:p.name, gripe, days:Math.max(0, p.next - G.day), acts };
  }
  return null;
}

/* Everything known about the guests here, ready to show. */
function guestBook(){
  return (G.guests || []).map(p => ({
    persona:p.persona || null, sort:personaOf(p).label, job:p.job || null, generosity:personaOf(p).generosity,
    diet:p.diet ? DIETS[p.diet].label : null, server:(G.servers.find(x => x.id === p.server) || {}).name || null,
    moments:p.moments || [],
    id:p.id, friend:isFamily(p), name:fullName(p), kind:p.kind, size:p.size, visits:p.visits, loyalty:p.loyalty, regular:isRegular(p),
    favorite:p.favorite, budget:p.budget, patience:p.patience, taste:p.taste,
    mood:p.history[0] ? p.history[0].mood : null, why:p.history[0] ? p.history[0].why : null,
    expected:Math.max(0, p.next - G.day), occasion:daysToOccasion(p), history:p.history
  })).sort((a, b) => (b.regular - a.regular) || (b.visits - a.visits));
}

/* Saves from before guests had a memory kept a short list of regulars. */
function adoptOldRegulars(site){
  if(!site.regulars) return;
  site.guests = (site.guests || []).concat(site.regulars.map((p, i) => ({
    id:"g-old" + i + "-" + site.id, name:p.name, kind:"Local", size:2, taste:"classic", patience:30, picky:1,
    favorite:p.dish, tally:{ [p.dish]:p.visits || 1 }, price:p.price, food:p.food, budget:+(p.price * 1.2).toFixed(2),
    loyalty:0.65, visits:Math.max(GUESTS.regularVisits, p.visits), since:p.since, every:p.every, next:p.next,
    birthday:yearDay(p.since * 37), anniversary:null, history:[]
  })));
  delete site.regulars;
}
