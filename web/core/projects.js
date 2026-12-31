/* PROJECTS -- one thing you decide to get better at, for about three weeks.
   The bar comes from your own last three weeks, so carrying on as you are is not enough. A project is
   offered, never imposed; one at a time for the whole company; each success leaves a habit behind for
   good. Two questions come up along the way: whether to tell people, and one temptation.
   Load after career.js. No page code, and no chance of its own beyond S.eventLuck. */
"use strict";

const PROJECT = {
  minDay: 8, nights: 21, rest: 6,
  // The first few are a week long, and count against the only week you have.
  early:{ until:45, nights:8, look:7, tempt:4 }, declined: 25, again: 150,
  lift: 0.35,                 // the share of your ordinary misses you have to turn into hits
  stakesNight: 7, temptNight: 13,
  win: { talk:600, stand:0.01, crew:0.08 }, lose: { crew:-0.03 },
  loudWin: { talk:1400, stand:0.02 }, loudLose: { stand:-0.025 }
};
const recentNights = n => G.metrics.filter(m => m.covers > 0).slice(-(n || 21));
function middle(list){ const s = list.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; }
const lostToWait = m => (m.walkouts + m.balkWait) / Math.max(1, m.covers + m.walkouts + m.balkWait);
const oneOf = n => `${n} night${n === 1 ? "" : "s"}`;

/* count: "nights" that clear the bar, a running "total", or "once".
   bar(rows): what a good night is, or null if this is no use to you now.   hit(row, p): did tonight count
   helps: what the player can actually do about it.                         habit: what is left behind.    */
const PROJECTS = [
  { id:"pace", name:"Nobody waits", count:"nights",
    bar: rows => { const usual = middle(rows.map(lostToWait)); return usual >= 0.05 ? usual * 0.6 : null; },
    hit: (m, p) => lostToWait(m) <= p.bar,
    pitch: p => `Keep the guests lost to the wait under ${Math.max(1, Math.round(p.bar * 100))}% of the room.`,
    helps: "More hands at the pinch, a shorter card, or fewer people through the door.",
    habit: "Quick on the pass: a tenth fewer mistakes, for good.", known:"nobody waits here",
    tempt: { title:"A coach party of sixteen wants to come in now.", body:"All of it money. None of it good for the queue.",
      yes:{ label:"Take them all", hint:"Sixteen covers. Tonight will not count.",
            run(S, p){ const t = seatExtra(S, 16, 0); sour(S, 0.97); p.void = G.day; return `Took the coach: ${formatMoney(t.bill)}. So much for tonight.`; } },
      half:{ label:"Take eight of them", hint:"Half the money. The kitchen might cope.",
            run(S){ const t = seatExtra(S, 8, 0); return `Eight of the coach party got a table: ${formatMoney(t.bill)}.`; } },
      no:{ label:"Send them down the street", hint:"The crew see that you meant it.",
            run(){ cheer(hired(), 0.03); return "Sent the coach away. The kitchen noticed."; } } } },

  { id:"packed", name:"Fill the room", count:"nights",
    bar: rows => { const usual = middle(rows.map(m => m.covers)), lost = middle(rows.map(m => m.noTable + m.balkWait));
                   return usual >= 15 && lost < usual * 0.25 ? Math.ceil(usual * 1.12) : null; },
    hit: (m, p) => m.covers >= p.bar,
    pitch: p => `Serve ${p.bar} covers or more in a night.`,
    helps: "Advertising, a kinder price, or something new on the card.",
    habit: "A room people look into: a few more come in off the street, for good.", known:"always looks full",
    tempt: { title:"A company wants to rent half the room tonight.", body:"A flat fee, paid now, and your own guests turned away at the door.",
      yes:{ label:"Take the fee", hint:"Money for certain. Tonight will not count.",
            run(S, p){ const fee = Math.round(middle(recentNights().map(m => m.revenue)) * 0.45 / 10) * 10; earn(fee); sour(S, 0.96); p.void = G.day;
                       return `Rented out half the room for ${formatMoney(fee)}.`; } },
      half:{ label:"Give them the back table", hint:"Eight of them at half price. They still count.",
            run(S){ const t = seatExtra(S, 8, 0.5); return `Eight at the back table paid ${formatMoney(t.bill / 2)}.`; } },
      no:{ label:"Say the room is for guests", hint:"People hear about that sort of answer.",
            run(){ talk(300); return "Turned the money down. Word got around, kindly."; } } } },

  { id:"delight", name:"Send them home happy", count:"nights",
    bar: rows => { const usual = middle(rows.map(m => m.sat)); return usual > 0 && usual < 0.85 ? +(usual + 0.025).toFixed(3) : null; },
    hit: (m, p) => m.sat >= p.bar,
    pitch: p => `Have the room rate the night ${(p.bar * 5).toFixed(1)} out of 5 or better.`,
    helps: "Better ingredients, a fairer price, a second pair of hands, or a room that is less tired.",
    habit: "People come back: strangers become regulars more often, for good.", known:"they remember you here",
    tempt: { title:"One of the crew needs tonight off.", body:"Family. They would not ask if it did not matter.",
      yes:{ label:"Let them go and work short", hint:"They will not forget it. The room will feel it.",
            run(S){ cheer(hired(), 0.08); sour(S, 0.95); return "Worked a hand short tonight. The crew thought better of you for it."; } },
      half:{ label:"Pay somebody to cover ($90)", hint:"Everybody is looked after, except the till.",
            run(){ spend(90); cheer(hired(), 0.04); return "Paid for cover, and nobody at the tables knew."; } },
      no:{ label:"Ask them to stay", hint:"A full crew tonight, and a long memory.",
            run(){ cheer(hired(), -0.07); return "They stayed, and did not say much."; } } } },

  { id:"waste", name:"Waste nothing", count:"nights",
    bar: rows => { const usual = middle(rows.map(m => m.spoiled)); return usual >= 12 ? Math.round(usual * 0.7) : null; },
    hit: (m, p) => m.spoiled <= p.bar,
    pitch: p => `Throw out no more than ${formatMoney(p.bar)} of food in a day.`,
    helps: "Take off the dishes hardly anybody orders, or sell more of them.",
    habit: "Everything dated and used: food keeps a bit longer, for good.", known:"nothing goes in the bin",
    tempt: { title:"A supplier has a pallet of fish going cheap.", body:"Half price if you take all of it tonight. You cannot possibly sell it in time.",
      yes:{ label:"Take it and sell it on", hint:"$180 in your pocket. Tonight will not count.",
            run(S, p){ earn(180); p.void = G.day; return "Sold most of the pallet on for $180. The rest went in the bin."; } },
      half:{ label:"Buy a crate for the staff ($40)", hint:"A proper meal before service.",
            run(){ spend(40); cheer(hired(), 0.05); return "The crew ate very well tonight."; } },
      no:{ label:"Not this month", hint:"That is the whole point.", run(){ return "Turned down the cheap fish."; } } } },

  { id:"rescue", name:"Make them love it", count:"total",
    dish(){ const on = RECIPES.filter(r => G.onMenu.has(r.id) && r.cat !== "drink" && usualSales(r.id) >= 1.5);
            return on.length < 3 ? null : on.sort((a, b) => usualSales(a.id) - usualSales(b.id))[0].id; },
    bar: (rows, p) => p.dish ? Math.ceil(usualSales(p.dish) * nightsOf(p) * 1.3) : null,
    gain: (m, p) => (G.dishHistory[p.dish] || []).slice(-1)[0] || 0,
    pitch: p => `Sell ${p.need} plates of the ${dishOf(p.dish).name}, the dish people overlook.`,
    helps: "Its price, what goes on the plate, or featuring it on the card.",
    habit: "It has a following: people order it more, for good.", known:"famous for a dish nobody used to order",
    tempt: { title:"A table wants to know what is good tonight.", body:"Six of them, happy to be told.",
      yes:{ label:"Send the dish out free", hint:"Six more people who have tried it. You pay for it.",
            run(S, p){ const cost = Math.round(plateCost(dishOf(p.dish)) * 6); spend(cost); p.got += 6; return `Six plates of the ${dishOf(p.dish).name} on the house (${formatMoney(cost)}).`; } },
      half:{ label:"Talk them into it", hint:"Might sell six. Might sound desperate.",
            run(S, p){ if(S.eventLuck() < 0.5){ p.got += 6; return "All six ordered it, and paid."; } sour(S, 0.98); return "They ordered something else."; } },
      no:{ label:"Tell them the truth", hint:"Your best plate, whatever it is.",
            run(){ talk(200); const b = bestSeller(); return `Sent them to the ${b ? b.name : "special"}. They were glad you did.`; } } } },

  { id:"record", name:"The best night ever", count:"once",
    bar: rows => { const all = G.metrics.map(m => m.revenue), best = Math.max(...all), lately = Math.max(...rows.map(m => m.revenue));
                   return best > 0 && lately < best * 1.001 && all.lastIndexOf(best) < all.length - 10 ? Math.ceil(best * 1.02 / 10) * 10 : null; },
    hit: (m, p) => m.revenue >= p.bar,
    pitch: p => `Take ${formatMoney(p.bar)} in one night. Nothing you have done has beaten it.`,
    helps: "A dearer card, a fuller room, and picking up every big table that asks.",
    habit: "The framed receipt: people are harder to tempt away, for good.", known:"has the framed receipt by the till",
    tempt: { title:"A wedding party is looking for somewhere, right now.", body:"Twenty people, dressed up and starving. It could be the night.",
      yes:{ label:"Everything stops for them", hint:"Twenty covers. The rest of the room will wait.",
            run(S){ const t = seatExtra(S, 20, 0); sour(S, 0.92); return `The wedding took over the room: ${formatMoney(t.bill)}.`; } },
      half:{ label:"Fit in ten", hint:"Half of it, and a calmer night.",
            run(S){ const t = seatExtra(S, 10, 0); sour(S, 0.98); return `Ten of the wedding found seats: ${formatMoney(t.bill)}.`; } },
      no:{ label:"Look after who is here", hint:"The room stays as good as it was.",
            run(){ talk(150); return "The wedding went elsewhere. Nobody at the tables was rushed."; } } } },

  /* Harder ones, for a place that has already got better at something. */
  { id:"quiet", name:"Make the dead nights live", count:"nights", nightsOnly:m => slowNight(m.day),
    needs:() => habitCount() >= 1 && hard("swing") > 0,
    bar: rows => { const slow = rows.filter(m => slowNight(m.day)).map(m => m.covers), rest = rows.filter(m => !slowNight(m.day)).map(m => m.covers);
                   return slow.length >= 6 && middle(rest) >= 20 && middle(slow) < middle(rest) * 0.85 ? Math.ceil(middle(slow) * 1.12) : null; },
    hit: (m, p) => slowNight(m.day) && m.covers >= p.bar,
    pitch: p => `Serve ${p.bar} or more on the nights nobody goes out.`,
    helps: "A kinder price, advertising, or a dish worth coming out in the rain for.",
    habit: "People have a reason to come on a slow night: the dips are half as deep, for good.", known:"full on a Monday",
    tempt: { title:"A quiz league wants a home for its slow nights.", body:"Thirty people who drink slowly and argue about rivers.",
      yes:{ label:"Give them the back room", hint:"They count. They are not quiet.",
            run(S){ const t = seatExtra(S, 12, 0.4); sour(S, 0.97); return `The quiz took twelve seats and spent ${formatMoney(t.bill * 0.6)}.`; } },
      half:{ label:"Once, to see ($60 for a prize)", hint:"A night people will mention.", run(){ spend(60); talk(300); return "The quiz was a riot. Nobody knew the third-longest river."; } },
      no:{ label:"This is a restaurant", hint:"The regulars will be relieved.", run(){ cheer(hired(), 0.02); return "No quiz. Somebody at the pass said thank you."; } } } },

  { id:"heir", name:"Somebody who could run it", count:"total",
    needs:() => habitCount() >= 2,
    who(){ const boss = managerOf(), p = hired().filter(p => p !== boss && p.skill < 0.85).sort((a, b) => b.skill - a.skill)[0]; return p ? p.id : null; },
    bar: (rows, p) => p.who ? 21 : null,
    gain: (m, p) => { const x = staffById(p.who); if(!x) return 0; const good = m.sat >= 0.6 && (x.morale == null ? 0.8 : x.morale) >= 0.6; if(good) x.skill = clamp01(x.skill + 0.004); return good ? 1.6 : 0.6; },
    pitch: p => `Bring on ${nameOfStaff(p.who)}: good nights, in good heart.`,
    helps: "Happy staff and a room that goes home happy. Teaching goes nowhere in a bad mood.",
    habit: "This place grows its own: everybody here learns a quarter faster, for good.", known:"where good people start",
    tempt: { title:"Tonight's trainee has asked to run the pass alone.", body:"They are nearly ready. Nearly.",
      yes:{ label:"Let them", hint:"It counts double, or it is a long night.",
            run(S, p){ if(S.eventLuck() < 0.6){ p.got += 3; return "They ran it, and nobody at the tables knew."; } sour(S, 0.95); return "It came apart at eight. They stayed to clean down, and learned a lot."; } },
      half:{ label:"Stand next to them", hint:"Slower, safer.", run(S, p){ p.got += 1; return "Stood beside them all night and said almost nothing."; } },
      no:{ label:"Not yet", hint:"They will take it hard.", run(S, p){ const x = staffById(p.who); if(x) cheer([x], -0.06); return "Told them soon. They have heard soon before."; } } } },

  { id:"alike", name:"The same good night everywhere", count:"nights",
    needs:() => G.sites.length >= 2,
    bar(){ const each = G.sites.map(s => middle(s.metrics.slice(-21).map(m => m.sat))); return G.sites.every(s => s.metrics.length >= 14) && Math.max(...each) < 0.9 ? +(Math.min(...each) + 0.02).toFixed(3) : null; },
    hit: (m, p) => G.sites.every(s => { const x = s.metrics[s.metrics.length - 1]; return x && x.sat >= p.bar; }),
    pitch: p => `Every restaurant you own rated ${(p.bar * 5).toFixed(1)} or better on the same night. The weakest one decides.`,
    helps: "Look at the weakest room first: its staff, its ingredients, its prices.",
    habit: "One standard: new restaurants of yours start better known, for good.", known:"never lets you down, whichever door",
    tempt: { title:"Your best cook has offered to spend a week at the weakest place.", body:"Which leaves this one without its best cook tonight.",
      yes:{ label:"Send them", hint:"This room feels it. The other one learns.",
            run(S, p){ sour(S, 0.96); p.got += 1; return "Sent the best cook across. The other kitchen has started labeling things."; } },
      half:{ label:"Send the recipes instead", hint:"Better than nothing.", run(){ cheer(hired(), 0.02); return "Sent the recipes, with the grease still on them."; } },
      no:{ label:"Keep them here", hint:"This is the room people judge you by.", run(){ return "Kept the best cook where they are."; } } } }
];
const habitCount = () => Object.keys(G.habits || {}).length;
const slowNight = day => (G.site.id === "business-district" ? WEEK.offices : WEEK.street)[day % 7] < -0.1;
const nameOfStaff = id => (staffById(id) || { name:"whoever is coming up" }).name;
const habitDip = () => hasHabit("quiet") ? 0.5 : 1;
const habitLearn = () => hasHabit("heir") ? 1.25 : 1;
const habitAlike = () => G.sites.some(s => s.habits && s.habits.alike) ? 0.06 : 0;
const nightsOf = p => p.nights || PROJECT.nights;
const projectById = id => PROJECTS.find(p => p.id === id);
const hasHabit = id => !!(G.habits && G.habits[id]);

/* What the habits do, read by the rules. */
const habitMistakes = () => (hasHabit("pace") ? 0.9 : 1) * touch("mistakes");
const habitDraw     = () => (hasHabit("packed") ? 1.03 : 1) * touch("draw");
const habitAdopt    = () => (hasHabit("delight") ? 1.3 : 1) * touch("adopt");
const habitKeeps    = () => (hasHabit("waste") ? 1.15 : 1) * touch("keeps");
const habitLeaves   = () => (hasHabit("record") ? 0.9 : 1) * touch("leaves");
const habitPull     = id => (G.habits && G.habits.rescue === id ? 1.2 : 1) * namedPull(id);

/* Each no in a row doubles the wait. Starting one, from anywhere, resets it. */
function askAgain(){
  const t = G.projectsTried || (G.projectsTried = {});
  if(G.day < PROJECT.early.until) return later("project-next", PROJECT.early.until - G.day);     // too soon to hold it against you
  later("project-next", PROJECT.declined * Math.pow(2, Math.min(3, t.refused || 0)));
  t.refused = (t.refused || 0) + 1;
}
function projectAnywhere(){ return G.sites.find(s => s.project) || null; }

/* What this project would ask of the restaurant you are looking at, or null. */
function planProject(kind){
  const rows = recentNights();
  const young = G.day < PROJECT.early.until, nights = young ? PROJECT.early.nights : PROJECT.nights;
  if(rows.length < (young ? PROJECT.early.look : 14)) return null;
  const p = { id:kind.id, from:G.day, nights, left:nights, got:0, need:1, loud:false };
  if(kind.needs && !kind.needs()) return null;
  if(kind.who){ p.who = kind.who(); if(!p.who) return null; }
  if(kind.dish){ p.dish = kind.dish(); if(!p.dish) return null; }
  p.bar = kind.bar(rows, p);
  if(p.bar == null) return null;
  if(kind.count === "nights"){
    const able = kind.nightsOnly ? rows.filter(kind.nightsOnly).length / rows.length * nights : nights;      // how many could count at all
    const usual = kind.id === "alike" ? able * 0.3 : rows.filter(m => kind.hit(m, p)).length / rows.length * nights;
    if(usual > able * 0.55) return null;                    // you do this already
    p.need = Math.ceil(usual + (able - usual) * PROJECT.lift);
  } else if(kind.count === "total") p.need = p.bar;
  return p;
}
function projectOffers(){
  if(projectAnywhere() || G.day < PROJECT.minDay || isClosed()) return [];
  return PROJECTS.filter(k => !(G.projectsTried || {})[k.id] || G.day - G.projectsTried[k.id] >= PROJECT.again)
                 .map(k => ({ k, p:planProject(k) })).filter(x => x.p)
                 .map(({ k, p }) => ({ id:k.id, name:k.name, says:k.pitch(p), target:targetOf(k, p), helps:k.helps, habit:habitSays(k, p) }));
}
/* Doing it twice is for the name: the habit is already there. */
function habitSays(k, p){ return hasHabit(k.id) && (k.count !== "total" || G.habits[k.id] === p.dish) ? "You have this habit already. This time it is for the name." : k.habit; }
function targetOf(k, p){
  return k.count === "nights" ? `${oneOf(p.need)} out of the next ${nightsOf(p)}`
       : k.count === "total" ? `within ${nightsOf(p)} nights` : `once, within ${nightsOf(p)} nights`;
}
function startProject(id){
  const k = projectById(id), p = k && !projectAnywhere() && G.day >= PROJECT.minDay ? planProject(k) : null;
  if(!p) return false;
  p.was = { price:pricePosition(), ads:!!G.campaign };
  G.project = p;
  for(const t of (G.threads || []).filter(t => t.id === "project-next")) closeEntry(t, "done", null);
  Object.assign(G.projectsTried || (G.projectsTried = {}), { [id]:G.day, refused:0 });
  didThat(`${siteLabel()}New project: ${k.name}. ${k.pitch(p)} ${targetOf(k, p)[0].toUpperCase() + targetOf(k, p).slice(1)}.`);
  return true;
}
function dropProject(){
  if(!G.project) return false;
  didThat(`${siteLabel()}Let the project go: ${projectById(G.project.id).name}.`);
  G.project = null; askAgain();
  return true;
}
/* For any screen: the project running at this restaurant, ready to show. */
function projectBook(){
  const p = G.project; if(!p) return null;
  const k = projectById(p.id);
  return { id:p.id, name:k.name, says:k.pitch(p), got:p.got, need:p.need, left:p.left, loud:p.loud, helps:k.helps, habit:habitSays(k, p),
           share:clamp01(p.got / p.need), line:projectLine(k, p), tonight:p.tonight || null };
}
function projectLine(k, p){
  const left = `${oneOf(p.left)} left`;
  return k.count === "nights" ? `${p.got} of ${oneOf(p.need)}, ${left}.` : k.id === "heir" ? `${Math.round(clamp01(p.got / p.need) * 100)}% of the way, ${left}.` : k.count === "total" ? `${p.got} of ${p.need} plates, ${left}.` : `Not yet. ${left}.`;
}
function habitBook(){ return Object.keys(G.habits || {}).map(id => ({ id, name:projectById(id).name, known:projectById(id).known, habit:projectById(id).habit })); }

/* Close of the night, once its row is in the books. */
function projectAfterService(){
  G.projectNews = null;
  const p = G.project;
  if(!p){
    // Somebody suggests the next thing, at the restaurant that has had the fewest.
    if(G.day >= PROJECT.minDay && !projectAnywhere() && !G.sites.some(s => (s.threads || []).some(t => t.id === "project-next"))){
      const count = s => Object.keys(s.habits || {}).length;
      if(!G.sites.some(s => count(s) < count(G.sites[G.active]))) later("project-next", 1);
    }
    return;
  }
  const k = projectById(p.id), row = G.metrics[G.metrics.length - 1];
  if(!row || !row.covers) return;                       // the doors stayed shut: not held against you
  p.left--;
  const was = p.got;
  if(k.count === "total"){ p.got = Math.round((p.got + k.gain(row, p)) * 10) / 10; p.tonight = k.id === "heir" ? (p.got - was > 1 ? "A good night to learn on" : "They got through it") : `${p.got - was} tonight`; }
  else {
    const ok = p.void !== G.day && k.hit(row, p);
    if(ok) p.got++;
    p.tonight = ok ? "Tonight counted" : p.void === G.day ? "Tonight did not count" : "Not tonight";
  }
  const night = nightsOf(p) - p.left, short = nightsOf(p) < 14;     // a week is too short for both questions
  if(!short && night === PROJECT.stakesNight) later("project-stakes", 1, { from:p.from });
  if(night === (short ? PROJECT.early.tempt : PROJECT.temptNight)) later("project-tempt", 1, { from:p.from });
  if(p.got >= p.need) return endProject(true);
  if(p.left <= 0 || (k.count === "nights" && p.got + p.left < p.need)) return endProject(false);
  G.projectNews = { day:G.day, line:`${k.name}: ${p.tonight.toLowerCase()}. ${projectLine(k, p)}` };
}
/* What you changed for it and may have forgotten. A price cut left on for good costs more than any prize. */
function leftOver(p){
  if(!p.was) return "";
  return (pricePosition() < p.was.price * 0.98 ? " Your prices are still lower than when you started." : "") +
         (G.campaign && !p.was.ads ? " You are still paying for advertising." : "");
}
function endProject(won){
  const p = G.project, k = projectById(p.id), x = PROJECT;
  G.project = null;
  if(won){
    const says = hasHabit(p.id) && habitSays(k, p) !== k.habit ? "" : ` ${k.habit}`;
    (G.habits || (G.habits = {}))[p.id] = p.dish || G.day;
    talk(x.win.talk + (p.loud ? x.loudWin.talk : 0)); nudge(x.win.stand + (p.loud ? x.loudWin.stand : 0)); cheer(hired(), x.win.crew);
    const line = `${k.name}: done, with ${oneOf(p.left)} to spare.` + says + leftOver(p);
    G.projectNews = { day:G.day, line, won:true };
    say("good", siteLabel() + line + (p.loud ? " Everybody who read about it saw you do it." : ""));
  } else {
    cheer(hired(), x.lose.crew); if(p.loud) nudge(x.loudLose.stand);
    const line = `${k.name}: ` + (k.count === "once" ? "it did not happen this time." : `${p.got} of ${p.need}. Not this time.`) + leftOver(p);
    G.projectNews = { day:G.day, line, won:false };
    say("warn", siteLabel() + line + (p.loud ? " And everybody knew you were trying." : " Nobody outside the kitchen knew."));
  }
  later("project-next", x.rest);
}

const thisProject = f => G.project && G.project.from === f.from ? G.project : null;
HOUSE_EVENTS.push(
  { id:"project-next", follow:true, waits:true, safe:0, best:0, area:"plans", place:"pass",
    lapse(){ askAgain(); return null; },
    when(S, d){
      if(projectAnywhere()) return { over:true };
      if(d && d.offers) return d;
      const all = projectOffers(), offers = [];
      while(all.length && offers.length < 2) offers.push(all.splice(Math.floor(S.eventLuck() * all.length), 1)[0]);
      if(!offers.length) later("project-next", 10);
      return offers.length ? { offers } : { over:true };
    },
    tell: f => ({ title:"What should this place get better at?", safe:f.offers.length,      // the last answer, "nothing"
      body: G.day < PROJECT.early.until ? "Nobody has got lost on the way to the walk-in lately. The crew are asking what to work on first."
                                        : "The room runs itself most nights now. The crew are asking what you want to work on next.",
      why: (G.day < PROJECT.early.until ? "Eight nights, measured against the ones so far." : "Three weeks, measured against your own last three.") + (f.offers.length > 1 ? " There are more on the Service tab." : "") }),
    choices: (S, f) => f.offers.map(o => ({ label:o.name, hint:`${o.says} ${o.target[0].toUpperCase() + o.target.slice(1)}.`,
        run(){ return startProject(o.id) ? `You are working on it: ${o.name.toLowerCase()}.` : "The moment had passed."; } }))
      .concat({ label:"Nothing just now", hint:"They will ask again some other time. You can always start one yourself.", run(){ askAgain(); return "No project for now."; } }) },
  { id:"project-stakes", follow:true, safe:1, area:"plans", place:"phone",
    when: (S, f) => thisProject(f) && !thisProject(f).loud ? { name:projectById(G.project.id).name, line:projectLine(projectById(G.project.id), G.project) } : { over:true },
    tell: f => ({ title:"The local paper has heard what you are trying to do.", body:`${f.name}. ${f.line} They would like to print it, and come back at the end.`,
      why:"You can see how it is going. How sure are you?" }),
    choices: (S, f) => [
      { label:"Let them print it", hint:"Three times the talk if you manage it. Your name takes the knock if you do not.",
        run(){ const p = thisProject(f); if(p) p.loud = true; return "It is in the paper. Everybody knows now."; } },
      { label:"Keep it in the kitchen", hint:"No more to win, nothing to lose.", run(){ return "Kept it quiet."; } },
      { label:"Call it off", hint:"No harm done. Nothing gained.", run(){ dropProject(); return "Let it go for now."; } } ] },
  { id:"project-tempt", follow:true, safe:2, best:1, area:"plans",
    when(S, f){ const p = thisProject(f); return p ? { pid2:p.id, line:projectLine(projectById(p.id), p) } : { over:true }; },
    tell(f){ const t = projectById(f.pid2).tempt; return { title:t.title, body:t.body, why:`${projectById(f.pid2).name}: ${f.line}` }; },
    choices(S, f){ const t = projectById(f.pid2).tempt;
      return [t.yes, t.half, t.no].map(c => ({ label:c.label, hint:c.hint, run:() => c.run(S, thisProject(f) || { got:0 }) })); } }
);
