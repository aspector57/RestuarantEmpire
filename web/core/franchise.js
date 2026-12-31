/* FRANCHISING: other people run your restaurant, in their town, with their money, under your name.
   Small, it is about people: who you trust with the name. Large, it is about rules: what the agreement
   says, and who you have looking after it. Each franchise is one short sum a month, so hundreds are cheap.
   Load after career.js. No page code. */
"use strict";

const FRANCHISE = {
  setUp:50000, standing:0.7, sites:2,              // the manual, and proof it works twice
  opens:120000,                                    // what a franchisee has to find before opening the doors
  size:0.75,                                       // takings in an ordinary town, against your best restaurant
  travels:90000, office:0.2, officeMost:0.3, officeAt:120,   // lawyers, trainers, accountants: a share of the royalties that grows with the chain
  support:450, inspect:600, manager:6000, looksAfter:15,   // a month each; a visit; a regional manager
  term:1800, ramp:[0.55, 0.75, 0.9],               // five years; the first months are slow
  food:0.30, labor:0.29, rent:0.09, running:0.13,  // shares of takings in an ordinary, well-run one
  pass:0.6, proven:6, holds:6, desk:3,             // the standard you ask for; months before "profitable" means it
  hurts:0.006, hurtsMost:0.03
};
/* Every line of the agreement pulls two ways. Changes apply to new contracts and renewals. */
const TERMS = {
  fee:      { name:"Opening fee",  options:[[15000,"$15,000","More people can afford to join."],[30000,"$30,000","The usual."],[50000,"$50,000","Only people with money apply. They start with less of it."]] },
  royalty:  { name:"Your share",   options:[[0.04,"4%","They keep more, so they last."],[0.06,"6%","The usual."],[0.09,"9%","More for you, until a bad year."]] },
  ads:      { name:"Shared advertising", options:[[0,"None","Every restaurant is on its own."],[0.02,"2%","Spent on the name, for all of them."],[0.04,"4%","The name travels. Thin restaurants feel it."]] },
  training: { name:"Training",     options:[[2500,"A week","$2,500 each, paid by you. They learn on the job."],[6000,"A month","$6,000 each, paid by you."],[24000,"A season with you","$24,000 each, paid by you. They cook it like you do."]] },
  standard: { name:"Standards",    options:[[0.5,"Relaxed","Cheap to meet. The name drifts."],[0.6,"Firm","The usual."],[0.7,"Strict","Costs them about 2% of takings, and some will not keep up."]] },
  area:     { name:"Territory",    options:[[1,"Open","You may put another one down the road."],[3,"Protected","Nobody else near them. Good people want this; it uses up a town."]] },
  menu:     { name:"The menu",     options:[[0,"Yours, exactly","The same everywhere, liked or not."],[1,"Some local dishes","Suits the town better. Harder to keep to a standard."]] }
};
const usualTerms = () => ({ fee:1, royalty:1, ads:1, training:1, standard:1, area:0, menu:0 });
const termOf = (t, k) => TERMS[k].options[t[k]][0];
/* Who may sign people without asking you. The careful one waits for good people. */
const PACES = {
  me:     { label:"Ask me",  says:"Every applicant comes to you.", bar:9 },
  careful:{ label:"Careful", says:"Your managers sign only strong applicants.", bar:0.64 },
  steady: { label:"Steady",  says:"Your managers sign anybody sound.", bar:0.54 },
  fast:   { label:"Fast",    says:"Your managers sign anybody with the money. The bad ones carry your name too.", bar:0 },
  stop:   { label:"No new ones", says:"Keep the ones you have.", bar:9 }
};
/* people: how many restaurants like yours the town can feed. The rest are against an ordinary town (1). */
const TOWNS = [
  ["Ashford","Valley",8,1.0,0.9,0.4,0.1,0.95,["pizzeria","neighborhood-standard"]], ["Brookhaven","Coast",10,1.15,1.15,0.5,0.4,1.05,["wine-bar","fine-dining"]],
  ["Cedar Falls","Lakes",6,0.9,0.75,0.3,0.3,0.9,["cheap-and-cheerful","pizzeria"]], ["Dunmore","Valley",5,0.85,0.7,0.2,0.05,0.88,["cheap-and-cheerful","broad-card"]],
  ["Eastport","Coast",7,1.0,1.0,0.5,0.7,1.0,["neighborhood-standard","wine-bar"]], ["Fairview","Capital",14,1.1,1.2,0.6,0.1,1.08,["neighborhood-standard","coffee-counter"]],
  ["Glenwood","Mountains",4,1.2,1.1,0.4,0.8,1.05,["fine-dining","wine-bar"]], ["Harborview","Coast",12,1.2,1.35,0.8,0.6,1.12,["fine-dining","neighborhood-standard"]],
  ["Ironton","Valley",9,0.85,0.7,0.3,0.0,0.9,["pizzeria","cheap-and-cheerful"]], ["Jasper","Mountains",3,1.0,0.95,0.3,0.9,1.0,["pizzeria","coffee-counter"]],
  ["Kingsley","Capital",16,1.25,1.4,0.9,0.3,1.15,["fine-dining","coffee-counter"]], ["Lakeside","Lakes",7,1.1,1.0,0.4,0.6,1.0,["wine-bar","neighborhood-standard"]],
  ["Millbrook","Plains",6,0.95,0.75,0.2,0.05,0.9,["broad-card","neighborhood-standard"]], ["Northgate","Capital",18,0.95,1.05,0.7,0.05,1.05,["coffee-counter","pizzeria"]],
  ["Oakdale","Plains",8,1.0,0.85,0.4,0.05,0.93,["pizzeria","broad-card"]], ["Pinehurst","Mountains",4,1.3,1.2,0.3,0.6,1.05,["fine-dining","wine-bar"]],
  ["Quincy","Plains",5,0.85,0.65,0.2,0.05,0.86,["cheap-and-cheerful","broad-card"]], ["Riverton","Lakes",11,1.0,0.95,0.5,0.2,0.98,["neighborhood-standard","pizzeria"]],
  ["Salem","Coast",9,1.05,1.05,0.6,0.5,1.02,["wine-bar","coffee-counter"]], ["Tilden","Plains",4,0.9,0.7,0.1,0.0,0.88,["cheap-and-cheerful","pizzeria"]],
  ["Union City","Capital",22,1.0,1.25,0.9,0.1,1.1,["coffee-counter","broad-card"]], ["Verona","Valley",10,1.1,1.0,0.5,0.3,1.0,["pizzeria","wine-bar"]],
  ["Westfield","Lakes",13,1.1,1.05,0.6,0.1,1.03,["neighborhood-standard","broad-card"]], ["Yarrow","Mountains",3,0.95,0.8,0.1,0.7,0.95,["coffee-counter","neighborhood-standard"]]
].map(([name, region, room, income, rent, rivals, visitors, wages, likes]) => ({ name, region, room, income, rent, rivals, visitors, wages, likes }));
const townOf = name => TOWNS.find(t => t.name === name) || TOWNS[0];

/* ---------- starting ---------- */
/* What stands between you and franchising, or null. */
function franchiseBar(){
  if(G.franchise) return null;
  if(goodSites().length < FRANCHISE.sites) return `Needs ${FRANCHISE.sites} of your own restaurants that have earned for three months, with standing 60 or better.`;
  if(bestStanding() < FRANCHISE.standing) return `Needs one restaurant with standing ${Math.round(FRANCHISE.standing*100)}.`;
  if(G.cash < FRANCHISE.setUp) return `Needs ${formatMoney(FRANCHISE.setUp)} to write it all down and find the first people.`;
  return null;
}
const newFranchise = () => ({ since:G.day, pace:"me", terms:usualTerms(), units:[], people:[], managers:0, seq:0, closed:0, last:0, known:0, months:[] });
function startFranchising(){
  if(G.franchise || franchiseBar()) return false;
  bankIt("franchise", -FRANCHISE.setUp);
  G.franchise = newFranchise();
  didThat("Started franchising. Other people can now run your restaurant, under your name.");
  newApplicants(G.franchise, franchiseLuck("first"), 2);
  return true;
}
function setPace(id){
  const f = G.franchise;
  if(!f || !PACES[id]) return false;
  if(id !== "me" && id !== "stop" && !f.managers) return false;         // somebody has to do the signing
  f.pace = id;
  didThat(`New franchises: ${PACES[id].label.toLowerCase()} from here.`);
  return true;
}
function setTerm(k, i){
  if(!G.franchise || !TERMS[k] || !TERMS[k].options[i]) return false;
  G.franchise.terms[k] = i;
  didThat(`Franchise agreement: ${TERMS[k].name.toLowerCase()} is now ${TERMS[k].options[i][1].toLowerCase()}, for new contracts.`);
  return true;
}
/* Regional managers visit, sign and sort out what does not need you. */
function setManagers(n){
  const f = G.franchise;
  if(!f || n < 0 || n > 60) return false;
  didThat(n > f.managers ? `Hired a regional manager, ${formatMoney(FRANCHISE.manager)} a month.` : "Let a regional manager go.");
  f.managers = n;
  if(!n && PACES[f.pace].bar < 9) f.pace = "me";
  return true;
}
/* The share of the chain somebody is actually keeping an eye on. */
const minded = f => f.units.length ? Math.min(1, (f.managers * FRANCHISE.looksAfter + 4) / f.units.length) : 1;      // the first four, you manage yourself
function franchiseLuck(what){
  let salt = 0; for(const c of String(what)) salt = Math.imul(salt ^ c.charCodeAt(0), 16777619) >>> 0;
  return rng((G.seed ^ salt ^ Math.imul(G.day + 1, 0x9E3779B1)) >>> 0);
}

/* ---------- people who want one ---------- */
const BACKGROUND = ["restaurants","management","discipline","ambition","reliability","commitment"];
/* What they would be worth to you, 0 to 1. Capital counts: it is what gets them through a bad winter. */
const strengthOf = p => clamp01(0.2*p.restaurants + 0.25*p.management + 0.2*p.discipline + 0.12*p.reliability + 0.08*p.commitment + 0.15*Math.min(1, p.capital / 200000));
const franchisePull = () => clamp01((bestStanding() - 0.35) / 0.45);
/* How the agreement reads to somebody with a choice of names. 1 is the usual. */
function termsAppeal(t){
  return 1 + (1 - t.royalty) * (t.royalty > 1 ? 0.35 : 0.2) + (1 - t.fee) * 0.15 + (1 - t.ads) * 0.06 + (t.training - 1) * 0.1 + (1 - t.standard) * 0.13 + t.area * 0.2 + t.menu * 0.05;
}
const takenIn = (f, town) => f.units.reduce((a, u) => a + (u.town === town ? termOf(u.terms, "area") : 0), 0);
const roomIn = (f, town) => Math.max(0, townOf(town).room - takenIn(f, town));
function newApplicants(f, luck, n){
  const open = TOWNS.filter(t => roomIn(f, t.name) >= termOf(f.terms, "area"));
  for(let i = 0; i < n && open.length; i++){
    const roll = () => clamp01(0.55 + (luck() + luck() - 1) * 0.5 + (termsAppeal(f.terms) - 1) * 0.12 + (franchisePull() - 0.7) * 0.15 + (perk("franchise") ? 0.07 : 0));
    const p = { id:"a" + ++f.seq, name:FIRST[Math.floor(luck()*FIRST.length)] + " " + LAST[Math.floor(luck()*LAST.length)], town:open[Math.floor(luck()*open.length)].name };
    for(const k of BACKGROUND) p[k] = +roll().toFixed(2);
    p.reputation = +clamp01(p.reliability * 0.6 + luck() * 0.4).toFixed(2);
    p.capital = Math.round((45000 + Math.pow(luck(), 1.6) * 230000) / 1000) * 1000;
    p.seen = +clamp01(strengthOf(p) + (luck() - 0.5) * 0.3).toFixed(2);           // the interview, not the person
    const want = luck();
    p.asks = want < 0.18 ? "royalty" : want < 0.32 && !f.terms.area ? "area" : want < 0.45 ? "fee" : null;
    p.until = G.day + 60;
    f.people.push(p);
  }
}
const ASKS = { royalty:"wants a point less off your share", area:"wants a protected territory", fee:"wants half the opening fee off" };
const applicant = id => G.franchise && G.franchise.people.find(p => p.id === id);
/* Ring round their old employers. After this what you see is what they are. */
function checkReferences(id){
  const p = applicant(id);
  if(!p || p.checked || G.cash < 800) return false;
  bankIt("franchise", -800); p.checked = true; p.seen = +strengthOf(p).toFixed(2);
  return true;
}
/* What they would sign: your agreement, with what they asked for if you give it. */
function offerTo(p, giving){
  const t = Object.assign({}, G.franchise.terms), o = { terms:t, off:0, fee:termOf(t, "fee") };
  if(giving && p.asks === "royalty") o.off = 0.01;
  if(giving && p.asks === "area") t.area = 1;
  if(giving && p.asks === "fee") o.fee = Math.round(o.fee / 2);
  return o;
}
/* The good ones can go elsewhere, and do not sign what they asked you to change. */
const wouldSign = (p, giving) => !p.asks || giving || p.commitment + 0.35 * (termsAppeal(G.franchise.terms) - 1) >= p.seen;
/* Somebody has to teach them: you can open two in a month, and each manager one more. */
const canTrain = f => 2 + f.managers;
const openingsLeft = f => canTrain(f) - f.units.filter(u => u.since > (f.months.length ? f.months.at(-1).day : f.since - 1)).length;
/* giving: give them what they asked for. Returns a sentence either way. */
function signFranchise(id, giving){
  const f = G.franchise, p = applicant(id);
  if(!p) return null;
  const o = offerTo(p, giving), cost = termOf(o.terms, "training");
  if(openingsLeft(f) < 1) return `You can only train ${canTrain(f)} at a time. ${f.managers ? "Another" : "A"} regional manager would help.`;
  if(roomIn(f, p.town) < termOf(o.terms, "area")) return `There is no room left for that in ${p.town}.`;
  if(p.capital < o.fee + 15000) return `${p.name} cannot raise the money for that.`;
  if(G.cash + o.fee < cost) return "There is not the money to train them.";
  if(!wouldSign(p, giving)){ f.people = f.people.filter(x => x !== p); return `${p.name} would not sign without it, and has gone to somebody else.`; }
  f.people = f.people.filter(x => x !== p);
  bankIt("fees", o.fee); bankIt("franchise", -cost);
  const u = { id:"f" + ++f.seq, town:p.town, who:p.name, since:G.day, ends:G.day + FRANCHISE.term, terms:o.terms, off:o.off,
              person:Object.fromEntries(BACKGROUND.map(k => [k, p[k]])), cash:p.capital - o.fee, owes:0, months:[], total:{ sales:0, profit:0, paid:o.fee },
              quality:0, seen:null, mood:0.7, mine:false, plan:0, holiday:0, asked:-999 };
  // They bring what they have, keep a cushion, and borrow the rest of what opening costs.
  const own = Math.min(FRANCHISE.opens, Math.max(0, u.cash - 25000));
  u.cash -= own; u.owes = FRANCHISE.opens - own;
  u.quality = +aimFor(u).toFixed(3); u.seen = u.quality; u.name = u.quality;
  f.units.push(u);
  didThat(`${p.name} opens your restaurant in ${p.town}.`);
  return `${p.name} has signed. ${p.town} opens this month.`;
}
function turnAway(id){ const f = G.franchise; if(f) f.people = f.people.filter(p => p.id !== id); return true; }

/* ---------- a month in one of them ---------- */
/* The restaurant they are copying, read fresh: a better one at home makes better ones everywhere. */
function flagship(){
  let best = 0, site = G.sites[0];
  for(const s of G.sites){ const m = s.recent.slice(-30).reduce((a, d) => a + d.revenue, 0); if(m > best){ best = m; site = s; } }
  return { month:best, kind:kindOf(site), standing:bestStanding() };
}
/* A copy in an ordinary town does ordinary trade. What a packed room in the center takes does not travel,
   so sales past `travels` count for a quarter. */
function ordinaryMonth(fl){
  return (Math.min(fl.month, FRANCHISE.travels) + Math.max(0, fl.month - FRANCHISE.travels) * 0.25) * FRANCHISE.size;
}
/* How well it is run once it settles. */
function aimFor(u){
  const p = u.person, t = u.terms, train = [0.88, 1, 1.1][t.training];
  const skill = 0.45 + 0.25*p.restaurants + 0.35*p.management + 0.15*p.reliability;
  return clamp01(bestStanding() * skill * train * (1 + (t.standard - 1) * 0.07) * (t.menu ? 0.96 : 1) * (0.9 + 0.1 * u.mood));
}
/* What a town would take in a month, from a well-run one. */
function townTakes(f, name, fl, t){
  const town = townOf(name), likes = town.likes.includes(fl.kind), crowd = f.units.filter(u => u.town === name).length;
  const fits = likes ? 1.12 : t && t.menu ? 1.03 : 0.94;
  return ordinaryMonth(fl) * (0.55 + 0.45 * town.income) * fits * (1 + town.visitors * 0.12) * (1 - town.rivals * 0.12) * (1 - 0.35 * Math.min(1.2, Math.max(0, crowd - 1) / town.room));
}
function unitMonth(f, u, fl, luck){
  const town = townOf(u.town), p = u.person, age = u.months.length ? u.total.months || u.months.length : 0;
  const watchedShare = minded(f), aim = aimFor(u) * (0.74 + 0.26 * watchedShare) + (u.plan > 0 ? 0.08 : 0);
  u.quality = clamp01(u.quality + (aim - u.quality) * 0.2 + (luck() - 0.5) * 0.05);
  u.name = clamp01(u.name + (u.quality - u.name) * 0.12);                 // what the town thinks follows what it is served
  const season = 1 + 0.06 * Math.sin((G.day / 365 + 0.2) * 2 * Math.PI) * (1 + town.visitors * 2);
  const base = townTakes(f, u.town, fl, u.terms), ordinary = ordinaryMonth(fl);
  const sales = base * (FRANCHISE.ramp[age] || 1) * (0.55 + 0.7 * u.name) * season * (1 + f.known * 0.15) * (0.94 + luck() * 0.12);
  const careless = 1.07 - 0.13 * p.discipline;                             // the same kitchen, minded or not
  const food = sales * FRANCHISE.food * careless * (1 + (u.terms.standard - 1) * 0.04);
  const labor = (sales * 0.6 + ordinary * 0.4) * FRANCHISE.labor * town.wages * careless;
  const rent = ordinary * FRANCHISE.rent * town.rent, running = (sales * 0.6 + ordinary * 0.4) * FRANCHISE.running * (1 + (u.terms.standard - 1) * 0.1);
  const share = u.mine ? 0 : Math.max(0, termOf(u.terms, "royalty") - u.off) * (u.holiday > 0 ? 0 : 1), royalty = sales * share;
  const ads = sales * termOf(u.terms, "ads");
  if(u.owes > 0) u.owes = Math.max(0, u.owes - FRANCHISE.opens / 84);
  const interest = u.mine ? 0 : u.owes * 0.007, loan = u.mine ? 0 : Math.min(u.owes, FRANCHISE.opens / 84);
  const profit = sales - food - labor - rent - running - royalty - ads - interest;    // repaying the loan is not a cost, but it is cash
  const living = u.mine ? 0 : Math.max(0, Math.min(profit * 0.5, 9000));   // what they take home
  if(!u.mine) u.cash += profit - loan - living;
  const row = [G.day, sales, food, labor, rent, running, royalty, ads, interest + loan, profit].map(Math.round);
  u.months.push(row); if(u.months.length > 12) u.months.shift();
  u.total.months = (u.total.months || 0) + 1; u.total.sales += row[1]; u.total.profit += row[9]; u.total.paid += row[6];
  if(u.holiday > 0) u.holiday--;
  if(u.plan > 0) u.plan--;
  u.mood = clamp01(u.mood + ((profit - loan > 1500 ? 0.8 : profit - loan > 0 ? 0.6 : 0.25) - u.mood) * 0.15);
  return { royalty, ads, profit };
}
const lately = (u, n) => u.months.slice(-n).reduce((a, m) => a + m[9], 0);
/* Profitable means it has made money over half a year, in most of the months, and is still doing it. */
const unitProfitable = u => (u.total.months || 0) >= FRANCHISE.proven && lately(u, 6) > 0 && lately(u, 3) > 0 && u.months.slice(-6).filter(m => m[9] > 0).length >= 4;
const profitableUnits = () => G.franchise ? G.franchise.units.filter(unitProfitable).length : 0;
/* What a year of the income is worth to a buyer. Closures and unhappy people make it worth less. */
function franchiseWorth(){
  const f = G.franchise;
  if(!f || !f.months.length) return 0;
  const year = f.months.slice(-12), a = year.reduce((n, m) => n + m.net, 0);        // a year it has had, not one good month times twelve
  if(a <= 0) return 0;
  const sound = f.units.length ? profitableUnits() / f.units.length : 0;
  return a * (2 + 2.5 * sound);
}

/* ---------- the first of the month ---------- */
const officeShare = f => FRANCHISE.office + (FRANCHISE.officeMost - FRANCHISE.office) * Math.min(1, f.units.length / FRANCHISE.officeAt);
function franchiseMonth(){
  const f = G.franchise;
  if(!f) return;
  const luck = franchiseLuck("month"), fl = flagship();
  let royalty = 0, ads = 0, own = 0;
  for(const u of f.units){ const m = unitMonth(f, u, fl, luck); royalty += m.royalty; ads += m.ads; if(u.mine) own += m.profit; }
  const cost = Math.round(f.units.length * FRANCHISE.support + f.managers * FRANCHISE.manager + royalty * officeShare(f));
  bankIt("royalties", royalty + own); bankIt("franchise", -cost);
  f.known = clamp01(f.known + (Math.min(1, ads / 60000) - f.known) * 0.15);     // their advertising money is spent on advertising: none of it is yours
  if(ads) for(let i = 0; i < G.sites.length; i++) withSite(i, () => talk(Math.min(400, ads / 40)));
  f.last = royalty + own - cost;
  f.months.push({ day:G.day, units:f.units.length, sales:Math.round(f.units.reduce((a, u) => a + u.months.at(-1)[1], 0)), royalty:Math.round(royalty), own:Math.round(own), cost, net:Math.round(f.last) });
  if(f.months.length > 60) f.months.shift();
  if(f.units.length){
    // The name is one name: theirs pulls on yours, a little, both ways.
    const mean = f.units.reduce((a, u) => a + u.quality, 0) / f.units.length, pull = (mean - 0.6) * 0.02 * Math.min(1, f.units.length / 30);
    for(const s of G.sites) s.rep.standing = clamp01(s.rep.standing + Math.max(-0.01, Math.min(0.002, pull)));
    say("money", `Franchises: ${f.units.length} open, ${profitableUnits()} profitable, ${formatMoney(f.last)} to you this month.`);
  }
  // Looked at: every one a manager can reach, in turn.
  if(f.managers) f.units.forEach((u, i) => { if((i + G.day / 30) % Math.ceil(1 / minded(f)) < 1) u.seen = u.quality; });
  troubles(f, luck);
  newPeople(f, luck);
}
function newPeople(f, luck){
  f.people = f.people.filter(p => p.until > G.day);
  if(f.pace === "stop") return;
  const good = f.units.length ? profitableUnits() / f.units.length : 0.6;       // people ask the ones who already did it
  f.due = Math.min(12, (f.due || 0) + (0.8 + Math.min(2.5, f.units.length / 16)) * franchisePull() * termsAppeal(f.terms) * (0.5 + 0.8 * good) * (1 + f.known * 0.5));
  const n = Math.floor(f.due); f.due -= n;
  newApplicants(f, luck, n);
  // Somebody doing well asks for a second one.
  const again = f.units.find(u => !u.mine && unitProfitable(u) && u.cash > 90000 && u.person.ambition > 0.6 && G.day - u.asked > 700);
  if(again){
    const town = TOWNS.find(t => t.region === townOf(again.town).region && roomIn(f, t.name) >= termOf(f.terms, "area"));
    if(town){
      again.asked = G.day; const spare = Math.round(again.cash - 30000); again.cash -= spare;
      f.people.push(Object.assign({ id:"a" + ++f.seq, name:again.who, town:town.name, capital:spare, reputation:1, checked:true, again:again.id, asks:null, until:G.day + 60 }, again.person));
      const p = f.people.at(-1); p.seen = +strengthOf(p).toFixed(2);
    }
  }
  const bar = PACES[f.pace].bar;
  if(bar < 9){
    let signed = 0;
    for(const p of f.people.slice()) if(p.seen >= bar && openingsLeft(f) > 0 && G.cash > 30000 && p.capital >= offerTo(p, false).fee + 15000){ quietly(() => signFranchise(p.id, wouldSign(p, false) ? false : true)); signed++; }
    if(signed) say("good", `Your managers signed ${signed === 1 ? "a new franchise" : signed + " new franchises"} this month.`);
  } else if(n && f.people.length) say("good", `${f.people.length === 1 ? "Somebody wants" : f.people.length + " people want"} to open one of your restaurants. They are on the Career page.`);
}
/* What a manager does goes in the log once, not forty times. */
function quietly(fn){ const n = G.log.length; const out = fn(); if(G.log.length > n) G.log.splice(0, G.log.length - n); return out; }

/* ---------- when it goes wrong ---------- */
const unitById = id => G.franchise && G.franchise.units.find(u => u.id === id);
/* What it would cost to buy one back: kit, and what it earns. */
const buyBackPrice = u => Math.round(Math.max(25000, lately(u, 12) / Math.max(1, u.months.length) * 12 * 2.2) / 500) * 500;
function closeUnit(u, why){
  const f = G.franchise;
  if(!f.units.includes(u)) return;
  f.units = f.units.filter(x => x !== u); f.closed++;
  f.hurt = (f.hurt || 0) + 1;
  const hurt = Math.min(FRANCHISE.hurtsMost, FRANCHISE.hurts * (u.quality < 0.45 ? 1.5 : 1)) / Math.max(1, Math.sqrt(f.units.length / 8));
  for(const s of G.sites) s.rep.standing = clamp01(s.rep.standing - hurt);
  if(why) say("bad", `Your restaurant in ${u.town} has closed. ${why} It was your name on the door.`);
}
function buyBack(id){
  const u = unitById(id), price = u && buyBackPrice(u);
  if(!u || u.mine || G.cash < price) return false;
  bankIt("franchise", -price);
  Object.assign(u, { mine:true, owes:0, cash:0, who:"your own manager", mood:0.7, plan:3, person:{ restaurants:0.6, management:0.6, discipline:0.6, ambition:0.3, reliability:0.7, commitment:0.8 } });
  didThat(`Bought back the restaurant in ${u.town} for ${formatMoney(price)}. A manager on your payroll runs it now.`);
  return true;
}
/* A visit from you: you see it as it is, and they know somebody cares. */
function inspectUnit(id){
  const u = unitById(id);
  if(!u || u.visited === G.day || G.cash < FRANCHISE.inspect) return null;
  bankIt("franchise", -FRANCHISE.inspect); u.visited = G.day; u.seen = u.quality; u.quality = clamp01(u.quality + 0.02);
  const want = termOf(u.terms, "standard"), say_ = u.quality >= want + 0.1 ? "You would be happy to call it yours." : u.quality >= want ? "It is up to the standard." : u.quality >= want - 0.12 ? "It is slipping: slow plates, a tired room." : "You would not eat there.";
  return `${u.town}: ${say_}`;
}
/* What a sensible manager does with it, and how it reads. Only what is unusual, or beyond them, comes to you. */
function troubles(f, luck){
  const waiting = (G.threads || []).filter(t => t.id === "franchise-trouble"), busy = new Set(waiting.map(t => t.data.unitId));
  const found = [];
  for(const u of f.units.slice()){
    if(busy.has(u.id)) continue;
    const want = termOf(u.terms, "standard");
    if(!u.mine && u.cash < -20000) found.push([u, "broke", 3]);
    else if(!u.mine && G.day >= u.ends) found.push([u, "renewal", lately(u, 12) > 60000 ? 2 : 1]);
    else if(u.seen != null && u.seen < want - 0.06 && u.plan <= 0 && G.day - (u.told || -999) > 150) found.push([u, "standard", 1]);
  }
  const squeezed = f.units.filter(u => !u.mine && u.mood < 0.42);
  if(f.units.length >= 6 && squeezed.length > f.units.length * 0.35 && G.day - (f.dispute || -999) > 360){ f.dispute = G.day; found.push([squeezed[0], "dispute", 4]); }
  found.sort((a, b) => b[2] - a[2]);
  let room = Math.max(0, FRANCHISE.desk - waiting.length), handled = 0;
  for(const [u, kind, weight] of found){
    const mine = kind === "dispute" || !f.managers || (weight >= 2 && (f.units.length <= 20 || G.day - (f.asked || -999) >= 180));
    if(mine && room > 0){
      room--; f.asked = G.day; toTheDesk({ kind:"franchise-trouble", uid:eventId(), data:{ unitId:u.id, trouble:kind, town:u.town, who:u.who } });
    } else if(f.managers || kind !== "standard"){ quietly(() => settle(u, kind, sensible(u, kind))); handled++; }
  }
  if(handled) say("money", `Your managers dealt with ${handled === 1 ? "a problem" : handled + " problems"} among the franchises.`);
  const hurt = f.hurt || 0; f.hurt = 0;
  if(hurt && handled) say("bad", hurt === 1 ? "A franchise closed this month. It was your name on the door." : `${hurt} franchises closed this month. It was your name on the doors.`);
}
function sensible(u, kind){
  if(kind === "broke") return lately(u, 3) > -3000 && u.holiday === 0 && !u.helped ? 0 : 2;
  if(kind === "renewal") return u.quality >= termOf(u.terms, "standard") - 0.1 ? 0 : 1;
  return 0;
}
const TROUBLES = {
  broke:{ title:u => `${u.who} in ${u.town} is running out of money.`,
    body:u => `They have ${lately(u, 6) < 0 ? "lost" : "made"} ${formatMoney(Math.abs(lately(u, 6)))} in six months and owe ${formatMoney(u.owes)}. ${u.quality >= 0.6 ? "The food is good. The town, or the terms, may not be." : "The place has not been well run."}`,
    acts:[ u => ["Take no share for six months", "You give up about " + formatMoney(u.months.length ? u.months.at(-1)[1] * termOf(u.terms, "royalty") * 6 : 0) + ". It may only delay it.", 0],
           u => ["Buy it back", `${formatMoney(buyBackPrice(u))}. Yours to run, and yours to lose money on.`, buyBackPrice(u)],
           () => ["Let it close", "Nothing to pay. People will see your name come down.", 0] ] },
  standard:{ title:u => `${u.town} is not up to your standard.`,
    body:u => `${u.who} is letting it slide. Every plate there goes out under your name.`,
    acts:[ () => ["Send somebody for a month", "$4,000. Usually works, if they want it to.", 4000], () => ["Write to them", "Free. Some people take a letter seriously.", 0], () => ["Take the name down", "It closes. It hurts once.", 0] ] },
  renewal:{ title:u => `${u.who}'s five years in ${u.town} are up.`,
    body:u => `It made ${formatMoney(lately(u, 12))} last year. They would sign again, on today's agreement.`,
    acts:[ () => ["Sign for five more years", "On the agreement as it stands now.", 0], () => ["Let it end", "They take your sign down.", 0], u => ["Buy it from them", `${formatMoney(buyBackPrice(u))}. You keep everything it makes.`, buyBackPrice(u)] ] },
  dispute:{ title:() => "Your franchisees have got together.",
    body:() => `${G.franchise.units.filter(u => !u.mine && u.mood < 0.42).length} of them say there is nothing left once you have had your share.`,
    acts:[ () => ["Take a point less from everybody", "Every month, for as long as their contracts run.", 0], () => ["Open the books and explain", "Free. Works on the ones who are doing all right.", 0], () => ["Hold them to the contract", "You keep every dollar. Some of them will stop trying.", 0] ] }
};
function settle(u, kind, i){
  const f = G.franchise;
  if(kind === "broke"){
    if(i === 0){ u.holiday = 6; u.helped = true; u.cash += 12000; u.mood = clamp01(u.mood + 0.2); return `No share from ${u.town} for six months.`; }
    if(i === 1) return buyBack(u.id) ? `${u.town} is yours again.` : "The money is not there.";
    closeUnit(u, `${u.who} ran out of money.`); return `${u.town} has closed.`;
  }
  if(kind === "standard"){
    u.told = G.day;
    if(i === 0){ if(G.cash < 4000) return "The money is not there."; bankIt("franchise", -4000); u.plan = 6; u.person.management = clamp01(u.person.management + 0.08); return `Somebody is spending a month in ${u.town}.`; }
    if(i === 1){ if(u.person.commitment > 0.55){ u.plan = 4; return `${u.who} took it well, and is putting it right.`; } u.mood = clamp01(u.mood - 0.1); return `${u.who} has not replied.`; }
    closeUnit(u, "You took the name away."); return `Your name is off the door in ${u.town}.`;
  }
  if(kind === "renewal"){
    if(i === 0){ u.terms = Object.assign({}, f.terms); u.off = 0; u.ends = G.day + FRANCHISE.term; return `${u.who} has signed for five more years.`; }
    if(i === 2) return buyBack(u.id) ? `${u.town} is yours.` : "The money is not there.";
    f.units = f.units.filter(x => x !== u); return `${u.town} has gone its own way.`;
  }
  for(const x of f.units) if(!x.mine){
    if(i === 0){ x.off = Math.min(termOf(x.terms, "royalty"), x.off + 0.01); x.mood = clamp01(x.mood + 0.25); }
    if(i === 1) x.mood = clamp01(x.mood + (lately(x, 6) > 0 ? 0.12 : -0.05));
    if(i === 2) x.mood = clamp01(x.mood - 0.15);
  }
  return i === 0 ? "You take a point less from everybody." : i === 1 ? "Some of them went home happier." : "They signed what they signed. Nobody shook hands.";
}
HOUSE_EVENTS.push({
  id:"franchise-trouble", follow:true, waits:true, must:true, area:"group", safe:0,
  when(S, d){ return d && unitById(d.unitId) ? d : { over:"The franchise it was about has gone." }; },
  tell(d){ const u = unitById(d.unitId), t = TROUBLES[d.trouble]; return { title:t.title(u), body:t.body(u), why:null }; },
  choices(S, d){ const u = unitById(d.unitId); return TROUBLES[d.trouble].acts.map((a, i) => { const [label, hint, cost] = a(u); return { label, hint, cost, run:() => settle(u, d.trouble, i) }; }); },
  // Nobody answered: the owner in the town does what they can, which is the least.
  lapse(d){ const u = unitById(d.unitId), i = { broke:2, standard:1, renewal:0, dispute:2 }[d.trouble]; return u ? settle(u, d.trouble, i) : null; }
});

/* ---------- for any screen ---------- */
const MONTH_ROW = ["day","sales","food","labor","rent","running","royalty","advertising","loan","profit"];
function unitView(u){
  const year = u.months.map(m => Object.fromEntries(MONTH_ROW.map((k, i) => [k, m[i]]))), want = termOf(u.terms, "standard");
  return { id:u.id, town:u.town, region:townOf(u.town).region, operator:u.who, yours:u.mine, since:u.since, ends:u.ends, months:year, open:u.total.months || 0,
           total:{ sales:Math.round(u.total.sales), profit:Math.round(u.total.profit), paidToYou:Math.round(u.total.paid) }, profitable:unitProfitable(u),
           quality:u.seen, meetsStandard:u.seen == null ? null : u.seen >= want, reputation:+u.name.toFixed(2), mood:+u.mood.toFixed(2), cash:Math.round(u.cash), owes:Math.round(u.owes),
           terms:Object.fromEntries(Object.keys(TERMS).map(k => [k, TERMS[k].options[u.terms[k]][1]])), concept:flagship().kind, buyBack:u.mine ? null : buyBackPrice(u) };
}
function franchiseBook(){
  const f = G.franchise;
  if(!f) return { open:false, bar:franchiseBar(), setUp:FRANCHISE.setUp };
  return { open:true, since:f.since, pace:f.pace, managers:f.managers, openings:openingsLeft(f), watched:+minded(f).toFixed(2), office:+officeShare(f).toFixed(2), profitable:profitableUnits(), closed:f.closed, last:Math.round(f.last), worth:Math.round(franchiseWorth()),
           terms:Object.assign({}, f.terms), appeal:+termsAppeal(f.terms).toFixed(2), months:f.months.slice(-12), units:f.units.map(unitView),
           applicants:f.people.map(p => ({ id:p.id, name:p.name, town:p.town, capital:p.capital, strength:p.seen, checked:!!p.checked, asks:p.asks ? ASKS[p.asks] : null, again:p.again || null, until:p.until,
             traits:p.checked ? Object.fromEntries([...BACKGROUND, "reputation"].map(k => [k, p[k]])) : null })),
           towns:TOWNS.map(t => Object.assign({}, t, { open:f.units.filter(u => u.town === t.name).length, left:roomIn(f, t.name) })) };
}
/* Saves from before franchises were people: keep the ones they had, with somebody running each. */
function mendFranchise(f){
  if(!f || f.people) return f || null;
  const was = f.units || [], g = Object.assign(newFranchise(), { since:f.since, closed:f.closed || 0, last:f.last || 0, seq:(f.seq || 0) + 1, managers:Math.ceil(Math.max(0, was.length - 4) / FRANCHISE.looksAfter) });
  g.pace = !g.managers ? "me" : f.pace === "stop" || PACES[f.pace] ? f.pace : "steady";
  const luck = rng((G.seed ^ 0x5bd1e995) >>> 0);
  g.units = was.map(o => { const q = clamp01(o.quality), t = clamp01(o.operator * 0.7);
    return { id:o.id, town:TOWNS.some(x => x.name === o.town) ? o.town : TOWNS[0].name, who:FIRST[Math.floor(luck()*FIRST.length)] + " " + LAST[Math.floor(luck()*LAST.length)], since:o.since,
      ends:Math.max(G.day + 360, o.since + FRANCHISE.term), terms:usualTerms(), off:0, person:{ restaurants:t, management:t, discipline:t, ambition:0.5, reliability:t, commitment:0.6 },
      cash:40000, owes:40000, months:[], total:{ sales:0, profit:0, paid:0, months:3 }, quality:q, seen:q, name:q, mood:0.7, mine:false, plan:0, holiday:0, asked:-999 }; });
  return g;
}
