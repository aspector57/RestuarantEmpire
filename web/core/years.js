/* THE LONG STORY -- what happens to somebody who has been at this for years. One at a time, a month or
   two apart, from the end of the first year, each once in a game. They are about people who worked for
   you, guests who kept coming, the landlord, the rival: things that need a past. Most have a second half
   months later that depends on what you chose. Also here: the year in review, and the Ten, a list the
   whole city reads. Load after streets.js. No page code. */
"use strict";

const THE_YEARS = { from:350, apart:[46, 78], nothing:12, desk:21, year:360, ten:{ first:420, on:60, visit:30, passes:120 }, resale:0.95 };
/* G.story: next, told[], waiting[{id,day,data}], shows[], gone[] (people who left), share, wages, insured, year, ten */
function theStory(){
  return G.story || (G.story = { next:Math.max(THE_YEARS.from, G.day + 20), told:[], waiting:[], shows:[], gone:[], share:0, wages:1, insured:0, year:null, ten:[], seq:0 });
}
/* A word to the owner that stops a skipped day, once. */
function storyShows(x){ theStory().shows.push(Object.assign({ day:G.day }, x)); }
function putOnDesk(i, id, data, days = THE_YEARS.desk){
  return withSite(i, () => { const t = later(id, 0, data, { must:true }); t.state = "asking"; t.until = G.day + days; t.fresh = true; return t; });
}
const afterwards = (id, days, data) => theStory().waiting.push({ id, day:G.day + days, data });
const chance = what => fated(what + "/" + ++theStory().seq + "/" + G.day);

/* ---------- sizes: a story costs what the company can feel ---------- */
const groupMonth = () => G.sites.reduce((a, s, i) => a + withSite(i, monthSales), 0);
const neat = n => n >= 20000 ? Math.round(n / 1000) * 1000 : Math.round(n / 100) * 100;
const worthOf = (share, least) => neat(Math.max(least, groupMonth() * share));
const daySales = () => neat(Math.max(400, monthSales() / 30));
const siteAt = id => G.sites.findIndex(s => s.id === id);
const bestPlace = () => G.sites.reduce((b, s, i) => s.rep.standing > G.sites[b].rep.standing ? i : b, 0);
const everybody = () => G.sites.flatMap((s, i) => withSite(i, () => hired().map(p => ({ p, i }))));
const findPerson = id => everybody().find(x => x.p.id === id) || null;
const nightsOpen = () => G.metrics.filter(m => m.covers > 0).length;
const wageOf = p => p.wage * hoursFor(p) * 30;
/* Do it to the restaurant this person works at. */
function toPerson(id, fn){ const x = findPerson(id); return x ? withSite(x.i, () => fn(x.p)) : null; }
function walksOut(p){ const l = p.role === "cook" ? G.cooks : G.servers, i = l.indexOf(p); if(i >= 0){ l.splice(i, 1); personLeft(p); } }
function rememberLeaver(p, how){
  const st = theStory();
  if(workedDays(p) >= 90){ st.gone.push({ id:p.id, name:p.name, role:p.role, skill:p.skill, trait:p.trait, potential:p.potential, days:workedDays(p), left:G.day, site:G.sites[G.active].id, how });
                           if(st.gone.length > 20) st.gone.shift(); if(st.year) st.year.lost++; }
}

/* ---------- read by the rules ---------- */
const wageLevel = () => (G && G.story && G.story.wages) || 1;
const crewShare = () => (G && G.story && G.story.share) || 0;
/* Nobody pays rent on their own building. */
const rentDue = sales => G.owned || rentHoliday() ? 0 : Math.max(0, Math.max(G.site.rent, Math.round(sales * rentShare())) + (G.site.extra || 0));   // extra: what was traded at signing
const namedPull = id => G.named && G.named.dish === id ? 1.15 : 1;
const growerFactor = () => G.grower && G.grower.until >= G.day ? G.grower.factor : 1;
function yearsMonth(){                                   // company bills, once a month
  const st = theStory();
  if(st.insured) bankIt("insurance", -st.insured);
}
function shareTheMonth(){                                // at each restaurant
  if(!crewShare()) return;
  const m = incomeStatement(), n = m && m.profit > 0 ? Math.round(m.profit * crewShare() / (1 - crewShare())) : 0;
  if(n){ bankIt("share", -n); say("money", `${siteLabel()}The crew's share of the month: ${formatMoney(n)}.`); }
}

/* ---------- the stories ----------
   from: the first day it can come · area: who it is about, for the screen
   find(i): run at restaurant i; the facts, or null. again: once at each restaurant, not once a game
   soon: worth dealing early, because something follows from it
   still(f): is it still true when the answer is given · tell, choices, safe: as in events.js.
   A choice that cannot be paid for does nothing. days: how long it waits */
const STORIES = [];
function tale(t){
  STORIES.push(t);
  HOUSE_EVENTS.push({ id:t.id, follow:true, waits:true, stops:true, must:true, story:true, safe:t.safe || 0, area:t.area, place:"office", cue:t.cue || null, priority:3,
    when: (S, d) => t.still && !t.still(d) ? { over:t.gone ? t.gone(d) : true } : d,
    tell:t.tell,
    choices: (S, f) => t.choices(f).map(c => Object.assign({}, c, { run: () => c.cost && G.cash < c.cost ? "The money is not there." : c.run() })),
    lapse(d){ if(t.still && !t.still(d)) return null; return t.choices(d)[t.safe || 0].run(); },
    undo: t.undo });
}
const THEN = {};                                         // second halves: data -> { title, body, why } or null

/* -- people who worked for you -- */
tale({
  id:"old-hand", from:360, area:"staff", safe:2,
  find(i){ const g = theStory().gone.filter(g => g.how === "left" && G.day - g.left >= 75 && siteAt(g.site) === i).sort((a, b) => b.days - a.days)[0];
           return g ? Object.assign({}, g, { back:Math.min(1, g.skill + 0.1), wage:+marketWage({ role:g.role, skill:Math.min(1, g.skill + 0.1) }).toFixed(2) }) : null; },
  tell: f => ({ title:`${f.name} is standing at the back door.`,
    body:`They left ${Math.max(2, Math.round((G.day - f.left) / 30))} months ago, after ${f.days} days with you. "It was not what they said it would be. Is there anything going?"`,
    why:`They are better than when they left: ${(f.back * 5).toFixed(1)} out of 5. The ones who stayed are listening.` }),
  choices: f => {
    const back = (wage, more) => { const p = Object.assign(makeStaff(f.role, f.back), { name:f.name, trait:f.trait, wage, potential:Math.max(f.potential || 0, f.back) }, more);
      (f.role === "cook" ? G.cooks : G.servers).push(p); p.since = G.day; staffMoment(p, "came back"); settled(p); return p; };
    return [
      { label:"Give them their apron back", hint:`$${f.wage.toFixed(2)} an hour, the going rate. Some of the others will wonder why they stayed.`,
        run(){ cheer(hired(), -0.04); const p = back(f.wage); afterwards("old-hand", 110, { id:p.id, name:f.name }); return `${f.name} is back in the kitchen as if nothing had happened.`.replace("kitchen", f.role === "cook" ? "kitchen" : "dining room"); } },
      { label:"Start again at the bottom", hint:`$${(f.wage * 0.9).toFixed(2)} an hour. Fair to the ones who stayed. They may not keep their temper about it.`,
        run(){ if(chance("bottom") < 0.6){ const p = back(+(f.wage * 0.9).toFixed(2)); p.settled = 0; afterwards("old-hand", 110, { id:p.id, name:f.name }); return `${f.name} swallowed it and picked up a mop.`; } return `${f.name} laughed, shook your hand and left.`; } },
      { label:"Wish them well", hint:"No cost.", run(){ afterwards("old-hand-gone", 200, { name:f.name }); return `You bought ${f.name} a drink and said no.`; } }
    ];
  }
});
THEN["old-hand"] = d => toPerson(d.id, p => { for(const c of G.cooks) if(c !== p) c.skill = Math.min(1, c.skill + 0.03); staffMoment(p, "taught the others what they had learned away");
  return { title:`${d.name} learned something while they were gone.`, body:"There is a new way of doing the sauces, and a new order to the prep. Nobody has admitted where it came from.", why:"Every cook here is a little better for it." }; });
THEN["old-hand-gone"] = d => { talk(800); return { title:`${d.name} has opened a small place two towns over.`, body:"There is a photograph of your kitchen behind the bar, and they send people your way.", why:"More people have heard of you." }; };

tale({
  id:"worn-out", from:420, area:"staff", safe:2,
  find(){ const p = hired().filter(p => workedDays(p) >= 280).sort((a, b) => workedDays(b) - workedDays(a))[0];
          return p ? { id:p.id, name:p.name, days:workedDays(p), cost:neat(wageOf(p) * 1.4 * 1.1) } : null; },
  still: f => !!findPerson(f.id), gone: f => `${f.name} left before you answered.`,
  tell: f => ({ title:`${f.name} fell asleep on the flour sacks.`, body:`${f.days} days they have been here, longer than anybody. They say they are fine. They are not fine.`, why:"Good people do not always say so before they break." }),
  choices: f => [
    { label:"Six weeks off, paid", hint:"You pay their wages and somebody to stand in.", cost:f.cost,
      run(){ bankIt("wages", -f.cost); afterwards("worn-out-rest", 42, f); return `${f.name} has gone to their sister's by the sea. Their job is here when they are ready.`; } },
    { label:"Shorter weeks, same money", hint:"Costs you 15% more an hour for them, for good.",
      run(){ return toPerson(f.id, p => { p.wage = +(p.wage * 1.15).toFixed(2); settled(p); cheer([p], 0.25); staffMoment(p, "was given shorter weeks"); return `${f.name} has two days off together for the first time in a year.`; }) || "They have gone."; } },
    { label:"Everybody is tired", hint:"Costs nothing today.",
      run(){ toPerson(f.id, p => { p.restless = true; cheer([p], -0.25); }); afterwards("worn-out-broke", 60, f); return `${f.name} splashed their face and went back on.`; } }
  ]
});
THEN["worn-out-rest"] = f => toPerson(f.id, p => { p.potential = Math.min(1, (p.potential || p.skill) + 0.1); p.skill = Math.min(1, p.skill + 0.05); settled(p); cheer([p], 0.4); staffMoment(p, "came back rested, with a notebook full of ideas");
  return { title:`${f.name} is back.`, body:"Sunburned, a little heavier, and carrying a notebook. They were in an hour early.", why:"Better than before they went, and in no hurry to leave you." }; });
THEN["worn-out-broke"] = f => toPerson(f.id, p => { if(chance("broke") < 0.5){ const s = p.skill; p.skill = Math.max(0.1, s - 0.12); staffMoment(p, "went on too long without a rest");
    return { title:`${f.name} is making mistakes they never used to make.`, body:"Salt twice. A pan left on. Nobody wants to be the one to say it.", why:"They asked, in their way, and nobody stopped." }; }
  walksOut(p); return { title:`${f.name} did not come in.`, body:"There was a note under the door, two lines long, and their keys.", why:"They had been tired for months." }; });

tale({
  id:"own-place", from:600, area:"staff", safe:2,
  find(){ const p = hired().filter(p => p.role === "cook" && p.skill >= 0.55 && workedDays(p) >= 300).sort((a, b) => b.skill - a.skill)[0];
          return p && G.cooks.length >= 2 ? { id:p.id, name:p.name, skill:p.skill, cost:neat(Math.max(25000, Math.min(90000, groupMonth() * 0.25))), wage:+(p.wage * 1.2).toFixed(2) } : null; },
  still: f => !!findPerson(f.id), gone: f => `${f.name} left before you answered.`,
  tell: f => ({ title:`${f.name} has found a room of their own.`, body:"A corner place across the river, with a bad roof and good light. They have the menu written. They do not have the money.",
    why:`A cook at ${(f.skill * 5).toFixed(1)} out of 5. Whether they can run a business is another matter.` }),
  choices: f => [
    { label:`Put up ${formatMoney(f.cost)}`, hint:"They leave as a friend, and you own half. Good cooks usually make it. Not always.", cost:f.cost,
      run(){ bankIt("venture", -f.cost); toPerson(f.id, walksOut); G.rival && G.rival.name === f.name && moveRegard(30); f.year = 0; f.good = chance("theirs") < 0.3 + f.skill * 0.6; afterwards("own-place", 360, f); return `You shook on it. ${f.name} cried, and denied it.`; } },
    { label:"Make it worth staying", hint:`$${f.wage.toFixed(2)} an hour, and their name on the menu.`,
      run(){ toPerson(f.id, p => { p.wage = f.wage; settled(p); p.ownDish = p.ownDish || (bestSeller() || {}).id; staffMoment(p, "gave up a place of their own to stay"); }); return `${f.name} let the room go. They still walk past it.`; } },
    { label:"Shake hands and let them go", hint:"You lose them, and get nothing for it.",
      run(){ toPerson(f.id, walksOut); return `${f.name} worked their notice and left you their second-best knife.`; } }
  ]
});
THEN["own-place"] = f => {
  f.year++;
  if(!f.good) return { title:`${f.name}'s place has closed.`, body:"The food was wonderful. The roof was not. They came to tell you themselves.", why:`Your ${formatMoney(f.cost)} went with it.` };
  const n = neat(f.cost * (0.4 + 0.15 * f.year)); bankIt("venture", n);
  if(f.year < 3) afterwards("own-place", 360, f);
  return { title:`${f.name} had a ${["", "good first", "better second", "splendid third"][f.year]} year.`, body:`They sent a check for ${formatMoney(n)} and a jar of something pickled.`, why:f.year < 3 ? "Half of it is yours, for now." : "They have bought back your half. You are square, and friends." };
};

tale({
  id:"wedding", from:440, area:"staff", safe:2,
  find(){ const b = (G.bonds || []).find(b => b.kind === "friends" && G.day - b.since >= 90), a = b && everyone().find(p => p.id === b.a), c = b && everyone().find(p => p.id === b.b);
          return a && c ? { a:a.id, b:c.id, an:a.name, bn:c.name, cost:neat(daySales() * 0.8 + 300) } : null; },
  still: f => !!(findPerson(f.a) && findPerson(f.b)), gone: () => "The wedding is off, or at least it is no longer yours to plan.",
  tell: f => ({ title:`${f.an} and ${f.bn} are getting married.`, body:"They met on your line. Nobody is surprised except you.", why:"They have not asked for anything. They are standing there, not asking." }),
  choices: f => {
    const both = fn => [f.a, f.b].forEach(id => toPerson(id, fn));
    return [
      { label:"Have it here, and shut for the night", hint:"You lose a night's trade and feed eighty people.", cost:f.cost,
        run(){ bankIt("goodwill", -f.cost); pullFor(0.05, 1, "closed for a wedding"); both(p => { settled(p); staffMoment(p, "was married in the dining room"); }); cheer(hired(), 0.25); talk(500); return `${f.an} and ${f.bn} were married between tables four and nine.`; } },
      { label:"A week off and a check", hint:"$600 each.", cost:1200, run(){ bankIt("goodwill", -1200); both(p => { settled(p); cheer([p], 0.2); }); return `${f.an} and ${f.bn} are at the coast.`; } },
      { label:"Sign the card", hint:"Everybody else did.", run(){ return "You signed the card."; } }
    ];
  }
});

tale({
  id:"crew-share", from:780, area:"staff", safe:2,
  find(){ const n = everybody().length; return n >= 6 && !crewShare() ? { n, bonus:neat(everybody().reduce((a, x) => a + wageOf(x.p), 0) * 0.5) } : null; },
  tell: f => ({ title:"The crew have sent somebody to talk to you.", body:`All ${f.n} of them, and they have done the arithmetic. "We know what this place makes. We would like to be in on it."`, why:"They are not threatening anything. They have also not said what happens if you say no." }),
  choices: f => {
    const all = fn => G.sites.forEach((s, i) => withSite(i, fn));
    return [
      { label:"Five percent of the profit, every month", hint:"For good. People who own a slice are much harder to tempt away.", run(){ theStory().share = 0.05; all(() => cheer(hired(), 0.3)); return "From this month the crew have a share. Somebody turned off a light nobody was using."; } },
      { label:"Two weeks' wages each, once", hint:"It says thank you. It does not say partner.", cost:f.bonus, run(){ bankIt("wages", -f.bonus); all(() => cheer(hired(), 0.15)); return `Paid everybody a bonus: ${formatMoney(f.bonus)}.`; } },
      { label:"Say no, and why", hint:"The money is yours and so was the risk. A few will start looking.",
        run(){ all(() => { cheer(hired(), -0.18); const p = hired().sort((a, b) => b.skill - a.skill)[0]; if(p) p.restless = true; }); return "They heard you out. It was very quiet afterwards."; } }
    ];
  }
});

tale({
  id:"successor", from:1250, area:"staff", safe:2,
  find(){ const l = hired().filter(p => workedDays(p) >= 150).sort((a, b) => b.skill - a.skill); return l.length >= 2 ? { a:l[0].id, b:l[1].id, an:l[0].name, bn:l[1].name } : null; },
  still: f => !!(findPerson(f.a) && findPerson(f.b)), gone: () => "One of the two you were choosing between has gone.",
  tell: f => ({ title:"Who runs this when you do not?", body:`You had a cough in the spring and the whole place wobbled. It has to be somebody. ${f.an} is the better hand. ${f.bn} is the one people go to with their troubles.`, why:"Whoever you do not pick will know." }),
  choices: f => {
    const pick = (id, other, name, lost) => ({ label:name, hint:`${lost} will take it hard.`, run(){
      toPerson(id, p => { p.potential = 1; settled(p); p.settled = G.day + 1080; if(!managerOf()){ G.managerId = p.id; } cheer([p], 0.4); staffMoment(p, "was named to take over one day"); });
      toPerson(other, p => { p.restless = true; cheer([p], -0.3); }); afterwards("successor", 330, { id, name }); return `It will be ${name}. You told ${lost} yourself, first.`; } });
    return [ pick(f.a, f.b, f.an, f.bn), pick(f.b, f.a, f.bn, f.an), { label:"Nobody yet", hint:"No one is hurt. Nothing is settled.", run(){ cheer(hired(), -0.04); return "You said you were not going anywhere."; } } ];
  }
});
THEN.successor = d => toPerson(d.id, p => { for(const x of hired()) x.skill = Math.min(1, x.skill + 0.04);
  return { title:`You were away for ten days and nothing burned down.`, body:`${d.name} ran it. The books are straighter than you leave them. There is a new rule about the walk-in, and it is a good rule.`, why:"Everybody there is a little better at their job." }; });

tale({
  id:"wage-law", from:980, area:"group", safe:1,
  find: () => { const n = everybody(); return n.length >= 3 ? { month:neat(n.reduce((a, x) => a + wageOf(x.p), 0) * 0.08) } : null; },
  tell: f => ({ title:"The city is raising the minimum wage.", body:"Eight percent, from the first of the month. It pushes everybody up, including the ones already above it.", why:`About ${formatMoney(f.month)} a month more for the people you have. New ones will cost more too.` }),
  choices: () => {
    const all = by => { theStory().wages *= 1.08; G.sites.forEach((s, i) => withSite(i, () => { for(const p of hired()) p.wage = +(p.wage * by).toFixed(2); })); };
    const reprice = x => G.sites.forEach((s, i) => withSite(i, () => { for(const id of G.onMenu) G.prices[id] = +(G.prices[id] * x).toFixed(2); G.suggest = null; }));
    return [
      { label:"Pay it, and put the menu up 4%", hint:"Your guests pay for most of it. Some will notice.", run(){ all(1.08); reprice(1.04); return "Wages up, and the menus reprinted."; } },
      { label:"Pay it out of the profit", hint:"Nobody outside will know it happened.", run(){ all(1.08); return "Wages are up everywhere. The prices stayed where they were."; } },
      { label:"Go further than you have to", hint:"Twelve percent. The best people in the city will hear.", run(){ all(1.12); G.sites.forEach((s, i) => withSite(i, () => { cheer(hired(), 0.2); hired().forEach(settled); })); talk(400); return "You went further than the law. It was in the paper, briefly."; } }
    ];
  }
});

tale({
  id:"school", from:640, area:"group", safe:2,
  find: () => G.rep.standing >= 0.5 ? { cost:worthOf(0.05, 5000) } : null,
  tell: () => ({ title:"The school down the road has lost its kitchen.", body:"Two hundred children on cold sandwiches until a year from now. The principal has heard you are good, and that you might be soft.", why:"There is no money in it. There is nearly everything else." }),
  choices: f => [
    { label:"Cook for them for a year", hint:"Two hundred hot lunches a day. The families will know who did it.", cost:f.cost,
      run(){ bankIt("goodwill", -f.cost); nudge(0.02); talk(1500); pullFor(1.05, 720, "the families whose children you fed"); cheer(hired(), 0.12); afterwards("school", 300, {}); return "Two hundred lunches went out at eleven this morning. Forty came back with drawings on the lids."; } },
    { label:"Teach them on Mondays instead", hint:"$400 of ingredients, and a morning off for your cooks.", cost:400, run(){ bankIt("goodwill", -400); talk(400); cheer(hired(), 0.06); afterwards("school", 300, {}); return "Twelve children made soup. Three of them ate it."; } },
    { label:"Say you cannot", hint:"No cost.", run(){ return "The principal thanked you for calling back."; } }
  ]
});
THEN.school = () => { const i = bestPlace(); putOnDesk(i, "pupil", { name:FIRST[Math.floor(chance("first") * FIRST.length)] + " " + LAST[Math.floor(chance("last") * LAST.length)] }); return null; };
tale({
  id:"pupil", from:Infinity, area:"staff", safe:1, find: () => null,
  tell: f => ({ title:`${f.name} wants to know if you are hiring.`, body:"Eighteen last week. You taught them to hold a knife, or fed them, or both. They have never worked anywhere and they are holding a letter from the principal.", why:"No skill at all, and the best hands anybody at that school has seen." }),
  choices: f => [
    { label:"Start them tomorrow", hint:`Junior wages. They will be slow for months, and could be the best you ever have.`,
      run(){ const p = Object.assign(makeStaff("cook", 0.2), { name:f.name, potential:0.98, trait:"ambitious" }); p.since = G.day; G.cooks.push(p); settled(p); staffMoment(p, "came straight from the school you fed"); return `${f.name} broke a plate and learned where the brush is kept.`; } },
    { label:"Tell them to come back with experience", hint:"No cost.", run(){ return `${f.name} thanked you very politely.`; } }
  ]
});

/* -- people who eat there -- */
tale({
  id:"last-dinner", from:400, area:"guests", safe:2,
  find(){ const p = G.guests.filter(p => wonRegular(p) && p.visits >= 8).sort((a, b) => b.visits - a.visits)[0], r = p && p.favorite && dishOf(p.favorite);
          return p ? { pid:p.id, name:p.name, visits:p.visits, dish:r && G.onMenu.has(r.id) ? r.id : (bestSeller() || {}).id, cost:neat(300 + daySales() * 0.3) } : null; },
  still: f => G.guests.some(p => p.id === f.pid), gone: f => `${f.name} has already left town.`,
  tell: f => ({ title:`${f.name} is moving away.`, body:`${f.visits} dinners, always the same corner. The house is sold. "I worked out I have eaten here more than I have eaten at home."`, why:"They would like to come once more before they go." }),
  choices: f => {
    const go = () => { G.guests = G.guests.filter(p => p.id !== f.pid); }, dish = f.dish && dishOf(f.dish);
    return [
      { label:"Invite everybody they ever met here", hint:"A long table, on you. The other regulars will come.", cost:f.cost,
        run(){ bankIt("goodwill", -f.cost); go(); for(const p of G.guests.filter(isRegular)){ p.loyalty = clamp01(p.loyalty + 0.08); guestMoment(p, `was at ${f.name}'s last dinner`); } talk(400); cheer(hired(), 0.08); afterwards("last-dinner", 240, f); return `The last of them left ${f.name}'s table at two in the morning.`; } },
      { label:dish ? `Name the ${dish.name} after them` : "Put a small sign on their table", hint:"Free. People like a dish with a story, and order it.",
        run(){ go(); if(dish) G.named = { dish:f.dish, who:f.name }; afterwards("last-dinner", 240, f); return dish ? `It is on the menu as ${f.name}'s ${dish.name} now.` : `There is a small brass sign on the corner table.`; } },
      { label:"Shake their hand", hint:"They will understand.", run(){ go(); return `${f.name} finished their coffee and went.`; } }
    ];
  }
});
THEN["last-dinner"] = f => { talk(1200); return { title:`A postcard from ${f.name}.`, body:`"There is nowhere decent to eat here. I have told everybody about you. Eleven of them are driving up on Saturday."`, why:"People you have never met have heard of you." }; };

tale({
  id:"thousandth", from:900, area:"group", safe:2,
  find(){ const n = nightsOpen(); if(n < 900) return null;
          const covers = G.metrics.reduce((a, m) => a + m.covers, 0), oldest = hired().sort((a, b) => workedDays(b) - workedDays(a))[0], best = G.guests.slice().sort((a, b) => b.visits - a.visits)[0];
          return { covers, nights:n, staff:oldest ? oldest.name : null, guest:best ? best.name : null, visits:best ? best.visits : 0, cost:neat(daySales() * 1.1) }; },
  tell: f => ({ title:`Next week is your thousandth night.`,
    body:`${f.covers.toLocaleString()} dinners.${f.guest ? ` ${f.guest} has eaten ${f.visits} of them.` : ""}${f.staff ? ` ${f.staff} has been here longest, and has asked twice what you are doing about it.` : ""}`, why:"You only get one." }),
  choices: f => [
    { label:"The first menu, at the first prices", hint:"One night, everybody who ever came. You will lose money on every plate.", cost:f.cost,
      run(){ bankIt("goodwill", -f.cost); for(const p of G.guests){ p.loyalty = clamp01(p.loyalty + 0.12); if(isRegular(p)) guestMoment(p, "was there on the thousandth night"); } nudge(0.02); talk(2500); pullFor(1.1, 60, "the thousandth night"); cheer(hired(), 0.15); return "They were out of the door and round the corner. Somebody had kept a menu from the first week."; } },
    { label:"Shut, and cook for the crew", hint:"A night's takings.", cost:neat(f.cost * 0.6), run(){ bankIt("goodwill", -neat(f.cost * 0.6)); pullFor(0.05, 1, "closed for the crew"); cheer(hired(), 0.35); for(const p of hired()) settled(p); return "You cooked. They sat down. It took them a while to stop getting up."; } },
    { label:"Open the doors like any other night", hint:"That is how you got here.", run(){ return "The thousandth night was a Tuesday, and it was busy."; } }
  ]
});

tale({
  id:"outbreak", from:520, area:"guests", safe:1, days:4,
  find(){ const m = G.metrics.slice(-30), covers = m.reduce((a, x) => a + x.covers, 0) / 30; if(covers < 25) return null;
          const binned = m.reduce((a, x) => a + (x.spoiled || 0), 0) / Math.max(1, m.reduce((a, x) => a + (x.food || 0), 0)), skill = avgSkill(G.cooks);
          return { risk:clamp01(0.1 + binned * 1.5 + (0.6 - skill) * 0.8), binned, skill, lab:worthOf(0.02, 1800), bills:4400 }; },
  tell: () => ({ title:"Eleven people who ate here on Thursday are ill.", body:"The hospital called, not the newspaper. Yet. They all ate somewhere else that week too.", why:"Nobody knows if it was you. You could find out." }),
  choices: f => {
    const was = () => { f.us = chance("ill") < f.risk; };
    return [
      { label:"Close for three days and have everything tested", hint:"Three nights' takings and the laboratory. You will know, and so will everybody else.", cost:f.lab,
        run(){ was(); bankIt("events", -f.lab); pullFor(0.05, 3, "closed while the kitchen is tested"); afterwards("outbreak-tested", 5, f); return "There is a notice on the door with your name on it, saying why."; } },
      { label:"Say nothing until somebody asks", hint:"Free, if it was not you.", run(){ was(); afterwards("outbreak-asked", 12, f); return "You wiped down the walk-in twice and waited."; } },
      { label:"Pay their bills, quietly", hint:`${formatMoney(f.bills)}. It looks kind. It also looks like something else.`, cost:f.bills, run(){ was(); bankIt("goodwill", -f.bills); afterwards("outbreak-paid", 40, f); return "Eleven envelopes went out, with no letter in them."; } }
    ];
  }
});
const illBecause = f => f.binned > 0.12 ? "Food had been sitting too long: a lot of what you buy ends in the bin, and some of it nearly did not." : f.skill < 0.5 ? "Somebody in the kitchen had not been shown how to cool a stock." : "A bad crate of shellfish. Nothing anybody here did wrong.";
THEN["outbreak-tested"] = f => { if(f.us){ nudge(-0.015); return { title:"It was your kitchen.", body:illBecause(f) + " You said so before anybody else could.", why:"A small mark against you. It would have been a large one." }; }
  nudge(0.02); talk(1200); return { title:"It was not you.", body:"It was a buffet at a conference. The paper ran the story anyway, and the story was that you closed.", why:"People trust a place that shuts its own door." }; };
THEN["outbreak-asked"] = f => { if(!f.us) return { title:"It was not you.", body:"It was a buffet at a conference. Nobody ever asked.", why:"You were lucky, and nobody knows." };
  const fine = worthOf(0.05, 2500); bankIt("fines", -fine); nudge(-0.08); pullFor(0.85, 60, "people remember who was ill"); return { title:"It was your kitchen, and you knew for twelve days.", body:illBecause(f) + " The inspector asked when you first heard. So did the paper.", why:`${formatMoney(fine)}, eight points off your name, and quieter rooms for two months.` }; };
THEN["outbreak-paid"] = f => { if(!f.us || chance("leak") < 0.5) return { title:"Two of the eleven came back for dinner.", body:"They asked for you by name and left a very large tip.", why:"That is the end of it." };
  nudge(-0.05); return { title:"One of the envelopes was photographed.", body:"\"What are they paying us not to say?\" " + illBecause(f), why:"Five points off your name." }; };

/* -- the building, and other people's money -- */
tale({
  id:"landlord", again:true, from:480, area:"group", safe:2,
  find(){ if(G.owned || nightsOpen() < 330) return null; const rent = rentNow();
          return { rent, price:neat(rent * 100), lock:neat(rent * 4) }; },
  still: () => !G.owned,
  tell: f => ({ title:"Your landlord is selling the building.", body:`They wanted you to hear it from them. ${formatMoney(f.price)}, and they will take yours before anybody else's.`, why:`You pay ${formatMoney(f.rent)} a month to be here. An owner pays nothing. A new landlord will want to know why it is so cheap.` }),
  choices: f => [
    { label:"Buy it", hint:`No rent again, and it can be sold with the restaurant. It pays for itself in about eight years.`, cost:f.price,
      run(){ bankIt("property", -f.price); G.owned = { price:f.price, day:G.day }; nudge(0.005); return "The building is yours. You stood on the other side of the street for a while and looked at it."; } },
    { label:"Sign for five years before they sell", hint:"Four months' rent now. Whatever happens to the street, the terms stay as they are.", cost:f.lock,
      run(){ bankIt("rent", -f.lock); G.fixedShare = { share:rentShare(), until:G.day + 1800 }; G.leaseSetOn = G.day + 1440; return "Signed. Whoever buys it buys your lease with it."; } },
    { label:"See who turns up", hint:"No cost today.", run(){ afterwards("landlord", 80, { site:G.sites[G.active].id }); return "You wished them a happy retirement."; } }
  ]
});
THEN.landlord = d => { const i = siteAt(d.site); if(i < 0) return null; return withSite(i, () => { if(G.owned) return null;
  if(chance("landlord") < 0.3) return { title:`${G.sites[i].name} has a new landlord.`, body:"A retired dentist who likes the soup. They have changed nothing.", why:"The terms are the same." };
  G.shareAdd = (G.shareAdd || 0) + 0.02; return { title:`${G.sites[i].name} has a new landlord.`, body:"A company with a logo. They sent a hamper, and then a letter.", why:"Two more points of your sales in rent, from now on." }; }); };

tale({
  id:"insurance", from:375, soon:true, area:"money", safe:2,
  find: () => ({ all:Math.max(250, neat(groupMonth() * 0.006)), some:Math.max(100, neat(groupMonth() * 0.0025)) }),
  tell: () => ({ title:"Somebody is here about your insurance.", body:"It turns out you have been trading all this time on a policy that covers theft, and lightning.", why:"Pipes, fires, and nights you cannot open. It is money for nothing until it is not." }),
  choices: f => {
    const start = n => { theStory().insured = n; if(!theStory().waiting.some(w => w.id === "flood")) afterwards("flood", 150 + Math.round(chance("flood") * 500), {}); };
    return [
      { label:"Cover everything", hint:`${formatMoney(f.all)} a month. Repairs, and the takings you lose.`, run(){ start(f.all); theStory().covers = 1; return "You are insured, against everything they could think of."; } },
      { label:"Cover the building only", hint:`${formatMoney(f.some)} a month. Half the repairs, and none of the takings.`, run(){ start(f.some); theStory().covers = 0.5; return "You are insured, up to a point."; } },
      { label:"You have been fine so far", hint:"No cost.", run(){ start(0); theStory().covers = 0; return "You kept the leaflet, somewhere."; } }
    ];
  }
});
THEN.flood = () => {
  const i = Math.floor(chance("whose") * G.sites.length), covers = theStory().covers || 0;
  return withSite(i, () => { const cost = neat(Math.max(4000, propertyAt(G.sites[i]) * 0.22)), nights = neat(daySales() * 8 * 0.4);
    pullFor(0.02, 8, "closed by the flood"); putOnDesk(i, "flood", { cost, pays:neat(cost * covers), nights:covers === 1 ? nights : 0 }); return null; });
};
tale({
  id:"flood", from:Infinity, area:"kitchen", safe:1, find: () => null,
  tell: f => ({ title:"The pipe above the kitchen burst in the night.", body:`There is water in the ovens. You cannot open for eight days, and putting it right costs ${formatMoney(f.cost)}.`,
    why:f.pays ? `Your insurance pays ${formatMoney(f.pays)} of the repairs${f.nights ? `, and ${formatMoney(f.nights)} for the nights you lost` : ", and nothing for the lost nights"}.` : "You are not insured for this. You were asked." }),
  choices: f => { const paid = () => { if(f.pays + f.nights) bankIt("claims", f.pays + f.nights); }; return [
    { label:"Do it properly", hint:`${formatMoney(f.cost - f.pays)} after insurance. Better than it was before.`, cost:Math.max(0, f.cost - f.pays - f.nights), run(){ paid(); bankIt("repairs", -f.cost); for(const st in G.stations) for(const u of G.stations[st]) u.fitted = G.day; for(const x of G.fittings) x.installedOn = G.day; return "New pipes, new floor, and everything serviced while it was in pieces."; } },
    { label:"Patch it and open", hint:`${formatMoney(neat(f.cost * 0.35))}. It will smell damp until the summer.`, run(){ paid(); bankIt("repairs", -neat(f.cost * 0.35)); pullFor(0.88, 150, "the damp", 8); return "It works. There is a bucket behind the oven that nobody mentions."; } }
  ]; }
});

tale({
  id:"grower", from:450, area:"supplies", safe:2,
  find(){ const m = monthlyFood(); return m > 3000 ? { cost:neat(Math.max(6000, m * 0.8)), supplier:supplierOf().name } : null; },
  tell: f => ({ title:"The farm behind half your menu is in trouble.", body:`Two wet summers. ${f.supplier} says the bank will not wait, and that you could.`, why:"Growers remember who came. Fields do not always cooperate." }),
  choices: f => [
    { label:`Lend them ${formatMoney(f.cost)}`, hint:"Paid back in nine months if the harvest comes in. The best of everything for you at 6% less, for three years.", cost:f.cost,
      run(){ bankIt("venture", -f.cost); G.grower = { until:G.day + 1080, factor:0.94 }; afterwards("grower", 270, { cost:f.cost, good:chance("harvest") < 0.75, site:G.sites[G.active].id }); return "You drove out there. They showed you the field, and then the books."; } },
    { label:"Pay this year's bill early", hint:"A month of food, now. They will knock something off.", cost:neat(f.cost * 0.6), run(){ bankIt("food", -neat(f.cost * 0.6)); G.grower = { until:G.day + 200, factor:0.85 }; return "Paid ahead. It buys them a season, and you a better price for it."; } },
    { label:"Find another farm", hint:"Three days of whatever is in the walk-in while you do.", run(){ G.supplierOut = 3; return "Somebody else will grow your tomatoes."; } }
  ]
});
THEN.grower = d => { if(d.good){ bankIt("venture", d.cost); return { title:"The harvest came in.", body:`They paid back every dollar, in person, with a crate of the first peaches.`, why:`${formatMoney(d.cost)} back. The price they gave you still stands.` }; }
  const i = siteAt(d.site); if(i >= 0) withSite(i, () => { G.grower = null; }); return { title:"It rained again.", body:"The farm was sold on Friday. They wrote you a letter, by hand, and there was no check in it.", why:`${formatMoney(d.cost)} you will not see again, and ordinary prices from now on.` }; };

tale({
  id:"cookbook", from:470, area:"group", safe:2,
  find: () => G.rep.standing >= 0.55 ? { ghost:worthOf(0.06, 7000), dish:(bestSeller() || {}).name } : null,
  tell: f => ({ title:"A publisher wants your cookbook.", body:`"Everybody has a restaurant book. Nobody has one about ${f.dish ? `a ${f.dish}` : "a kitchen"} like yours."`, why:"It comes out in seven months. By then people will be comparing it with the food." }),
  choices: f => [
    { label:"Write it yourself, at night", hint:"Free, and it will be yours. The kitchen will miss you while you do.", run(){ pullFor(0.96, 150, "you are writing"); cheer(hired(), -0.05); afterwards("cookbook", 210, { self:true }); return "You wrote the first line eleven times."; } },
    { label:"Have it written", hint:"Professional, quick, and it will read like it.", cost:f.ghost, run(){ bankIt("venture", -f.ghost); afterwards("cookbook", 210, { self:false }); return "A very nice person came with a recorder and asked about your grandmother."; } },
    { label:"You have nothing to say yet", hint:"No cost.", run(){ return "The publisher said they would call again. They did not."; } }
  ]
});
THEN.cookbook = d => { const s = G.sites[bestPlace()].rep.standing, luck = chance("book"), good = s >= 0.6, n = neat((good ? 9000 + 70000 * (s - 0.5) : 2000) * (d.self ? 1.4 : 1) * (0.5 + luck));
  bankIt("venture", n); if(good){ talk(2500); nudge(d.self ? 0.015 : 0.005); } else nudge(-0.02);
  return good ? { title:d.self ? "The book is out, and people are crying at it." : "The book is out.", body:d.self ? "Not at the recipes. At the bit about the first winter." : "It is handsome. Several people have given it to their mothers.", why:`${formatMoney(n)}, and strangers who know your name.` }
              : { title:"The book is out, and so are the reviews.", body:"\"We bought the book and then we went to eat there. Buy the book.\"", why:`${formatMoney(n)}, and two points off your name.` }; };

tale({
  id:"copycat", from:540, area:"group", safe:2,
  find(){ const b = bestSeller(); return b ? { dish:b.id, name:b.name, court:worthOf(0.05, 6000), sell:worthOf(0.12, 12000) } : null; },
  tell: f => ({ title:`A chain is selling your ${f.name}.`, body:"Two hundred branches. Same plate, same garnish, your words on the menu, and a photograph that might actually be yours.", why:"It is the sincerest thing that will ever happen to you, and it is on a two-for-one." }),
  choices: f => [
    { label:"Take them to court", hint:"Half a chance at a great deal of money, in five months.", cost:f.court, run(){ bankIt("venture", -f.court); afterwards("copycat-court", 150, f); return "Your lawyer smiled for the first time since you met."; } },
    { label:"Sell it to them", hint:`${formatMoney(f.sell)}, today. People will ask which came first.`, run(){ bankIt("venture", f.sell); nudge(-0.02); pullFor(0.97, 360, `you can get the ${f.name} anywhere`); return `The ${f.name} belongs to two hundred branches now.`; } },
    { label:"Make yours better", hint:"No money, and three months of your own evenings. Then let people compare.", run(){ afterwards("copycat-better", 90, f); return `You have made the ${f.name} forty-one times this week.`; } }
  ]
});
THEN["copycat-court"] = f => { if(chance("court") < 0.5){ bankIt("venture", f.court * 5); talk(1000); return { title:"You won.", body:"The judge had been to both.", why:`${formatMoney(f.court * 5)} and an apology in small print.` }; }
  return { title:"You lost.", body:"It turns out nobody owns a garnish.", why:`${formatMoney(f.court)} in lawyers. The chain has dropped the dish anyway.` }; };
THEN["copycat-better"] = f => { const i = G.sites.findIndex(s => s.onMenu.has(f.dish)), good = i >= 0 && G.sites[i].rep.standing >= 0.55; if(!good) return { title:"The paper put the two side by side.", body:`"They are both all right," it said.`, why:"Not what you were hoping to read." };
  withSite(i, () => { talk(2000); nudge(0.015); G.named = G.named || { dish:f.dish, who:"the original" }; }); return { title:"The paper put the two side by side.", body:`"One of these is a ${f.name}," it said. "The other is a photograph of one."`, why:"People are coming in to order it." }; };

tale({
  id:"cameras", from:560, area:"group", safe:2,
  find: () => G.rep.standing >= 0.5 && G.cooks.length >= 2 ? {} : null,
  tell: () => ({ title:"A television company wants to live in your kitchen.", body:"Six weeks, four cameras, and somebody called a story producer.", why:"Millions of people. They will see whatever is really going on in there." }),
  choices: () => [
    { label:"Let them film everything", hint:"If the crew get on, it could make you. If they do not, that will be the show.", run(){ pullFor(1.12, 45, "people hoping to be on television"); afterwards("cameras", 80, { all:true, site:G.sites[G.active].id }); return "There is a cable across the pass and everybody is standing up very straight."; } },
    { label:"The food, not the people", hint:"Safer, and less watched.", run(){ afterwards("cameras", 80, { all:false, site:G.sites[G.active].id }); return "They filmed a lot of steam."; } },
    { label:"No cameras", hint:"The regulars will be glad.", run(){ for(const p of G.guests.filter(isRegular)) p.loyalty = clamp01(p.loyalty + 0.03); return "The story producer asked if you were sure. You were."; } }
  ]
});
THEN.cameras = d => { const i = siteAt(d.site); if(i < 0) return null; return withSite(i, () => {
  if(!d.all){ talk(1800); return { title:"You were on television.", body:"Eight minutes, mostly butter.", why:"A good many people have heard of you." }; }
  const feud = (G.bonds || []).find(b => b.kind === "feud"), hot = hired().find(p => traitOf(p) === "hothead"), sad = hired().some(p => p.morale != null && p.morale < 0.5);
  talk(5000);
  if(feud || (hot && chance("temper") < 0.6) || sad){ nudge(-0.03); pullFor(1.1, 60, "people who saw the row on television"); const who = feud ? (everyone().find(p => p.id === feud.a) || {}).name : hot ? hot.name : null;
    return { title:"You were on television, shouting.", body:`${who ? `${who} threw a pan in the second minute.` : "Nobody in the kitchen smiled for an hour."} It has been watched four million times.`, why:"Everybody has heard of you. Three points off your name." }; }
  nudge(0.03); pullFor(1.12, 120, "people who saw you on television"); return { title:"You were on television, and you were good.", body:"They kept waiting for somebody to shout. In the end they made it about that.", why:"Everybody has heard of you, and liked what they saw." }; }); };

tale({
  id:"hotel-group", from:720, area:"group", safe:2,
  find(i){ if(G.sites.length < 2) return null;
           const v = restaurantValue(i), others = G.sites.length - 1; return v.goodwill > 0 && siteProven(G.sites[i]) && others ? { site:G.sites[i].id, name:G.sites[i].name, value:v.total, price:neat(v.total + v.goodwill) } : null; },
  still: f => G.sites.length > 1 && siteAt(f.site) >= 0, gone: f => `${f.name} is no longer yours to sell.`,
  tell: f => ({ title:`A hotel group wants ${f.name}.`, body:`${formatMoney(f.price)}, everybody keeps their job, and your picture stays up for a year. It would fetch ${formatMoney(f.value)} from anybody else.`, why:"It is a good offer. It is also yours, and it works." }),
  choices: f => {
    const sold = price => { afterwards("hotel-group", 0, { site:f.site, name:f.name, price }); return `You shook hands on ${formatMoney(price)}. The papers are signed tonight.`; };
    return [
      { label:"Sell it to them", hint:"Twice the usual price for a name.", run: () => sold(f.price) },
      { label:"Ask for a quarter more", hint:"They might pay. They might also buy somebody else.", run: () => chance("haggle") < 0.45 ? sold(neat(f.price * 1.25)) : "They thanked you for your time, and bought a place by the station." },
      { label:"It is not for sale", hint:"The crew will hear that you said so.", run(){ const i = siteAt(f.site); withSite(i, () => { cheer(hired(), 0.2); hired().forEach(settled); }); return `The people at ${f.name} heard what you were offered, and what you said.`; } }
    ];
  }
});

THEN["hotel-group"] = d => { const i = siteAt(d.site); if(i < 0 || !canSellSite(i)) return null; const v = restaurantValue(i).total; sellSite(i); bankIt("sale", Math.max(0, d.price - v));
  return { title:`${d.name} belongs to somebody else now.`, body:"You went in for dinner and they gave you a bad table.", why:`${formatMoney(Math.max(d.price, v))} in the bank.` }; };

tale({
  id:"jar", from:950, area:"group", safe:2,
  find: () => G.sites[bestPlace()].rep.standing >= 0.65 ? { cost:worthOf(0.3, 30000), fee:worthOf(0.08, 9000) } : null,
  tell: f => ({ title:"A supermarket wants your sauce in a jar.", body:"Four thousand shelves. Your face would be on the lid, slightly larger than life.", why:"It sells on your name, so it will do as well as your name does, for three years." }),
  choices: f => [
    { label:`Make it yourself: ${formatMoney(f.cost)}`, hint:"The risk and most of the money are yours.", cost:f.cost, run(){ bankIt("venture", -f.cost); afterwards("jar", 360, { cost:f.cost, year:0 }); return "There is a factory in the next state that smells like your kitchen."; } },
    { label:"Let them use the name", hint:`${formatMoney(f.fee)} a year for three years. You will not control what is in it.`, run(){ bankIt("venture", f.fee); nudge(-0.015); afterwards("jar-name", 360, { fee:f.fee, year:1 }); return "The first jar arrived. It is fine. It is a jar."; } },
    { label:"No jars", hint:"No cost.", run(){ return "You kept your face."; } }
  ]
});
THEN.jar = d => { d.year++; const s = G.sites[bestPlace()].rep.standing, bad = chance("recall") < 0.12, n = bad ? 0 : neat(d.cost * (0.15 + Math.max(0, s - 0.5) * 1.1) * (0.8 + chance("jars") * 0.4)); if(n) bankIt("venture", n);
  if(bad){ nudge(-0.03); return { title:"Every jar is being taken off the shelves.", body:"Somebody found something in one. It was a label. It does not matter that it was a label.", why:"The venture is over, and three points off your name." }; }
  if(d.year < 3) afterwards("jar", 360, d); return { title:`The jars had their ${["", "first", "second", "third"][d.year]} year.`, body:s >= 0.75 ? "They cannot keep them on the shelf." : s >= 0.6 ? "They sell steadily, at eye level." : "They have been moved down to the bottom shelf.", why:`${formatMoney(n)} to you. It follows your name: ${Math.round(s * 100)} just now.${d.year < 3 ? "" : " The contract is finished."}` }; };
THEN["jar-name"] = d => { d.year++; bankIt("venture", d.fee); if(d.year < 3) afterwards("jar-name", 360, d); return { title:"The supermarket paid you for your face.", body:`${formatMoney(d.fee)}. There is less garlic in it this year.`, why:d.year < 3 ? "One more year to come." : "The contract is finished, and you did not renew it." }; };

/* -- the rival, at the end of it -- */
tale({
  id:"rival-goes", from:880, area:"group", safe:2,
  find(i){ if(!rivalOpen() || G.rival.ask || !byTheRival(G.sites[i].site) && G.sites.some(s => byTheRival(s.site))) return null;
           const r = G.rival, how = r.regard >= 25 ? "friend" : r.regard <= -20 ? "enemy" : "stranger"; return { how, who:rivalFirst(), name:r.name, place:rivalConcept().name.toLowerCase(), street:rivalSite().name, price:neat(buyoutPrice() * { friend:0.4, stranger:0.8, enemy:1.2 }[how]) }; },
  still: () => rivalOpen(), gone: () => "The rival is gone already.",
  tell: f => ({ title:`${f.name} is hanging up the apron.`,
    body:{ friend:`They came to tell you before their own staff. "I would rather it was you. I do not need what it is worth. I need it not to be a bank."`, enemy:"You heard it from the fish man. They are selling to a chain, and they made sure you would find out too late to do it cheaply.", stranger:"A sign in the window and a number to call. You never did get round to knowing each other." }[f.how],
    why:`${formatMoney(f.price)} for the room, the kitchen and the people in it. ${f.how === "friend" ? "It is worth more than twice that." : f.how === "enemy" ? "More than it is worth, and it keeps the chain out." : "About what it is worth."}` }),
  choices: f => {
    const close = bought => { const r = G.rival; r.closed = G.day; r.ask = null; r.hello = null; r.together = null; if(r.cut) r.cut.until = G.day; r.bought = bought; if(r.loan){ bankIt("lent", r.loan.amount); r.loan = null; } };
    return [
      { label:"Buy it from them", hint:`${f.how === "friend" ? "They will come in on Sundays and complain about the changes." : "A trading room, and everything in it."}`, cost:f.price,
        run(){ takeOver(rivalSite(), rivalConcept(), f.price, `${f.who}'s`, G.rival.standing); close(true); if(f.how === "friend"){ const i = G.sites.length - 1; withSite(i, () => { G.rep.standing = Math.max(G.rep.standing, 0.55); cheer(everyone(), 0.2); }); } return `You own ${f.who}'s. You have left the name over the door.`; } },
      { label:f.how === "enemy" ? "Send a card anyway" : "Help them sell it to somebody good", hint:f.how === "enemy" ? "It costs a stamp." : "The street stays the way it is, and people hear who made the calls.",
        run(){ const good = f.how !== "enemy"; if(good){ talk(600); nudge(0.005); close(false); return `A young couple have taken over from ${f.who}. They came to introduce themselves.`; }
               close(true); chainMovesIn(f); return `${f.who} sent the card back. The chain opened on Monday.`; } },
      { label:"Let it take its course", hint:f.how === "friend" ? "They will not ask twice." : "A chain will probably take it.", run(){ close(true); chainMovesIn(f); return `${f.who}'s place is a chain now. The lights are very bright.`; } }
    ];
  }
});
function chainMovesIn(f){ G.sites.forEach((s, i) => { if(s.site.name === f.street) withSite(i, () => { G.rivals = (G.rivals || 0) + 1; }); }); }

/* -- the street outside -- */
tale({
  id:"street-news", from:Infinity, area:"money", safe:1, cue:"visitor_at_door", find: () => null,
  tell: f => { const k = streetNews(f.change); return { title:k.head, body:k.body, why:`${f.where}, ${f.from > G.day ? `in about ${Math.max(1, Math.round((f.from - G.day) / 7))} weeks` : "now"}. ${(k.share || 0) > 0 ? "Rents will follow." : (k.share || 0) < 0 ? "Rents will come down with it." : "What you charge, when you open and what is on the card may all need another look."}` }; },
  choices: f => { const k = streetNews(f.change), n = worthOf(0.03, 900), wait = Math.max(0, f.from - G.day), grows = k.hours(19) > 1 || k.hours(8) > 1, law = 1200; return [
    { label:grows ? "Be the first place they hear of" : "Look after the people who will still be here", hint:grows ? "A welcome through every new door. More of them come to you, for six months." : "A letter and a drink for everybody nearby. It softens the first six months.", cost:n,
      run(){ bankIt("marketing", -n); pullFor(grows ? 1.12 : 1.08, 180, grows ? "you were the first to welcome them" : "the people nearby stood by you", wait); if(!grows) for(const p of G.guests.filter(isRegular)) p.loyalty = clamp01(p.loyalty + 0.05); talk(300); return grows ? "There will be a card from you on every new doormat." : "You wrote to everybody within four streets."; } },
    { label:"Wait and see", hint:"You can change the card, the hours and the prices when you know more.", run(){ return "You will see how it goes."; } }
  ].concat((k.share || 0) > 0 && !G.owned && !G.fixedShare ? [{ label:"Fix the rent before the landlord hears", hint:`${formatMoney(law)} for a lawyer. Today's terms for four years.`, cost:law, run(){ bankIt("events", -law); G.fixedShare = { share:rentShare(), until:G.day + 1440 }; return "Signed on a Thursday. The news was in the paper on Friday."; } }] : []); }
});

/* ---------- the Ten: a list the whole city reads, once a year ---------- */
const TEN_PLACES = ["Marrow & Vine", "The Brass Heron", "Ostra", "Little Finland", "Cinder", "The Long Table", "Pell Street Kitchen", "Noor", "Halfpenny", "The Drowned Orchard", "Saltbox", "Wren"];
/* They get better every year, so standing still is going backwards. */
function tenField(n){
  return TEN_PLACES.map((name, i) => ({ name, score:Math.min(0.93, 0.5 + i * 0.027 + 0.017 * Math.min(8, n) + (fated("ten" + name + n) - 0.5) * 0.09) }));
}
function tenScore(i){
  return withSite(i, () => { const m = G.metrics.slice(-60).filter(x => x.covers > 0); if(m.length < 40) return null;
    const parts = { name:0.55 * G.rep.standing, plate:0.27 * (m.reduce((a, x) => a + x.sat, 0) / m.length), regulars:0.12 * Math.min(1, G.guests.filter(wonRegular).length / 15), prizes:0.06 * Math.min(1, trophies() / 4) };
    return { score:Object.values(parts).reduce((a, b) => a + b, 0), weakest:[["your name in the city", 0.55 - parts.name], ["what people said about the food on the night", 0.27 - parts.plate], ["how few people come back", 0.12 - parts.regulars], ["an empty trophy shelf", 0.06 - parts.prizes]].sort((a, b) => b[1] - a[1])[0][0] }; });
}
tale({
  id:"ten-visit", from:Infinity, area:"group", safe:2, days:20, find: () => null,
  tell: f => ({ title:"The people who write the Ten are eating around the city.", body:f.off ? "You asked to be left off last year. They have not taken it personally, or at least not in writing." : f.last ? `You were ${f.last > 10 ? "not on it" : `number ${f.last}`} last year. They book under other names, and they have started already.` : "Ten restaurants, one page, once a year. Everybody claims not to read it. They book under other names.", why:"It comes out in a month." }),
  choices: f => [
    { label:"The best of everything, for a month", hint:"Nobody will know which table it is for, so it is for all of them.", cost:f.cost, run(){ bankIt("food", -f.cost); theStory().tenEdge = 0.03; return "The good butter, at every table, for thirty days."; } },
    { label:"Tell the crew who to look for", hint:"They rise to it, or they freeze.", run(){ theStory().tenEdge = chance("freeze") < 0.55 ? 0.025 : -0.03; return "Everybody is being very nice to people eating alone."; } },
    { label:"Say nothing", hint:"Let them see an ordinary night.", run(){ theStory().tenEdge = 0; return "It was an ordinary night."; } },
    { label:"Ask to be left off", hint:"No list this year. The regulars will love you for it.", run(){ theStory().tenEdge = null; G.sites.forEach((s, i) => withSite(i, () => { for(const p of G.guests.filter(isRegular)) p.loyalty = clamp01(p.loyalty + 0.06); nudge(0.004); })); return "You wrote to them and said the tables were for the people who live here."; } }
  ]
});
function publishTheTen(){
  const st = theStory(), n = st.ten.length, edge = st.tenEdge; st.tenEdge = 0;
  const last = n ? st.ten[n - 1].place : null, field = tenField(n), mine = G.sites.map((s, i) => ({ i, t:tenScore(i) })).filter(x => x.t).sort((a, b) => b.t.score - a.t.score)[0];
  if(edge === null || !mine){ st.ten.push({ day:G.day, place:null, first:field.sort((a, b) => b.score - a.score)[0].name }); return; }
  if(rivalOpen()) field.push({ name:rivalFirst() + "'s", score:0.3 + 0.6 * G.rival.standing, rival:true });
  const score = mine.t.score + (edge || 0), above = field.filter(x => x.score > score).sort((a, b) => a.score - b.score), place = above.length + 1, i = mine.i, name = G.sites[i].name || "Your restaurant";
  const top = field.concat({ name, score, you:true }).sort((a, b) => b.score - a.score).slice(0, 10).map(x => x.name);
  st.ten.push({ day:G.day, place, site:G.sites[i].id, list:top });
  withSite(i, () => {
    if(place <= 10){ talk(200 * (11 - place)); pullFor(1 + 0.012 * (11 - place), THE_YEARS.ten.passes, `number ${place} on the Ten`); cheer(hired(), 0.08); if(last == null || place <= last) nudge(0.0015 * (11 - place)); }
    if(last != null && last <= 10 && place > last){ cheer(hired(), -0.05); nudge(-0.004 * Math.min(4, place - last)); }
  });
  const passed = above[0], title = place === 1 ? `${name} is the best restaurant in the city.` : place <= 10 ? `${name} is number ${place} on the Ten.` : "The Ten is out, and you are not on it.";
  say(place <= 10 ? "good" : "warn", title);
  storyShows({ id:"ten", title, body:place === 1 ? "It says so, in print, with a photograph. Somebody has already stuck it to the walk-in door." : `${passed.name} ${passed.rival ? "came in just above you, and has already called you" : "is the one just above you"}.${last ? ` Last year you were ${last > 10 ? "nowhere" : "number " + last}.` : ""}`,
    why:place === 1 ? "Everybody else gets better every year. Next year they start by looking at you." : `What held you back most: ${mine.t.weakest}. The others get better every year.` });
}

/* ---------- the year in review ---------- */
function yearNow(){ return { day:G.day, worth:groupWorth(), standing:G.sites[bestPlace()].rep.standing, sites:G.sites.length, lost:0 }; }
const AIMS = {
  grow:   { label:"Make it bigger", hint:"A third more by this time next year.", need:"be worth a third more", ok:(was, now) => now.worth >= was.worth * 1.33, gives:{ name:1200, crew:0.08 } },
  better: { label:"Make it better", hint:"Four points on your best name, or 90 and holding.", need:"raise your best name four points", ok:(was, now) => now.standing >= Math.min(0.9, was.standing + 0.04), gives:{ stand:0.015, crew:0.1 } },
  crew:   { label:"Keep everybody", hint:"Nobody who has been here three months leaves.", need:"keep everybody", ok:was => was.lost === 0, gives:{ crew:0.3, name:400 } }
};
tale({
  id:"year-end", from:Infinity, area:"group", safe:3, find: () => null,
  tell: f => ({ title:`That was year ${wordFor(f.year)}.`, body:f.says, why:"What is next year for?" }),
  choices: () => Object.entries(AIMS).map(([id, a]) => ({ label:a.label, hint:a.hint, run(){ theStory().year.aim = id; return `Next year is for this: ${a.need}.`; } }))
    .concat({ label:"Take it as it comes", hint:"No promises.", run(){ return "You said you would see."; } })
});
function yearEnds(){
  const st = theStory(), was = st.year, now = yearNow(), year = Math.round(G.day / THE_YEARS.year), bits = [];
  let covers = 0, best = null, takings = 0;
  G.sites.forEach(s => { for(const m of s.metrics.slice(-THE_YEARS.year)){ covers += m.covers; takings += m.revenue; if(!best || m.revenue > best.n) best = { n:m.revenue, day:m.day, where:s.name }; } });
  bits.push(`${covers.toLocaleString()} dinners and ${formatMoney(takings)} taken.`);
  if(best) bits.push(`The best night was day ${best.day}: ${formatMoney(best.n)}${G.sites.length > 1 && best.where ? " at " + best.where : ""}.`);
  if(was){
    bits.push(`The company is worth ${formatMoney(now.worth)}, ${now.worth >= was.worth ? "up" : "down"} from ${formatMoney(was.worth)}.`);
    if(was.lost) bits.push(`${capital(wordFor(was.lost))} of your people left.`);
    if(was.aim){ const a = AIMS[was.aim], kept = a.ok(was, now), g = a.gives;
      bits.push(kept ? `You said you would ${a.need}, and you did.` : `You said you would ${a.need}. Not this time.`);
      if(kept){ if(g.name || g.stand) withSite(bestPlace(), () => { if(g.name) talk(g.name); if(g.stand) nudge(g.stand); }); if(g.crew) G.sites.forEach((s, i) => withSite(i, () => cheer(hired(), g.crew))); say("good", `You said you would ${a.need}, and you did.`); } }
  } else bits.push(`The company is worth ${formatMoney(now.worth)}.`);
  st.year = now;
  putOnDesk(bestPlace(), "year-end", { year, says:bits.join(" ") });
}

/* ---------- once a day, for the company ---------- */
const storyWaiting = () => G.sites.some(s => (s.threads || []).some(t => t.state === "asking" && (eventById(t.id) || {}).story));
function dealStory(){
  const st = theStory(), seen = k => st.told.includes(k), found = [];
  for(const t of STORIES){
    if(G.day < t.from || (!t.again && seen(t.id))) continue;
    for(let i = 0; i < G.sites.length; i++){
      const key = t.again ? t.id + "/" + G.sites[i].id : t.id;
      if(seen(key)) continue;
      const f = withSite(i, () => t.find(i)); if(f){ found.push({ t, i, f, key }); if(!t.again) break; }
    }
  }
  if(!found.length){ st.next = G.day + THE_YEARS.nothing; return; }
  // Shuffled, but what needed the longest past waits least once it can happen.
  const pick = found.map(x => ({ x, w:chance(x.key) + (x.t.again ? -0.5 : 0) + (x.t.soon ? 0.6 : 0) + x.t.from / 2500 })).sort((a, b) => b.w - a.w)[0].x;
  st.told.push(pick.key); st.next = G.day + yearsBetween(THE_YEARS.apart, "story" + G.day);
  putOnDesk(pick.i, pick.t.id, pick.f, pick.t.days);
}
function yearsDay(){
  const st = theStory(), Y = THE_YEARS, on = (G.day - Y.ten.on) % Y.year;
  streetsDay();
  for(const w of st.waiting.filter(w => w.day <= G.day)){
    st.waiting.splice(st.waiting.indexOf(w), 1);
    const said = THEN[w.id] && withSite(bestPlace(), () => THEN[w.id](w.data));
    if(said){ say("note", `${said.title} ${said.why}`); storyShows(Object.assign({ id:w.id }, said)); }
  }
  if(!st.year) st.year = yearNow();                        // the first morning, or the first one this save has seen
  else if(G.day % Y.year === 0) yearEnds();
  if(G.day >= Y.ten.first - Y.ten.visit && on === Y.year - Y.ten.visit) putOnDesk(bestPlace(), "ten-visit", { last:st.ten.length ? st.ten[st.ten.length - 1].place : null, off:!!st.ten.length && st.ten[st.ten.length - 1].place == null, cost:worthOf(0.03, 900) }, 20);
  if(G.day >= Y.ten.first && on === 0) publishTheTen();
  if(G.day >= st.next && !storyWaiting() && !isClosed()) dealStory();
  if(st.shows.length > 4) st.shows.splice(0, st.shows.length - 4);
}
/* The next thing to tell a player who is skipping days, or null. */
function storyNews(){ const s = theStory().shows.shift(); return s ? { kind:"story", id:s.id, title:s.title, body:s.body, why:s.why, acts:[] } : null; }

/* For any screen: what the years have left behind. */
function yearsBook(){
  const st = theStory(), out = [], add = (name, says) => out.push({ name, says });
  G.sites.forEach((s, i) => withSite(i, () => { const at = s.name || s.site.name;
    if(G.owned) add(`You own the building at ${at}`, `Bought for ${formatMoney(G.owned.price)}. No rent.`);
    if(G.fixedShare && G.fixedShare.until > G.day) add(`Fixed rent terms at ${at}`, `For another ${Math.round((G.fixedShare.until - G.day) / 30)} months.`);
    if(G.named && dishOf(G.named.dish)) add(G.named.who === "the original" ? `The original ${dishOf(G.named.dish).name}` : `${G.named.who}'s ${dishOf(G.named.dish).name}`, `People order it for the story, at ${at}.`);
    if(growerFactor() < 1) add(`A friend on a farm, for ${at}`, `${Math.round((1 - growerFactor()) * 100)}% off ingredients for another ${Math.round((G.grower.until - G.day) / 30)} months.`);
    for(const p of (G.pulls || []).filter(p => p.from <= G.day && p.until > G.day)) add(`${p.x >= 1 ? "Busier" : "Quieter"} at ${at}: ${p.why}`, `Another ${p.until - G.day} days.`);
  }));
  if(st.share) add("The crew have a share", `${Math.round(st.share * 100)}% of each month's profit. They are harder to tempt away.`);
  if(st.insured) add(st.covers === 1 ? "Insured for everything" : "Insured, up to a point", `${formatMoney(st.insured)} a month.`);
  if(st.year && st.year.aim) add(`This year: ${AIMS[st.year.aim].label.toLowerCase()}`, AIMS[st.year.aim].hint);
  const t = st.ten[st.ten.length - 1]; if(t && t.place) add(`The Ten: ${t.place <= 10 ? "number " + t.place : "not on it"}`, st.ten.map(x => x.place == null ? "–" : x.place > 10 ? "off" : x.place).join(", ") + ", year by year.");
  return out;
}
