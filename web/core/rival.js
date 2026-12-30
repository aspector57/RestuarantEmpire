/* THE RIVAL -- one person who stays for the whole game (docs/rival.md). Stage one: who they are, how
   they arrive, what they think of you, competitions and staff offers. No page code.
   Company-level (G.rival), drawn from its own stream (G.randRival) so nothing else reshuffles. */
"use strict";

const RIVAL = {
  latest: 180,            // they turn up by this day whatever happens
  answer: 10,             // days to answer the arrival
  hello: 150, helloRegard: 15,
  openBesideThem: -25,
  drift: 2,               // regard moves back toward neutral by this much a month
  court: { hostile: 0.25, wary: 0.12 },     // monthly chance they come for your best cook
  bite: 0.10, biteShared: 0.12              // footfall they take, more when your cards overlap
};

function regardWord(v){
  return v <= -40 ? "hostile" : v < -10 ? "wary" : v <= 10 ? "neutral" : v < 40 ? "friendly" : "close";
}
function rivalFirst(){ return G.rival.name.split(" ")[0]; }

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
              standing: 0.45 + G.randRival() * 0.2, regard: 0, since: G.day,
              hello: G.day + RIVAL.answer, told: false };
  say("warn", `${G.rival.name} has opened a ${concept.name.toLowerCase()} place on ${G.site.name}. ` +
      (why === "street" ? "They came because you have been turning people away."
       : why === "competition" ? "They are on the same competition circuit as you."
       : "The street has been noticed."));
}

/* Their share of the footfall on their street. Your standing defends it; a shared card costs more. */
function namedRivalShare(){
  if(!G.rival || G.site.id !== G.rival.site) return 1;
  const theirs = CONCEPTS.find(c => c.id === G.rival.concept).card;
  const shared = theirs.filter(id => G.onMenu.has(id)).length / theirs.length;
  const defence = 0.55 + G.rep.standing * 0.45;
  return 1 - (RIVAL.bite + RIVAL.biteShared * shared) * (1 - defence * 0.75) * (0.6 + G.rival.standing * 0.8);
}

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

/* Once a month, for the company. */
function rivalMonth(){
  if(!G.rival){
    if(G.day >= RIVAL.latest) rivalArrives("time");
    return;
  }
  const r = G.rival;
  r.standing = Math.max(0.2, Math.min(1, r.standing + (G.randRival() - 0.47) * 0.04));
  if(r.regard) moveRegard(r.regard > 0 ? -Math.min(RIVAL.drift, r.regard) : Math.min(RIVAL.drift, -r.regard));

  const chance = RIVAL.court[regardWord(r.regard)];
  if(!chance || G.randRival() >= chance) return;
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
  if(G.rival && person.offer && person.offer.from === G.rival.name)
    G.rival.standing = Math.min(1, G.rival.standing + 0.05 * person.skill);
}

/* Their plate at a competition, or null when the tier is far above or below them. */
function rivalPlate(c){
  if(!G.rival) return null;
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
