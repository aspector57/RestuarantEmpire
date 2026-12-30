/* REGULARS -- a few guests who come back for one dish, and notice what you do to it (docs/narrative.md).
   Per restaurant (G.regulars), on their own stream (G.randRegulars) so nothing else reshuffles.
   Company days and watched nights both go through advance(), which calls regularsDay(). No page code. */
"use strict";

const REGULARS = {
  most: 4,               // at one restaurant
  standing: 0.55,        // nobody adopts a place people think little of
  chance: 0.04,          // a day, when there is room for another
  every: [5, 12],        // days between visits
  dearer: 1.2,           // over what it cost when they started
  worse: 0.75,           // stars off the food
  patience: 2,           // bad visits in a row
  visit: 0.002, friends: 5, friendsStanding: 0.008, friendsWord: 150,
  lost: 0.02
};

function cookable(r){ return (G.stations[r.station] || []).length > 0; }
function dishFood(r){ return ratingFor(r).food * 5; }

function newRegular(){
  const roll = list => list[Math.floor(G.randRegulars() * list.length)];
  // A dish that is on the card, can be cooked, is not a drink, and that nobody has claimed.
  const taken = new Set(G.regulars.map(p => p.dish));
  const choices = RECIPES.filter(r => G.onMenu.has(r.id) && cookable(r) && !r.licence && !taken.has(r.id));
  if(!choices.length) return;
  const r = roll(choices);
  const [lo, hi] = REGULARS.every;
  const every = lo + Math.floor(G.randRegulars() * (hi - lo + 1));
  const person = { name: roll(FIRST) + " " + roll(LAST), dish: r.id, price: G.prices[r.id], food: dishFood(r),
                   every, next: G.day + every, since: G.day, visits: 0, strikes: 0 };
  G.regulars.push(person);
  say("good", `${siteLabel()}${person.name} has become a regular. They come for the ${r.name}.`);
}

/* What would disappoint them tonight, in their words, or null. */
function regularComplaint(p){
  const r = RECIPES.find(x => x.id === p.dish);
  if(!G.onMenu.has(p.dish) || !cookable(r)) return `"Where has the ${r.name} gone?"`;
  if(G.prices[p.dish] > p.price * REGULARS.dearer)
    return `"The ${r.name} was $${p.price.toFixed(2)} when I started coming. It is $${G.prices[p.dish].toFixed(2)} now."`;
  if(dishFood(r) < p.food - REGULARS.worse) return `"The ${r.name} is not what it was."`;
  return null;
}

/* For the Advisor: the next regular who is one bad visit from leaving, with the fix if it is one click. */
function regularAtRisk(){
  for(const p of G.regulars || []){
    const gripe = p.strikes ? regularComplaint(p) : null;
    if(!gripe) continue;
    const r = RECIPES.find(x => x.id === p.dish), acts = [];
    if(!G.onMenu.has(p.dish) && cookable(r))
      acts.push({ label:`Put the ${r.name} back`, fn:() => { G.onMenu.add(p.dish); didThat(`Put the ${r.name} back for ${p.name}.`); return true; } });
    else if(G.onMenu.has(p.dish) && G.prices[p.dish] > p.price * REGULARS.dearer){
      const to = Math.floor(p.price * REGULARS.dearer * 100) / 100;       // down, so it clears the line
      acts.push({ label:`Price it at $${to.toFixed(2)}`, fn:() => { G.prices[p.dish] = to; didThat(`Brought the ${r.name} down to $${to.toFixed(2)} for ${p.name}.`); return true; } });
    }
    return { name:p.name, gripe, days:Math.max(0, p.next - G.day), acts };
  }
  return null;
}

function regularsDay(d){
  if(!d || !d.covers) return;                 // nobody visits a closed door
  G.regulars = G.regulars || [];
  for(const p of G.regulars.slice()){
    if(G.day < p.next) continue;
    p.next = G.day + p.every;
    const gripe = regularComplaint(p);
    if(!gripe){
      p.strikes = 0; p.visits++;
      G.rep.standing = Math.min(1, G.rep.standing + REGULARS.visit);
      if(p.visits % REGULARS.friends === 0){
        G.rep.standing = Math.min(1, G.rep.standing + REGULARS.friendsStanding);
        G.rep.wordOfMouth = (G.rep.wordOfMouth || 0) + REGULARS.friendsWord;
        say("good", `${siteLabel()}${p.name} brought friends.`);
      }
      continue;
    }
    p.strikes++;
    if(p.strikes < REGULARS.patience){
      say("warn", `${siteLabel()}${p.name}, a regular: ${gripe}`);
      continue;
    }
    G.regulars.splice(G.regulars.indexOf(p), 1);
    G.rep.standing = Math.max(0, G.rep.standing - REGULARS.lost);
    say("bad", `${siteLabel()}${p.name} has stopped coming, and is telling people why: ${gripe}`);
  }
  if(G.regulars.length < REGULARS.most && G.rep.standing >= REGULARS.standing &&
     G.randRegulars() < REGULARS.chance) newRegular();
}
