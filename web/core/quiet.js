/* QUIET MOMENTS -- small things worth seeing that ask for nothing. Each is written down only when it has really happened: the
   candle was carried, the regular did order the usual. Somebody in the room sees it as it happens; a restaurant the player was
   not in tells them at closing, and the company's best one of the day is the one told. No money, no morale, no button.

     SIM.quiet()     what has just been seen in the room tonight, for the screen to show once

   Kept in G.quiet, facts only; the words are here and in docs/first-month.md. Load after people.js. No page code, no chance. */
"use strict";

const QUIET = { rest:9, keep:24 };                           // the same kind of moment is not told again for nine days
const QUIET_WORDS = {
  quiet_yes:{ rank:8, here:"The server turns away, smiling, and gives them another minute.", away:"At {site}, two people got engaged. The next table never knew." },
  hundred:{ rank:7, here:"A tiny “100” goes in the margin of the check. Service goes on.", away:"The hundredth guest ate at {site}. Nobody told them." },
  off_menu:{ rank:6, here:"“There it is.” The guest puts down the fork for a second.", away:"At {site}, the kitchen brought back a dish a guest thought they’d never taste again." },
  chef:{ rank:5, here:"“That one’s yours.” {cook} smooths the ticket flat.", away:"At {site}, {cook} kept the first ticket for {dish}." },
  friend:{ rank:4, here:"{guest} slides the menu across the table. “Start here.”", away:"{guest} brought a friend to {site} and took care of the recommendations." },
  candle:{ rank:3, here:"The server shields the flame with one hand. “Make it a good one.”", away:"At {site}, the candle made it all the way from the kitchen." },
  old_order:{ rank:2, here:"“Same again?” {guest} nods before the menu touches the table.", away:"At {site}, {guest} ordered the usual with a nod." }
};
const quietSay = (q, away) => QUIET_WORDS[q.kind][away ? "away" : "here"].replace("{site}", q.restaurant).replace("{guest}", q.guest || "").replace("{cook}", q.cook || "").replace("{dish}", q.dish || "");

function noticed(S, kind, facts){
  const all = G.quiet || (G.quiet = []), site = G.sites[G.active];
  if(all.some(q => q.day === G.day && q.site === site.id) || all.some(q => q.kind === kind && G.day - q.day < QUIET.rest)) return;
  all.push({ kind, day:G.day, site:site.id, restaurant:site.name || G.site.name, seen:!!S.present, ...facts });
  if(all.length > QUIET.keep) all.shift();
}
/* A plate has reached somebody who stayed for it. Called the same way whether anybody is watching or not. */
function quietPlate(S, party, dish, who, at, ordered){
  if(S.hundred == null){                                     // the count is of people this company has fed itself
    const before = G.sites.reduce((a, s) => a + s.metrics.reduce((n, m) => n + m.covers, 0), 0);
    S.hundred = before < 100 ? 100 - before : 0;
  }
  if(S.hundred && S.d.covers === S.hundred) noticed(S, "hundred", { party, at });
  const cook = G.cooks.find(p => p.ownDish === dish.id && !p.firstTicket && !(G.chefIsYou && p === G.cooks[0]));
  if(cook){ cook.firstTicket = true; noticed(S, "chef", { party, at, cook:cook.name, dish:dish.name }); }
  if(who && !isFamily(who) && wonRegular(who) && who.favorite === dish.id && (who.tally[dish.id] || 0) >= 3) noticed(S, "old_order", { party, at:ordered, guest:who.name });
}
/* The one worth telling about a day that is over, or null. */
function quietOf(day, notSite){
  const q = (G.quiet || []).filter(q => q.day === day && !(notSite && q.site === notSite && q.seen)).sort((a, b) => QUIET_WORDS[b.kind].rank - QUIET_WORDS[a.kind].rank)[0];
  return q ? quietSay(q, true) : null;
}
function quietNow(){
  const here = G.sites[G.active].id, q = LIVE && (G.quiet || []).find(q => q.day === G.day && q.site === here);
  return q && q.at <= LIVE.S.m ? { uid:q.day + q.kind, kind:q.kind, say:quietSay(q), table:(((LIVE.S.parties || []).find(p => p.party === q.party) || {}).tables || [])[0] || null } : null;
}
