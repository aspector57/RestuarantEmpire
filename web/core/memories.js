/* MEMORIES -- what the company keeps when everything else has changed. A page is written from things that really happened, on
   the day they happen, with the names as they were; selling the restaurant or renaming a guest later changes nothing on it,
   and nothing is ever made up about the past. A page does nothing for the restaurant: no money, no name, no morale.

     SIM.memories()      the pages, oldest first, and what to say when there are none

   Kept in G.memories, facts only; the words are here. Load after guests.js. No page code and no chance. */
"use strict";

/* `away` is for a night the player was not in the room. */
const MEMORY_WORDS = {
  empty:"The first page is yours to fill.",
  close:"A note went into the scrapbook.",
  "guest.return":{ title:"A face I knew", lines:{
    back:{ here:"{guest} came back. I knew the face before I knew the name.", away:"{guest} came back. We recognized the face this time." },
    regular:{ here:"I wrote “{guest}” on the check today without asking.", away:"We wrote “{guest}” on the check today without asking." } } }
};
const pages = () => G.memories || (G.memories = []);
const lineOf = (m, f) => MEMORY_WORDS[m.kind].lines[f.what][f.away ? "away" : "here"].replace("{guest}", f.guest);

/* Somebody has just eaten here. The first stranger to come back gets a page, and it is finished on the night that same
   person becomes a regular. If they stop coming first, it stays as it is and the next to come back starts another. */
function rememberReturn(p, present){
  if(isFamily(p) || p.before) return;
  const here = G.sites[G.active].id, all = pages().filter(m => m.kind === "guest.return"), page = all.find(m => m.site === here && m.who === p.id);
  const fact = what => ({ what, day:G.day, guest:p.name, away:!present });
  if(page){
    if(page.facts.length === 1 && wonRegular(p)) page.facts.push(fact("regular"));
    return;
  }
  const waiting = m => m.facts.length === 1 && G.sites.some(s => s.id === m.site && s.guests.some(g => g.id === m.who));
  if(p.visits !== 2 || all.some(m => m.facts.length > 1 || waiting(m))) return;
  pages().push({ kind:"guest.return", site:here, restaurant:G.sites[G.active].name, who:p.id, look:p.look || p.name, facts:[fact("back")] });
}
/* The line for the closing report, if something was written down that day. */
function memoryOf(day){
  for(const m of pages()) for(const f of m.facts) if(f.day === day) return `${lineOf(m, f)} ${MEMORY_WORDS.close}`;
  return null;
}
function memoryBook(){
  return { empty:MEMORY_WORDS.empty, pages:pages().filter(m => MEMORY_WORDS[m.kind]).map((m, i) => ({ id:m.kind + "/" + i, kind:m.kind, title:MEMORY_WORDS[m.kind].title, restaurant:m.restaurant,
    site:m.site, day:m.facts[0].day, guest:{ name:m.facts[m.facts.length - 1].guest, ...looksOf(m.look) }, lines:m.facts.map(f => ({ key:f.what, day:f.day, say:lineOf(m, f) })) })) };
}
