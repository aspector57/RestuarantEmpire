/* THE CALENDAR -- what is already on its way, and the day it comes. Nothing is decided here: every line is read from the thing
   it is about at the moment it is asked for, so there is nothing to save and nothing that can disagree. What the player could
   not know (a street that has not announced its plans, a surprise guest) is left out.

     SIM.calendar()      { day, year, season, seasonDay, next:{season, days}, dates:[{day, days, kind, title, say, site}] }

   Load last of the rules. No page code and no chance. */
"use strict";

const YEAR = 360, CALENDAR_AHEAD = 120;
const SEASON_SAYS = { spring:"Spring begins", summer:"Summer begins", fall:"Fall begins", winter:"Winter begins" };

function calendarBook(){
  const out = [], put = (day, kind, title, say, site) => { if(day >= G.day && day - G.day <= CALENDAR_AHEAD) out.push({ day, days:day - G.day, kind, title, say:say || null, site:site || null }); };
  const into = (((G.day - 1) % YEAR) + YEAR) % YEAR, turn = G.day + 90 - into % 90;
  put(turn, "season", SEASON_SAYS[seasonOf(turn)]); put(turn + 90, "season", SEASON_SAYS[seasonOf(turn + 90)]);

  for(const c of COMPETITIONS){
    if(!compUnlocked(c)) continue;
    const on = compNextOn(c), entry = G.comps.entry && G.comps.entry.tier === c.id ? G.comps.entry : null;
    if(entry) put(entry.on, "competition", c.name, `You have entered your ${(dishOf(entry.dishId) || { name:"dish" }).name}.`);
    else {
      put(on, "competition", c.name, on - G.day <= ENTRY_WINDOW ? `Entries are open. ${formatMoney(c.fee)} to enter.` : `${formatMoney(c.fee)} to enter.`);
      if(on - G.day > ENTRY_WINDOW) put(on - ENTRY_WINDOW, "competition", `Entries open for ${c.name}`);
    }
  }
  const owed = taxOwed();
  put(taxDay(), "money", "Taxes due", owed > 0 ? `${formatMoney(owed)} so far.` : "Nothing owed so far.");
  put((Math.floor(G.day / 30) + 1) * 30, "money", "Rent and monthly bills");
  if(G.loan) put(G.loan.dueOn, "money", "The bank loan is due", `${formatMoney(G.loan.owed)} left to pay.`);

  for(let i = 0; i < G.sites.length; i++) withSite(i, () => {
    const s = G.sites[i], where = G.sites.length > 1 ? s.name || s.site.name : null;
    if((s.opensOn || 0) > G.day) put(s.opensOn, "restaurant", `${s.name || s.site.name} opens`, "The team is training.");
    for(const t of G.threads || []){
      const e = t.state !== "asking" && eventById(t.id), what = e && e.ahead && e.ahead(t.data, t.due - G.day);
      if(what) put(t.due, "promise", what, null, where);
    }
    for(const p of G.guests) if(isRegular(p)){ const o = daysToOccasion(p); if(o.days <= 14) put(G.day + o.days, "guest", `${p.name}’s ${o.kind}`, null, where); }
  });
  for(const c of streetBook()) if(c.state === "coming") put(G.day + c.days, "street", `${c.where}: ${c.name}`, c.says);

  const order = ["restaurant", "competition", "money", "promise", "street", "guest", "season"];
  out.sort((a, b) => a.day - b.day || order.indexOf(a.kind) - order.indexOf(b.kind));
  const seen = new Set();
  return { day:G.day, year:Math.floor(Math.max(0, G.day - 1) / YEAR) + 1, season:seasonOf(Math.max(1, G.day)), seasonDay:into % 90 + 1, next:{ season:seasonOf(turn), days:turn - G.day },
           dates:out.filter(x => { const k = x.day + x.title + x.site; return !seen.has(k) && seen.add(k); }) };
}
