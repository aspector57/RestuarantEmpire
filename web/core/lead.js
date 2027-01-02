/* SECOND-IN-COMMAND -- somebody you trust with the keys.

   A lead      the site's `leadId`. Offered after a couple of months, or chosen on the Staff page. They can run a night without you
               (`ledOn` is that day): you are not in the kitchen, they answer what comes up, and how well depends on who they are and
               how many nights they have run. What only an owner can settle waits on the desk. Five nights and they can be manager.
   The keys    opening another restaurant asks where the lead should be: at home, at the new place for a fortnight, or training
               everybody there for a week before it opens. Two weeks later you hear what both restaurants really did.

   Load after people.js. No page code; chance only where a question already has it (S.eventLuck). */
"use strict";

const LEAD = { from:PEOPLE.leadDays, worked:30, again:45, raise:1.05, nights:5, loan:14, train:7, after:14, teach:0.01 };
const LEAD_WAY = { steady:0.05, loyal:0.05, mentor:0.05, ambitious:0, talented:-0.1, hothead:-0.1 };

/* How likely they are to see what a moment needs: skill, nerves, and nights already run. */
const judgment = p => Math.max(0.2, Math.min(0.95, 0.3 + p.skill * 0.6 + (LEAD_WAY[traitOf(p)] || 0) + Math.min(10, p.led || 0) * 0.02));
const leadOf = () => everyone().find(p => p.id === G.leadId) || everyone().find(p => p.id === G.actingId) || managerOf();
const bestToLead = (not, days = LEAD.worked) => hired().filter(p => p !== not && workedDays(p) >= days).sort((a, b) => judgment(b) - judgment(a))[0] || null;
const ledTonight = () => G.ledOn === G.day && !!leadOf();
const ownerOut = () => G.chefIsYou && ledTonight();                         // read by cooksOn()
const ledMistakes = () => ledTonight() ? 1.3 - 0.35 * judgment(leadOf()) : 1;
const placeOf = id => G.sites.findIndex(s => s.id === id);
const notOpenYet = s => (s.opensOn || 0) > G.day;

function giveKeys(p){
  G.leadId = p.id; p.wage = Math.round(p.wage * LEAD.raise * 100) / 100;
  staffMoment(p, "was given a set of keys"); cheer([p], 0.15); settled(p);
}
const LEAD_ACTIONS = {
  setLead: a => { const p = hired().find(p => p.id === a.id); if(!p) return "They do not work here."; if(G.leadId === p.id) return "They have the keys already."; if(workedDays(p) < LEAD.worked) return `Give them ${LEAD.worked} days here first.`; giveKeys(p); didThat(`${siteLabel()}${p.name} has a set of keys.`); },
  nightOff: a => {
    if(LIVE) return "Wait until the doors are shut.";
    if(a.on === false){ G.ledOn = null; return; }
    const p = leadOf();
    if(!p) return "Nobody here has the keys.";
    if(notOpenYet(G.sites[G.active])) return "It is not open yet.";
    if(G.cooks.length - (G.chefIsYou ? 1 : 0) < 1) return "You are the only cook. Somebody has to be in the kitchen.";
    G.ledOn = G.day;
  }
};

/* For a screen: who has the keys here, and why a night off is not possible, if it is not. */
function leadView(){
  const p = leadOf();
  return p ? { id:p.id, name:p.name, nights:p.led || 0, tonight:ledTonight(), why:G.cooks.length - (G.chefIsYou ? 1 : 0) < 1 ? "You are the only cook." : null } : null;
}

/* ---------- a night somebody else runs ---------- */
function leadOpens(S){ if(ledTonight()){ S.led = leadOf().id; S.hoped = Math.round(forecastDay(true).covers); } }
function leadCloses(S){
  const p = S.led && everyone().find(p => p.id === S.led);
  if(!p) return null;
  p.led = (p.led || 0) + 1; cheer([p], 0.05);
  if(p.led === 1) staffMoment(p, "ran the place alone for the first time");
  const at = G.sites[G.active].name, line = p.led === 1 ? `${p.name} closed ${at} for the first time. The keys are back on the hook.` : `${p.name} closed up. That makes ${p.led} nights.`;
  say("good", line);
  return { id:p.id, name:p.name, nights:p.led, line, covers:S.d.covers, expected:S.hoped, takings:Math.round(S.d.revenue), walkouts:S.d.walkouts };
}

/* ---------- two sets of keys ---------- */
function moveStaff(p, from, to){
  const list = s => p.role === "cook" ? s.cooks : s.servers;
  list(from).splice(list(from).indexOf(p), 1); list(to).push(p);
}
/* Whether the restaurant can spare them: somebody else has to cook, and somebody else has to serve. */
const canSpare = p => (p.role === "cook" ? G.cooks : G.servers).length > 1;
const onLoan = id => G.sites.some(s => [...s.cooks, ...s.servers].some(p => p.id === id && p.loan));
const usualNight = s => { const m = s.metrics.slice(-LEAD.after); return m.length ? { covers:m.reduce((a, x) => a + x.covers, 0) / m.length, takings:m.reduce((a, x) => a + x.revenue, 0) / m.length, walkouts:m.reduce((a, x) => a + x.walkouts, 0) / m.length } : null; };

/* Called when another restaurant has just been opened from this one. */
function offerKeys(from, to){
  if(G.keys || !from || from === to) return;
  const i = G.sites.indexOf(from);
  withSite(i, () => {
    const p = everyone().find(p => p.id === G.leadId) || managerOf() || bestToLead(null, 14);
    if(!p) return;
    const t = later("keys", 0, { id:p.id, who:p.name, home:from.id, site:to.id });
    t.state = "asking"; t.until = G.day + EVENTS_PACE.desk; t.fresh = true;
    storyAsked();
  });
}
function outlookFor(homeAt, newAt, id, sent){
  const home = G.sites[homeAt], to = G.sites[newAt], keep = [home.cooks, home.servers, to.cooks, to.servers];
  home.cooks = home.cooks.slice(); home.servers = home.servers.slice(); to.cooks = to.cooks.slice(); to.servers = to.servers.slice();
  const covers = i => withSite(i, () => { const f = forecastDay(); return f ? Math.round(f.covers) : 0; });
  try { if(sent) moveStaff([...home.cooks, ...home.servers].find(p => p.id === id), home, to); return { home:covers(homeAt), site:covers(newAt) }; }
  finally { [home.cooks, home.servers, to.cooks, to.servers] = keep; }
}
let keysSeen = { key:null, found:null };                                  // a screen asks many times a second; the answer changes only with the crew and the day
function keysFacts(d){
  const h = placeOf(d.home), n = placeOf(d.site), p = h >= 0 && G.sites[h].cooks.concat(G.sites[h].servers).find(p => p.id === d.id);
  if(n < 0) return { over:"The new restaurant was sold before anybody got the keys." };
  if(!p) return { over:`${d.who} left before you decided who gets the keys.` };
  const key = [G.seed, d.id, G.day, ...[h, n].flatMap(i => [G.sites[i].cooks, G.sites[i].servers].map(l => l.map(p => p.id).join("+")))].join("/");
  if(keysSeen.key === key) return keysSeen.found;
  const names = i => withSite(i, () => everyone().map(p => G.chefIsYou && p === G.cooks[0] ? "you" : firstName(p.name)).join(", "));
  const found = withSite(h, () => {
    const deputy = bestToLead(p, 0);
    return { id:d.id, who:p.name, homeName:G.sites[h].name, siteName:G.sites[n].name, atHome:names(h), atSite:names(n), deputy:deputy ? deputy.name : null, deputyId:deputy ? deputy.id : null,
      spare:canSpare(p) && !!deputy, fresh:!G.sites[n].metrics.length, stay:outlookFor(h, n, d.id, false), sent:canSpare(p) ? outlookFor(h, n, d.id, true) : null,
      wages:Math.round(withSite(n, dailyWages) * LEAD.train) };
  });
  keysSeen = { key, found };
  return found;
}
function keysGiven(d, how){
  G.keys = { home:d.home, site:d.site, id:d.id, who:d.who, how, day:G.day, was:usualNight(G.sites[placeOf(d.home)]), due:G.day + LEAD.after + (how === "train" ? LEAD.train : 0) };
}
function sendLead(d, f){
  const home = G.sites[placeOf(d.home)], to = G.sites[placeOf(d.site)], p = [...home.cooks, ...home.servers].find(p => p.id === d.id);
  moveStaff(p, home, to);
  p.loan = { home:home.id, back:G.day + LEAD.loan, off:p.off || null }; delete p.off;
  if(home.leadId !== p.id && home.managerId !== p.id) home.leadId = p.id;
  home.actingId = f.deputyId; to.leadId = p.id;
  staffMoment(p, `went to open ${to.name}`);
}
/* Home again, or, if home has been sold, staying where they are. */
function bringBack(p, from){
  const home = G.sites.find(s => s.id === p.loan.home), off = p.loan.off;
  delete p.loan;
  if(!home) return;
  moveStaff(p, from, home);
  if(off) p.off = off;
  home.actingId = null; staffMoment(p, `came back from ${from.name}`);
  withSite(G.sites.indexOf(from), () => { const next = bestToLead(null, 0); G.leadId = next ? next.id : null; });
}
/* Before a restaurant is sold: nobody on loan is sold with it. */
function keysBeforeSale(s){
  for(const p of [...s.cooks, ...s.servers]) if(p.loan) bringBack(p, s);
  if(G.keys && [G.keys.home, G.keys.site].includes(s.id)) G.keys = null;
}
/* A night beside somebody who knows how it is done. Nobody learns past what they could be. */
function besideTheLead(){
  const lead = everyone().find(p => p.loan);
  if(lead) teachAll(1, lead);
}
function teachAll(nights, lead){
  for(const p of hired()) if(p !== lead) p.skill = Math.max(p.skill, Math.min(p.potential == null ? 0.9 : p.potential, p.skill + nights * LEAD.teach * (0.6 + judgment(lead) * 0.8)));
}
/* A restaurant in its training week: wages and no sales. */
function trainingDay(s){
  bankIt("wages", -dailyWages());
  for(const p of hired()) if(p.since == null){ p.since = G.day; staffMoment(p, "first day"); }
  if(s.opensOn - G.day > 1) return;
  const k = G.keys, home = k && G.sites.find(x => x.id === k.home), lead = home && [...home.cooks, ...home.servers].find(p => p.id === k.id);
  if(lead) teachAll(LEAD.train * 1.5, lead);
  cheer(hired(), 0.1); binWhatWentOff();
  if(!G.supplierOut) for(const id of menuIngredients()) orderStock(id, suggestedOrder(id));
  say("good", `${siteLabel()}The training week is over. The doors open tomorrow.`);
}

/* Once a day, after everybody has traded. */
function leadDay(){
  G.sites.forEach((s, i) => {
    for(const p of [...s.cooks, ...s.servers]) if(p.loan && G.day >= p.loan.back) bringBack(p, s);
    withSite(i, () => {
      if(G.day < LEAD.from || leadOf() || (G.leadAsked != null && G.day - G.leadAsked < LEAD.again) || (G.threads || []).some(t => t.id === "second")) return;
      const p = bestToLead();
      if(p){ G.leadAsked = G.day; later("second", 0, { id:p.id, who:p.name }); }
    });
  });
  const k = G.keys;
  if(!k || G.day < k.due) return;
  G.keys = null;
  const home = G.sites.find(s => s.id === k.home), to = G.sites.find(s => s.id === k.site);
  if(!home || !to || !to.metrics.length) return;
  const a = usualNight(home), b = usualNight(to), n = x => Math.round(x);
  const how = { home:`${k.who} stayed at ${home.name}.`, sent:`${k.who} is back from ${to.name}.`, train:`${to.name} has been open two weeks.` }[k.how];
  G.keysNews = { kind:"keys", title:"Two weeks, two sets of keys.", acts:[],
    body:`${how} ${home.name}: ${n(a.covers)} guests and ${formatMoney(n(a.takings))} a night${k.was ? `; it was ${n(k.was.covers)} and ${formatMoney(n(k.was.takings))} before` : ""}. ${to.name}: ${n(b.covers)} guests and ${formatMoney(n(b.takings))} a night.`,
    why:a.walkouts + b.walkouts >= 3 ? `${n(a.walkouts)} a night gave up waiting at ${home.name}, and ${n(b.walkouts)} at ${to.name}.` : "Hardly anybody gave up waiting at either." };
  say("", `${G.keysNews.title} ${G.keysNews.body}`);
}
function keysNews(){ const n = G.keysNews; G.keysNews = null; return n || null; }

HOUSE_EVENTS.push(
  {
    id:"second", follow:true, safe:1, waits:true, area:"staff", place:"pass", cue:"ask_for_a_word",
    when(S, d){ if(leadOf()) return { over:true }; return d && d.id && (personIn(d) ? d : { over:`${d.who} left before you gave them the keys.` }); },
    lapse: () => null,
    tell: f => ({ title:`${f.who} already closes up most nights.`, body:"The stock is counted, the burners are off, and the back door has been checked twice. They have never had a key of their own.",
      why:"Somebody with the keys can run a night without you, and help open a second restaurant." }),
    choices: (S, f) => [
      { label:"Give them the keys", hint:`${Math.round((LEAD.raise - 1) * 100)}% more an hour. You can leave them in charge for a night whenever you like.`, run(){ const p = personIn(f); if(!p) return "They have gone."; giveKeys(p); return `${f.who} has a set of keys.`; } },
      { label:"Not yet", hint:"No cost. You will be asked again in a while.", run(){ return `You still lock up yourself.`; } }
    ]
  },
  {
    id:"keys", follow:true, stops:true, safe:0, waits:true, area:"staff", place:"office",
    when(S, d){ return d && d.home ? Object.assign({}, d, keysFacts(d)) : null; },
    lapse(d){ if(placeOf(d.site) < 0 || placeOf(d.home) < 0) return null; keysGiven(d, "home"); return `Nobody was told otherwise, so ${d.who} stayed where they were.`; },
    tell: f => ({ title:"Who gets the keys?", body:`${f.who} can train the team at ${f.siteName} or stay at ${f.homeName} to cover the weekend. ${f.homeName} has ${f.atHome}. ${f.siteName} has ${f.atSite}.`,
      why:"In two weeks you will hear how both restaurants did." }),
    choices: (S, f) => [
      { label:`Keep ${firstName(f.who)} at ${f.homeName}`, hint:`About ${f.stay.home} guests a night there and ${f.stay.site} at ${f.siteName}, where the new team learns alone.`,
        run(){ keysGiven(f, "home"); return `${f.who} keeps ${f.homeName} running.`; } },
      ...(f.spare ? [{ label:`Send ${firstName(f.who)} to ${f.siteName}`, hint:`Two weeks. ${f.deputy} covers ${f.homeName}: about ${f.sent.home} guests a night there and ${f.sent.site} at ${f.siteName}, and the new team learns beside them.`,
        run(){ keysGiven(f, "sent"); sendLead(f, f); return `${f.who} has gone to ${f.siteName} for two weeks. ${f.deputy} has the keys to ${f.homeName}.`; } }] : []),
      ...(f.fresh ? [{ label:"Open a week later", hint:`${firstName(f.who)} trains them in the mornings and stays at ${f.homeName} at night. ${formatMoney(f.wages)} in wages and no sales there until then.`,
        run(){ keysGiven(f, "train"); G.sites[placeOf(f.site)].opensOn = G.day + LEAD.train; return `${f.siteName} opens in a week, with a team that has done it before.`; } }] : [])
    ]
  }
);
