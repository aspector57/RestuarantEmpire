/* The rival, stage one. Checks it works, then asks the design's question: does regard change play? */
let fails = 0;
const check = (what, ok, extra) => { if(!ok) fails++; print(`  ${ok?"PASS":"FAIL"}  ${what}  ${ok?"":extra||""}`); };

function open(siteId, seed){
  chosenChef = "cook"; LAUNCH_SPEND = 0;
  G = newGame(SITES.find(s => s.id === siteId), seed);
  fitOutOpening(CONCEPTS.find(c => c.id === "neighborhood-standard"));
}
// Leavers are replaced like for like at EVERY site, so a second restaurant is not left to empty.
function live(days, each){
  const crews = [];
  for(let d = 0; d < days; d++){
    const was = G.active;
    G.sites.forEach((s, i) => {
      if(!crews[i]) crews[i] = { cooks: s.cooks.slice(), servers: s.servers.slice() };
      const away = G.rival && G.rival.lent && G.rival.lent.site === i ? 1 : 0;
      for(const k of ["cooks", "servers"]){
        const crew = crews[i][k], out = k === "cooks" ? away : 0;
        if(s[k].length + out < crew.length) s[k].push(Object.assign({}, crew[s[k].length], {offer:null}));
      }
    });
    G.active = was;
    G.interrupt = null; if(each) each(); advance(1, false);
  }
}

open("suburban-high-street", 7); G.cash = 100000;
live(200);
check("they have arrived by day 180", G.rival && G.rival.since <= 180, G.rival && G.rival.since);
check("they take footfall on their street", namedRivalShare() < 1, namedRivalShare());

const saved = JSON.parse(JSON.stringify(saveState()));
const before = JSON.stringify(G.rival);
loadState(saved);
check("they survive save and load", JSON.stringify(G.rival) === before);

G.rival.standing = 0.5;
G.day = compNextOn(COMPETITIONS[0]) - 10;
const dish = [...G.onMenu].find(id => RECIPES.find(r => r.id === id).cat !== "drink");
enterCompetition("local", dish);
G.day = G.comps.entry.on;
const res = resolveCompetition();
check("they stand in the field under their own name",
      res.podium.filter(x => x.name === G.rival.name).length === 1, JSON.stringify(res.podium.map(x => x.name)));
check("the result moves their regard", G.rival.regard !== 0, G.rival.regard);

G.cooks.forEach(p => p.offer = null);
G.cooks.push({ id:"t1", name:"Test Cook", role:"cook", skill:0.9, claim:0.9, wage:18, morale:0.7 });
G.rival.regard = -60;
for(let i = 0; i < 40 && !staffWithOffers().length; i++){ G.day += 30; rivalMonth(); G.rival.regard = -60; G.rival.ask = null; G.rival.cut = null; G.rival.health = 0.6; }
const offer = staffWithOffers()[0];
check("when hostile they come for your best cook, by name", offer && offer.offer.from === G.rival.name, offer && offer.name);

// --- favors and price cuts ---
open("suburban-high-street", 5); G.cash = 100000; live(200);
const r = G.rival; r.hello = null;
G.cooks.push({ id:"t2", name:"Spare Cook", role:"cook", skill:0.5, claim:0.5, wage:16, morale:0.7 });
const brigade = G.cooks.length;
r.ask = "favor"; r.askBy = G.day + 10;
check("lending takes a cook out of your kitchen", lendCook() && G.cooks.length === brigade - 1);
check("and you still pay them", wageBill() >= G.rival.lent.person.wage, formatMoney(wageBill()) + "/hr");
loadState(JSON.parse(JSON.stringify(saveState())));
G.day = G.rival.lent.back; rivalDay();
check("and they come home, even across a save", G.cooks.length === brigade);
G.rival.regard = 30; G.supplierOut = 5; rivalDay();
check("a favor owed covers a supplier failure, once", G.supplierOut === 0 && !G.rival.owes);

const listed = JSON.stringify(G.prices), share = namedRivalShare();
G.rival.cut = { until: G.day + 14, matched: false }; G.rival.ask = "cut"; G.rival.askBy = G.day + 7;
check("holding through their cut loses some footfall", namedRivalShare() < share);
matchCut();
check("matching wins it back", Math.abs(namedRivalShare() - share) < 1e-9);
check("and lowers your prices", G.prices["margherita"] < JSON.parse(listed)["margherita"]);
G.day = G.rival.cut.until; rivalDay();
check("which return afterwards", JSON.stringify(G.prices) === listed);

// The cover cook goes home alone, and everyone you employ stays.
{
  open("suburban-high-street", 7); rivalArrives("time"); G.rival.hello = null;
  G.rival.regard = 50; G.rival.owes = true; G.cooks = [];
  rivalDay();
  const covering = G.cooks.length;
  G.cooks.push(makeStaff("cook", 0.5));
  const mine = G.cooks[1].name;
  G.day = G.rival.cover.until; rivalDay();
  check("the covering cook goes back alone", covering === 1 && G.cooks.length === 1 && G.cooks[0].name === mine);
  const old = saveState(); delete old.staffSeq;
  for(const s of old.sites) for(const list of [s.cooks, s.servers]) for(const p of list || []) delete p.id;
  loadState(old);
  const ids = [...G.cooks, ...G.servers].map(p => p.id);
  check("older saves give everyone an id", ids.every(Boolean) && new Set(ids).size === ids.length, ids.join(" "));
}

// A restaurant sold while a cook is out does not send them to the wrong one.
{
  open("suburban-high-street", 7); G.cash = 300000; rivalArrives("time"); G.rival.hello = null;
  const branch = SITES.find(x => x.id === "suburban-high-street");
  const cost = spend => {
    open("suburban-high-street", 7); G.cash = 300000; rivalArrives("time"); G.rival.hello = null;
    LAUNCH_SPEND = spend; const before = G.cash; openSite(branch); return before - G.cash;
  };
  const plain = cost(0), after = cost(2000);
  check("a branch is not charged your launch spending again", plain === after, `${plain} and ${after}`);
  check("and its head cook is hired and paid", G.sites[1].chefIsYou === false && G.sites[1].cooks.length === 1);
  const [first, second] = G.sites;
  check("it opens with your prices and supplier", JSON.stringify(second.prices) === JSON.stringify(first.prices) &&
        second.supplier === first.supplier);
  G.active = 0; live(31, () => {});
  G.active = 0;
  const item = advise().find(a => a.id === "branch" + second.id);
  check("a branch losing money is raised where you are", !!item, item && item.head);
  check("with a way there", !!item && item.acts[0].fn() && G.active === 1);
  check("and only dishes its kitchen can cook", [...second.onMenu].every(id =>
        (second.stations[RECIPES.find(x => x.id === id).station] || []).length));
  LAUNCH_SPEND = 0;
  G.active = 1; G.cooks.push(makeStaff("cook", 0.5));
  G.rival.ask = "favor"; const gone = G.cooks[1].name; lendCook();
  const home = G.sites[1].id;
  sellSite(0);
  G.day = G.rival.lent.back; rivalDay();
  check("a lent cook comes home after another restaurant is sold",
        G.sites.length === 1 && G.sites[0].id === home && G.sites[0].cooks.some(p => p.name === gone));
  G.cash = 300000; openSite(SITES.find(x => x.id === "suburban-high-street"));
  check("restaurant ids are never reused", new Set(G.sites.map(x => x.id)).size === G.sites.length,
        G.sites.map(x => x.id).join(" "));
}

// --- stage three: money, the shared order, the bid, trouble ---
{
  const fresh = () => { open("suburban-high-street", 7); G.cash = 100000; rivalArrives("time"); G.rival.hello = null; };
  fresh();
  const price = unitPrice("tomato"), alone = namedRivalShare();
  G.rival.ask = "order"; joinOrder();
  check("ordering together is cheaper", unitPrice("tomato") < price);
  check("and costs you guests", namedRivalShare() < alone);
  fresh(); G.rival.bid = { site:"nightlife-quarter", until:G.day+10, lost:false }; G.rival.ask = "bid";
  const nq = SITES.find(x => x.id === "nightlife-quarter");
  letBidGo();
  check("losing a bid makes the pitch dearer", siteKey(nq) > nq.key);
  G.day += RIVAL.bidDays + 1;
  check("for a year", siteKey(nq) === nq.key);
  fresh(); G.rival.health = 0.2; G.rival.ask = "trouble";
  lendMoney();
  const lent = G.cash;
  G.day = G.rival.loan.due; rivalDay();
  check("a loan comes back with interest", G.cash - lent === Math.round(RIVAL.loan * RIVAL.loanRepay));
  fresh(); G.cash = 200000; G.rival.ask = "trouble"; const n = G.sites.length, before = G.cash, cost = buyoutPrice();
  check("buying them out opens their place", buyOutRival() && G.sites.length === n + 1 && G.rival.closed != null,
        `${before - G.cash} paid, ${cost} quoted`);
  check("with two cooks and no rival share", G.sites[1].cooks.length === 2 && namedRivalShare() === 1,
        G.sites[1].cooks.length + " cooks, share " + namedRivalShare());
  G.active = 1; let served = 0; G.cash = 100000; live(20, () => { served += G.today.covers; });
  check("and it trades", served > 0, served + " covers");
  fresh(); const cooks = G.cooks.length, stood = G.rival.standing;
  check("you can hire their cook", hireFromRival() && G.cooks.length === cooks + 1);
  check("which costs their standing and your friendship", G.rival.standing < stood && G.rival.regard < 0 && !canHireFromRival());
  fresh(); G.rival.health = 0; G.rival.standing = 0.2; G.rival.ask = null; rivalMonth();
  check("with no money left they close", G.rival.closed != null && rivalMove() === null && namedRivalShare() === 1 + RIVAL.orphans);
}

// --- does it change play? ---
print("\n  730 days, 4 seeds, each player answering in character:");
const SEEDS = 4;
const PLAYERS = {
  friend:  { hello: () => visitRival(),  favor: () => lendCook(),    cut: () => holdPrices(),
             order: () => joinOrder(),   bid: () => letBidGo(),     trouble: () => lendMoney() || leaveThemToIt() },
  ignorer: { hello: () => ignoreRival(), favor: () => {},           cut: () => {},
             order: () => {},            bid: () => {},             trouble: () => {} },
  fighter: { hello: () => ignoreRival(), favor: () => refuseFavor(), cut: () => matchCut(),
             order: () => declineOrder(), bid: () => letBidGo(),    trouble: () => buyOutRival() || leaveThemToIt() },
  // Fights without matching prices: takes their cook, signs first, buys them out.
  raider:  { hello: () => ignoreRival(), favor: () => refuseFavor(), cut: () => holdPrices(),
             order: () => declineOrder(), bid: () => signNow() || letBidGo(), trouble: () => buyOutRival() || leaveThemToIt() }
};
for(const SITE of ["suburban-high-street", "nightlife-quarter"]){
 print("   " + SITE + ":");
// check-all.py runs one player per job (PART); alone, this runs all four.
 for(const who of Object.keys(PLAYERS).filter((n, i) => typeof PART === "undefined" || i === PART)){
  let worth = 0, profit = 0, covers = 0, offers = 0, regard = 0, asked = {}, closed = 0, bought = 0, sites = 0;
  for(let seed = 1; seed <= SEEDS; seed++){
    open(SITE, seed * 31); G.cash = 100000;
    G.cooks.push({ id:"p"+seed, name:"Second Cook", role:"cook", skill:0.5, claim:0.5, wage:16, morale:0.7 });
    // Busy enough that a second cook earns their wage.
    {
      buyEquipSilent("oven-secondhand");
      G.seats = 36; G.fittings.push({seats:20, comfort:0.55, installedOn:G.day});
      G.servers.push({ id:"w"+seed, name:"Second Server", role:"server", skill:0.5, claim:0.5, wage:13.5, morale:0.7 });
    }
    const start = G.cash; let served = 0, last = null; G.active = 0;
    live(730, () => {
      const move = rivalMove();
      const id = move && move.kind + (G.rival.hello || G.rival.askBy);
      if(move){ if(id !== last){ asked[move.kind] = (asked[move.kind] || 0) + 1; last = id; } PLAYERS[who][move.kind](); }
      if((who === "fighter" || who === "raider") && G.day % 30 === 5 && canHireFromRival() && G.cooks.length < 3) hireFromRival();
      for(const p of staffWithOffers()){ offers++; matchOffer(p); }
      served += G.sites.reduce((a, x) => a + (x.recent.length ? x.recent[x.recent.length-1].covers : 0), 0);
    });
    closed += G.rival.closed ? 1 : 0; bought += G.rival.bought ? 1 : 0; sites += G.sites.length;
    profit += G.cash - start;
    worth += G.cash - start + G.sites.reduce((a, x, i) => i ? a + restaurantValue(i).total : a, 0); covers += served; regard += G.rival.regard;
  }
  print(`    ${who.padEnd(8)} cash gained ${formatMoney(Math.round(profit/SEEDS))}  with extra sites ${formatMoney(Math.round(worth/SEEDS))}  covers ${Math.round(covers/SEEDS)}  ` +
        `offers ${(offers/SEEDS).toFixed(1)}  ends ${regardWord(regard/SEEDS)}  closed ${closed} bought ${bought}  asked ${JSON.stringify(asked)}`);
 }
}
print(fails ? `${fails} CHECKS FAILED` : "ALL CHECKS PASSED");
