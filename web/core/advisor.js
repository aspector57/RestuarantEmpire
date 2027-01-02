/* THE ADVISOR, as the player hears it. rules.js finds what is wrong (advise); this decides what is worth saying, says it once,
   and lays out what could be done about it. It never says which is right.

   Every option is tried before it is offered: the change is made, tomorrow is forecast, and the change is taken back.
   So "about $900 a month better" is what the same rules expect, not a rule of thumb. */
const CAPACITY = new Set(["kitchen", "brigade", "floorstaff", "room", "roomtight", "walkouts", "grow"]);
const PRICING = ["underpriced", "price", "aheadofname"];
const ADVICE = {
  modest:0.85,          // the forecast runs a little high, so what is promised is a little lower
  declined:30,          // days a "not now" lasts; twice as long each time it is said again
  worse:1.6,            // unless it has got this much worse
  settle:{ price:21, ads:30, size:10, hours:30, look:60, pace:30 },     // days before it speaks of the same thing again
  standUp:180,          // days a new restaurant gets before the next is mentioned
  worth:300,            // a month: less than that is within a guess of nothing
  now:3, later:2        // how many things at once
};
const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/* Why it works that way, for somebody who has not run a restaurant. One idea each. */
const LESSONS = {
  capacity:"A restaurant can only serve as many as its slowest part. Making any other part bigger changes nothing but the bills.",
  hours:"You pay for every hour you are open, whether anybody comes or not.",
  menu:"People decide by looking at the menu. If it has nothing for this hour, they never come in.",
  thincard:"A second choice brings in the guest who did not want the first.",
  price:"A higher price earns more from each guest and brings fewer of them. The best price is where those two cancel out.",
  underpriced:"A higher price earns more from each guest and brings fewer of them. The best price is where those two cancel out.",
  foodcost:"Most restaurants spend about a third of what they take on ingredients. Much more than that and a busy night still loses money.",
  prime:"Food and wages together are most of what a restaurant spends. Rent and everything else has to come out of what they leave.",
  waste:"Food you throw away was paid for too. A dish nobody orders costs you every week.",
  runway:"Restaurants close because they run out of cash, often while they are busy. Wages come every week; a table is paid for once.",
  committed:"A monthly bill is a promise. It has to be earned again every month, also the bad ones.",
  unheard:"Being unknown and being disliked look the same from inside an empty room. Advertising only helps with the first.",
  expand:"A second restaurant is a second set of everything that can go wrong, and you can only stand in one.",
  broken:"A broken machine works at half speed, and everybody behind it in the queue waits.",
  losing:"Closing the one that loses money is not failing. Paying for it with the one that earns is how both go.",
  loan:"Interest is charged on what you still owe, so paying early costs less.",
  menuwide:"Every extra dish slows every plate a little: more to prepare, more to remember."
};

/* ---------- trying something without doing it ---------- */
/* What a night leaves after everything that grows with it: the landlord's share, card fees, extra hands, payroll tax. */
const nightlyTake = f => f.revenue * (1 - (G.owned ? 0 : rentShare()) - RUNNING.cardFeeShare) - f.food - f.labor * (1 + RUNNING.payrollTaxShare)
  - f.covers * RUNNING.suppliesPerCover - handsBill(f.covers, f.revenue);
function tryOut(change){
  const keep = { cash:G.cash, seats:G.seats, floorArea:G.floorArea, cooks:G.cooks, servers:G.servers, stations:G.stations, onMenu:G.onMenu, prices:G.prices, windows:G.windows };
  G.cooks = G.cooks.slice(); G.servers = G.servers.slice(); G.onMenu = new Set(G.onMenu); G.prices = Object.assign({}, G.prices);
  G.stations = Object.fromEntries(Object.entries(G.stations).map(([k, v]) => [k, v.slice()]));
  try { change(); return forecastDay(); } finally { Object.assign(G, keep); }
}
/* Who is asking for work. The skill is what they say it is: nobody knows until they have worked a night. */
const lookingFor = role => (G.applicants || []).filter(p => p.role === role);
const asClaimed = p => Object.assign({}, p, { skill:p.claim });          // it knows no more than the CV says
const unitOf = e => ({ id:e.id, speed:e.speed, foot:e.foot, capacity:e.capacity || 0, holds:e.holds || 1, fitted:G.day });

/* ---------- too many people for the restaurant ---------- */
function lostLately(){
  const nights = G.metrics.slice(-7), shifts = {};
  const sum = k => nights.reduce((a, m) => a + (m[k] || 0), 0);
  for(const m of nights) for(const name in m.shifts || {}){ const k = `${DAY_NAMES[m.day % 7]} ${name.toLowerCase()}`; shifts[k] = (shifts[k] || 0) + m.shifts[name].lost; }
  const worst = Object.entries(shifts).sort((a, b) => b[1] - a[1])[0] || null;
  const wait = Math.round(sum("balkWait") * AVG_PARTY), full = Math.round(sum("noTable") * AVG_PARTY), gaveUp = sum("walkouts");
  return { nights:nights.length, wait, full, gaveUp, all:wait + full + gaveUp, covers:sum("covers"), worst };
}
/* Everything that might help, each tried. Two at once where one alone only moves the queue. */
function capacityOptions(){
  const before = forecastDay(), base = nightlyTake(before), bind = bindingConstraint(daypartAt(G.windows[0] ? G.windows[0].from : 19));
  const lim = passLimit(daypartAt(G.windows[0] ? G.windows[0].from : 19)), out = [], moves = {};
  const table = FURNITURE.filter(f => freeArea() >= f.foot * 10 && G.cash >= f.perSeat * 10).sort((a, b) => a.perSeat - b.perSeat)[0];
  const addTables = f => { G.seats += 10; };
  if(lim && lim.kind === "station"){
    const good = bestFor(lim.station), cheap = cheapestFor(lim.station), swap = upgradeFor(lim.station);
    for(const e of new Set([good, cheap].filter(Boolean))) moves["machine-" + e.id] = { label:`Buy a ${e.name}`, cost:e.cost, foot:e.foot, change:() => { (G.stations[e.station] = (G.stations[e.station] || []).concat(unitOf(e))); }, act:() => buyEquip(e), but:`Takes ${e.foot} sq ft.` };
    if(!good && swap) moves.swap = { label:`Swap a ${swap.from.name} for a ${swap.to.name}`, cost:swap.to.cost - Math.round(swap.from.cost * RESALE_RATE), change:() => { const l = G.stations[swap.station], i = l.findIndex(u => u.id === swap.from.id); l.splice(i, 1, unitOf(swap.to)); }, act:() => swapEquip(swap.from, swap.to), but:"Takes no more floor than the old one." };
  }
  const list = role => role === "cook" ? G.cooks : G.servers;
  for(const role of ["cook", "server"]){
    const tried = lookingFor(role).map(p => ({ p, take:nightlyTake(tryOut(() => { list(role).push(asClaimed(p)); if(table && role === "server") addTables(table); })) })).sort((a, b) => b.take - a.take)[0];
    if(!tried) continue;
    const p = tried.p;
    moves[role] = { label:`Hire ${p.name}, ${role}`, who:p.name, cost:0, monthly:Math.round(p.wage * openHours() * 30), change:() => { list(role).push(asClaimed(p)); }, act:() => takeOn(p),
      but:`$${p.wage.toFixed(2)} an hour, busy or not. The CV says "${reads(p.claim)}"; the first few nights will tell you.` };
  }
  if(table) moves.tables = { label:`Ten more seats, ${table.name.toLowerCase()}`, cost:table.perSeat * 10, foot:table.foot * 10, change:() => addTables(table), act:() => buySeats(table), but:"More people in the room is more people waiting on the kitchen." };
  if(canExtend() && !table) moves.extend = { label:`Extend the building, and ten seats in it`, cost:extendCost() + FURNITURE[0].perSeat * 10, change:() => { G.floorArea += EXTEND_BY; addTables(); }, act:() => { extendBuilding(); buySeats(FURNITURE[0]); }, but:"The most expensive floor there is, and it cannot be sold back." };
  const card = RECIPES.filter(r => G.onMenu.has(r.id) && r.cat !== "drink");
  if(card.length > 2){ const slow = card.filter(r => !leavesThin(r.id) && !changedLately(r.id)).filter(r => !lim || lim.kind !== "station" || r.station === lim.station).sort((a, b) => b.prep / stationSpeed(b.station) - a.prep / stationSpeed(a.station))[0];
    if(slow) moves.simplify = { label:`Take the ${slow.name} off`, cost:0, free:true, change:() => { G.onMenu.delete(slow.id); }, act:() => { G.onMenu.delete(slow.id); noteDecision(slow.id, "taken off to speed the kitchen up"); }, but:`It is the slowest thing on that station. Whoever came for it may not come${G.sold[slow.id] ? `; it has sold ${G.sold[slow.id]}` : ""}.` }; }
  moves.dearer = { label:"Raise every price by a tenth", cost:0, free:true, change:() => { for(const id of G.onMenu) G.prices[id] *= 1.1; }, act:() => { for(const id of G.onMenu) G.prices[id] = Math.round(G.prices[id] * 110) / 100; noteDecision("__card", "every price up by a tenth"); G.suggest = null; }, but:"Fewer come, and those who do pay more. Some regulars will mind." };

  const measure = m => { const f = tryOut(m.change); m.covers = Math.round((f.covers - before.covers) * ADVICE.modest); m.month = Math.round((nightlyTake(f) - base) * 30 * (nightlyTake(f) > base ? ADVICE.modest : 1) / 10) * 10; return m; };
  if(triedLately("capacity:dearer")) delete moves.dearer;
  for(const k in moves) measure(moves[k]);
  const pair = (a, b, label) => { if(!moves[a] || !moves[b] || moves[a].cost + moves[b].cost > G.cash || (moves[a].foot || 0) + (moves[b].foot || 0) > freeArea()) return;
    const m = measure({ label, cost:moves[a].cost + moves[b].cost, monthly:(moves[a].monthly || 0) + (moves[b].monthly || 0), change:() => { moves[a].change(); moves[b].change(); },
      act:() => { moves[a].act(); moves[b].act(); }, but:"Neither is worth much without the other." + (moves[a].monthly || moves[b].monthly ? " The wage stays." : "") });
    if(m.month > Math.max(0, moves[a].month) + Math.max(0, moves[b].month) + 150) moves[a + "+" + b] = m; };
  const machine = Object.keys(moves).find(k => k.startsWith("machine-"));
  for(const role of ["cook", "server"]) if(moves[role]) pair(role, "tables", `Ten more seats, and ${moves[role].who} (${role}) to work them`);
  if(machine){ pair("tables", machine, `Ten more seats and a ${EQUIPMENT.find(e => "machine-" + e.id === machine).name}`); pair(machine, "cook", `A ${EQUIPMENT.find(e => "machine-" + e.id === machine).name} and ${moves.cook ? moves.cook.who : ""} (cook)`); }

  for(const k in moves){ const m = moves[k]; if(m.month > Math.max(ADVICE.worth, (m.monthly || 0) * 0.3) && m.cost <= G.cash) out.push(Object.assign(m, { id:k, payback:m.cost ? Math.ceil(m.cost / (m.month / 30)) : 0 })); }
  // Different kinds of answer rather than three of the same: the one that earns most, the one that costs nothing, the quickest to pay back.
  const picked = [], add = m => { if(m && !picked.includes(m) && picked.length < 3) picked.push(m); };
  const paid = out.filter(m => !m.free);
  add(paid.slice().sort((a, b) => b.month - a.month)[0]); add(out.filter(m => m.free).sort((a, b) => b.month - a.month)[0]);
  add(paid.slice().sort((a, b) => a.payback - b.payback || b.month - a.month).find(m => !picked.includes(m)));
  // The forecast cannot see who came for the dish that has gone, so this one is offered as a thing to try, with no figure on it.
  for(const m of picked) if(m === moves.simplify){ m.month = null; m.covers = 0; }
  return { before, lim, bind, options:picked };
}
const perMonth = n => `${n >= 0 ? "+" : "-"}${formatMoney(Math.abs(n))} a month`;
function asOption(m){
  const left = G.cash - m.cost, weeks = left / Math.max(1, cashReserve(1) / 4.3);
  const bits = [m.month != null ? `About ${perMonth(m.month)}` : null, m.covers > 0 ? `${m.covers} more guests a night` : null, m.cost ? `${formatMoney(m.cost)} now, back in ${m.payback < 60 ? `${m.payback} days` : `${Math.round(m.payback / 30)} months`}` : m.monthly ? "nothing to pay now" : m.month == null ? "Free to try, and it can go back on" : "costs nothing"];
  return { id:m.id, label:m.label, effect:bits.filter(Boolean).join(" · "), but:m.but + (m.cost && weeks < 6 ? ` It leaves ${Math.max(0, Math.round(weeks))} weeks of bills in the bank.` : ""),
           month:m.month, covers:m.covers, cost:m.cost, monthly:m.monthly || 0, act:m.act };
}
function capacityAdvice(found){
  const lost = lostLately(), c = capacityOptions();
  const missed = Math.max(0, Math.round(c.before.demand - c.before.covers));
  if(lost.nights < 3 ? missed < 6 : lost.all < Math.max(8, lost.covers * 0.06)) return null;    // a few people on a busy night is a good night
  const name = c.lim && c.lim.kind === "station" ? (STATION_NAMES[c.lim.station] || c.lim.station) : null;
  const slow = c.bind.kind === "room" ? c.bind.cappedByStaff ? "There are chairs nobody has time to look after" : "The room fills before the kitchen does"
             : name ? `Everything waits for the ${name}` : `${G.cooks.length === 1 ? "One cook" : `${G.cooks.length} cooks`} cannot work all the stations`;
  const parts = [lost.full ? `${lost.full} found no table` : null, lost.wait ? `${lost.wait} heard how long it would be and left` : null, lost.gaveUp ? `${lost.gaveUp} sat down and gave up` : null].filter(Boolean);
  const said = lost.nights < 3 ? `On most nights about ${Math.round(c.before.demand)} people would come and ${Math.round(c.before.covers)} can be served.`
             : `Over the last ${lost.nights} nights about ${lost.all} people came and left hungry: ${parts.join(", ")}.` + (lost.worst && lost.worst[1] > 2 ? ` ${lost.worst[0]} was the worst.` : "");
  const share = lost.all / Math.max(1, lost.all + lost.covers);
  return { id:"capacity", when:share > 0.2 || lost.gaveUp > lost.covers * 0.1 ? "now" : "later", rank:3, size:Math.max(lost.all, 1),
    head:c.bind.kind === "room" ? c.bind.cappedByStaff ? "The floor cannot keep up." : "We are turning people away." : "The kitchen cannot keep up.",
    body:`${said} ${slow}.` + (c.options.length ? "" : " Nothing we can afford today would earn back what it costs, so it can wait."),
    options:c.options.map(asOption), leave:c.options.length ? "Being full is not a fault. Leaving it alone costs nothing you have today." : null, lesson:"capacity", because:found.map(a => a.id) };
}

/* The hours, by trying each set on tomorrow, wages and all, and not by how many people walk past. */
function hoursAdvice(){
  const base = nightlyTake(forecastDay());
  const best = HOUR_PRESETS.map(p => ({ p, more:nightlyTake(tryOut(() => { G.windows = p.w; })) - base })).filter(x => x.p.w.every(w => cardFor(daypartAt(w.from)).length)).sort((a, b) => b.more - a.more)[0];
  if(!best || best.more * 30 < Math.max(600, Math.abs(base) * 30 * 0.25)) return null;
  const month = Math.round(best.more * 30 * ADVICE.modest / 10) * 10, now = G.windows.map(w => w.name || daypartAt(w.from)).join(" and ").toLowerCase();
  return { id:"hours", when:"now", rank:2, size:month, lesson:"hours", head:"There are more people on this street when you are closed.",
    body:`You open for ${now}. ${best.p.name}, after paying everybody for the extra time, looks about ${formatMoney(month)} a month better.`,
    options:[asOption({ id:"hours", label:`Open for ${best.p.name.toLowerCase()}`, month, cost:0, monthly:0, but:"Longer days are harder on the crew, and the menu needs something for each of them.", act:() => { G.windows = best.p.w; G.suggest = null; didThat(`Hours changed to ${best.p.name.toLowerCase()}.`); } })],
    leave:"Short hours done well are a choice too. Some places are only ever open for dinner." };
}

/* More hands than work. Somebody who kept hiring was told about prices, and then to sell, with 29 cooks doing the work of ten.
   Found by trying tomorrow with fewer, keeping the best. Two to spare is a cushion and is left alone. */
function crewAdvice(){
  const nights = G.metrics.slice(-7), lost = lostLately();
  if(nights.length < 7 || lost.gaveUp > lost.covers * 0.1) return null;      // a kitchen that loses people at the table is not overstaffed until that is understood
  const before = forecastDay(), enough = f => f.covers >= before.covers * 0.99 && f.kitchenCeil >= Math.min(f.seatCeil, f.demand) * 1.15;
  for(const role of ["cooks", "servers"]){
    const crew = G[role], n = crew.length, best = crew.slice().sort((a, b) => b.skill - a.skill);
    if(n < 5) continue;
    let need = n;
    while(need > 2 && enough(tryOut(() => { G[role] = best.slice(0, need - 1); }))) need--;
    if(n - need < 3) continue;
    const p = best.slice(need).filter(p => !(G.chefIsYou && p === G.cooks[0]) && p.id !== G.leadId && !p.loan).sort((a, b) => b.wage / b.skill - a.wage / a.skill)[0];
    if(!p) continue;
    const base = nightlyTake(before), month = Math.round((nightlyTake(tryOut(() => { G[role] = crew.filter(x => x !== p); })) - base) * 30 / 10) * 10;
    if(month < ADVICE.worth) continue;
    return { id:"overstaffed", when:"later", rank:3, size:n - need, lesson:"committed",
      head:`You have ${n} ${role}, and ${need} could do the work.`,
      body:`Tomorrow would serve as many people with ${need}. Every one of the others is paid whether or not there is anything for them to do.`,
      options:[asOption({ id:"letgo", label:`Let ${p.name} go`, month, covers:0, cost:0, monthly:0, but:"There is no asking them back. Keep a few spare if you mean to grow.", act:() => letGo(p) })],
      leave:"Worth paying for if more seats or longer hours are coming." };
  }
  return null;
}

/* ---------- what is said ---------- */
const adviceLevel = () => prefs().advice || "guide";                       // guide | brief | off
const setAdviceLevel = level => setPrefs({ advice:level });
const MUST_SAY = new Set(["shut", "empty", "menu", "losing", "runway"]);   // even with the Advisor off: these close restaurants

/* "Not now." It is not said again for a month, or until it is a good deal worse. */
function declineAdvice(id){
  const all = G.declined || (G.declined = {}), was = all[id], now = counsel(true).find(a => a.id === id);
  all[id] = { day:G.day, times:(was ? was.times : 0) + 1, size:now ? now.size || 1 : 1 };
}
function saidNo(a){
  const no = (G.declined || {})[a.id];
  return !!no && !MUST_SAY.has(a.id) && G.day - no.day < ADVICE.declined * Math.pow(2, no.times - 1) && (a.size || 1) < no.size * ADVICE.worse;
}

/* GIVE IT TIME. Once something has been tried, that subject rests while it shows what it did: otherwise it says raise the prices
   one day and lower them the next, and both are true. */
const SUBJECTS = { price:["price", "underpriced", "aheadofname", "capacity:dearer"], ads:["unheard", "committed", "knownenough"], size:["capacity"], hours:["hours"], look:["fittings"], pace:["slowpass"] };
const subjectOf = key => Object.keys(SUBJECTS).find(k => SUBJECTS[k].includes(key));
const triedLately = key => { const s = subjectOf(key), at = s && (G.tried || {})[s]; return at != null && G.day - at < ADVICE.settle[s]; };
function noteTried(key){ const s = subjectOf(key); if(s) (G.tried || (G.tried = {}))[s] = G.day; }

/* The path the player says they are on. It changes what is worth mentioning, never what is possible. */
const setAmbition = id => { G.ambition = PATHS.some(p => p.id === id) ? id : null; };
const wantsMore = () => !G.ambition || !["chef", "legend"].includes(G.ambition);
function towardAmbition(){
  const p = G.ambition && careerBook().find(p => p.id === G.ambition);
  if(!p || !p.next) return null;
  return { id:"ambition", when:"later", rank:7, head:`Next on the way: ${p.next.title}.`, body:`${p.goal} It takes ${p.money ? formatMoney(p.next.need) : `${p.next.need} ${p.unit}`}; you are at ${p.money ? formatMoney(p.now) : p.now}.` + (p.next.gives ? ` It brings ${p.next.gives}` : "") };
}

/* Having the money is not being ready. The last one opened has had half a year to stand up, and nothing is losing money. */
function readyForAnother(){
  return G.sites.every((s, i) => (G.sites.length === 1 || s.metrics.length >= ADVICE.standUp) && (withSite(i, trailingMonthlyProfit) || 0) > 0);
}

function counsel(all){
  const level = adviceLevel(), found = advise(), out = [];
  const tight = found.filter(a => CAPACITY.has(a.id)), pricing = found.filter(a => PRICING.includes(a.id));
  for(const a of found){
    if(CAPACITY.has(a.id) || a.id === "hours" || (PRICING.includes(a.id) && a !== pricing[0])) continue;
    if(a.id === "expand" && (!wantsMore() || (a.openSite && !readyForAnother()))) continue;
    if(a.id === "prime" && found.some(x => x.id === "foodcost")) continue;         // the same bill, said twice
    out.push(Object.assign({}, a, { body:a.body.split("**").join(""), when:(a.rank <= 2 || a.id === "committed") && !(a.id === "loan" && G.loan && G.loan.dueOn - G.day > 60) ? "now" : "later", lesson:LESSONS[a.id] ? a.id : null }));
  }
  if(tight.length || lostLately().nights >= 3){ const c = capacityAdvice(tight); if(c) out.push(c); }
  if(!found.some(a => ["shut", "empty", "menu"].includes(a.id))){ const h = hoursAdvice(); if(h) out.push(h); }
  const crew = crewAdvice(); if(crew) out.push(crew);
  const aim = towardAmbition(); if(aim) out.push(aim);
  // Not to start what it would tell you to stop.
  const bills = monthlyCommitments();
  if(bills.clears - bills.fixedTotal < CHANNELS.local.cost * 1.5 && G.cash < cashReserve(1.5) + 3 * CHANNELS.local.cost) for(let i = out.length; i--;) if(out[i].id === "unheard") out.splice(i, 1);
  // With no money to spare, what costs money is not a plan.
  const broke = found.some(a => a.id === "runway");
  if(broke) for(const a of out) if(a.options) a.options = a.options.filter(o => !o.cost && !o.monthly);
  if(all) return out;
  const heard = out.filter(a => !saidNo(a) && (MUST_SAY.has(a.id) || !triedLately(a.id))).sort((a, b) => (a.when === "now" ? 0 : 1) - (b.when === "now" ? 0 : 1) || a.rank - b.rank);
  if(level === "off") return heard.filter(a => MUST_SAY.has(a.id));
  const now = heard.filter(a => a.when === "now").slice(0, level === "brief" ? 2 : ADVICE.now), later = heard.filter(a => a.when === "later").slice(0, level === "brief" ? 1 : ADVICE.later);
  return [...now, ...later].map(a => Object.assign(a, { teach:level === "guide" && a.lesson ? LESSONS[a.lesson] : null }));
}

/* Every button a piece of advice has, in one shape: { id, label, cost, act }. A screen that draws these needs to know nothing else. */
function adviceButtons(a){
  const out = (a.options || []).map(o => Object.assign({}, o)), add = (id, label, act, cost) => out.push({ id, label, effect:null, but:null, cost:cost || 0, act });
  const hire = role => () => { if(page.goTo) page.goTo("team"); };
  if(a.keep){ add("match", `Match ${a.keep.name}'s offer`, () => matchOffer(a.keep)); add("beat", "Beat it", () => beatOffer(a.keep)); add("pass", "Let them go", () => letThemGo(a.keep)); }
  (a.acts || []).forEach((x, i) => out.push({ id:"act" + i, label:x.label, effect:null, but:null, cost:0, sure:x.sure || null, act:x.fn }));
  if(a.buy) add("buy", `Buy a ${a.buy.name}`, () => buyEquip(a.buy), a.buy.cost);
  if(a.alt && a.buy && a.alt.id !== a.buy.id) add("alt", `Buy a ${a.alt.name}`, () => buyEquip(a.alt), a.alt.cost);
  if(a.upgrade) add("upgrade", `Swap one for a ${a.upgrade.to.name}`, () => swapEquip(a.upgrade.from, a.upgrade.to), a.upgrade.to.cost - Math.round(a.upgrade.from.cost * RESALE_RATE));
  if(a.enter) add("enter", "Enter", () => enterCompetition(a.enter.tier, a.enter.dishId), a.enter.fee);
  if(a.feature) add("feature", `Feature the ${dishOf(a.feature).name}`, () => { G.featured = a.feature; noteDecision(a.feature, "featured on the card"); });
  if(a.repairAll) add("repair", "Call the engineer", () => repairAll(), a.repairAll);
  if(a.priceAll) add("price", `Bring the card back to ${a.priceAll.toFixed(2)}×`, () => priceCardAt(a.priceAll));
  if(a.cardAt) add("price", `Price the card at ${a.cardAt.toFixed(2)}×`, () => priceCardAt(a.cardAt));
  if(a.reprice) add("reprice", `Price it at $${a.reprice.to.toFixed(2)}`, () => { G.prices[a.reprice.id] = a.reprice.to; noteDecision(a.reprice.id, `price set to $${a.reprice.to.toFixed(2)}`); });
  if(a.cut) add("cut", a.cut === "marketing" ? "Stop the marketing" : "Stop the development budget", () => { if(a.cut === "marketing") G.campaign = null; else setDevelopment(rndState().on, 0); });
  if(a.drop) add("drop", `Take the ${dishOf(a.drop).name} off`, () => { G.onMenu.delete(a.drop); noteDecision(a.drop, "taken off the menu"); });
  if(a.addDish) add("dish", `Put the ${dishOf(a.addDish).name} on`, () => putOnCard(a.addDish));
  if(a.restock) add("restock", "Restock now", () => restockNow());
  if(a.repay) add("repay", "Repay the loan", () => repayLoan(), Math.round(loanOwed()));
  if(a.refurbish){ const q = refurbishQuote(a.refurbish); if(q) add("refurbish", `Refit all ${q.seats} seats`, () => refurbish(a.refurbish), Math.round(q.cost)); }
  if(a.needsWage) add("hire", a.role === "server" ? "Go and hire a server" : "Go and hire a cook", hire(a.role));
  if(a.hours) add("hours", `Switch to ${a.hours.name.toLowerCase()}`, () => { G.windows = a.hours.w; G.suggest = null; didThat(`Hours changed to ${a.hours.name.toLowerCase()}.`); });
  if(a.openSite) add("open", `Open on ${a.openSite.name}`, () => openSite(a.openSite), siteKey(a.openSite) + fitOutCost());
  if(a.extend) add("extend", "Extend the building", () => extendBuilding(), extendCost());
  if(a.campaign) add("campaign", `Start ${CHANNELS[a.campaign.channel].name.toLowerCase()}`, () => { G.campaign = a.campaign; }, CHANNELS[a.campaign.channel].cost);
  if(a.stopCampaign) add("stop", "Stop the advertising", () => { G.campaign = null; });
  if(a.seats) add("seats", `Ten more seats, ${a.seats.name.toLowerCase()}`, () => buySeats(a.seats), a.seats.perSeat * 10);
  for(const o of out){ const act = o.act; o.act = () => { const said = act(); noteTried(o.id === "dearer" ? "capacity:dearer" : a.id); return said; }; }
  return out;
}
