/* THE BOOKS -- every dollar in or out of the bank goes through bankIt(), so cash can always be explained.
   Four different things, kept apart: CASH (what is in the bank), PROFIT (what trading made), what a
   RESTAURANT would fetch, and what the GROUP is worth. Load after rules.js. No page code. */
"use strict";

/* category -> [site ledger line, or null when it belongs to the company; words for the screen].
   `taxed` company money goes straight into the tax base; loans, tax itself, money lent and deposits
   (theirs until they have eaten) are neither income nor cost. */
const BOOK = {
  sales:["revenue","Meals and drinks"], functions:["revenue","Parties, catering and extras"],
  food:["food","Food and drink bought"], wages:["labor","Wages"], rent:["rent","Rent"],
  running:["running","Running costs"], repairs:["running","Repairs"], licence:["running","Liquor license renewals"],
  marketing:["running","Marketing"], goodwill:["running","Comps and gestures"], events:["running","One-off costs"],
  fines:["running","Fines"],
  equipment:["capex","Equipment"], furniture:["capex","Tables and chairs"], building:["capex","Building work"],
  keymoney:["capex","Key money"], license_fee:["capex","Liquor license"], launch:["capex","Opening publicity"],
  development:[null,"Recipe development",true], entry:[null,"Competition fees",true], prize:[null,"Prize money",true],
  milestone:[null,"Career rewards",true], referral:[null,"Parties sent by the rival",true],
  royalties:[null,"Franchise royalties",true], franchise:[null,"Franchise costs",true], fees:[null,"Franchise fees",true],
  sale:[null,"Restaurants sold",true], takeover:[null,"Restaurants bought",true],
  venture:[null,"Side ventures",true], share:[null,"The crew's share",true], insurance:[null,"Insurance",true], claims:[null,"Paid by the insurers",true],
  property:[null,"Buildings bought and sold"],
  deposits:[null,"Deposits held for bookings"], tax:[null,"Tax"], loan:[null,"Bank loan"], repaid:[null,"Loan repaid"], lent:[null,"Lent to the rival"]
};
const newBooks = opened => ({ opened, by:{}, months:[] });

/* + is in, - is out. A site line goes on the restaurant being run (use withSite for another). */
function bankIt(cat, amount){
  const [line, , taxed] = BOOK[cat];
  if(!amount) return 0;
  if(!Number.isFinite(amount)) throw new Error("bankIt(" + cat + ") was given " + amount);
  G.cash += amount;
  G.books.by[cat] = (G.books.by[cat] || 0) + amount;
  if(line){
    const l = G.ledger, by = l.by || (l.by = {});
    by[cat] = (by[cat] || 0) + amount;
    l[line] = (l[line] || 0) + (line === "revenue" ? amount : -amount);
  } else if(taxed) G.tax.base += amount;
  return amount;
}
/* What the bank should hold if every movement was written down, against what it does hold. */
function reconcile(){
  const expected = Object.values(G.books.by).reduce((a, b) => a + b, G.books.opened);
  return { expected, cash:G.cash, off:G.cash - expected };
}
/* Once a month: what moved, by kind, so a month can be read back. */
function closeTheBooks(){
  const b = G.books, was = b.seen || {}, moved = {};
  for(const k in b.by) if(b.by[k] !== (was[k] || 0)) moved[k] = Math.round(b.by[k] - (was[k] || 0));
  b.seen = Object.assign({}, b.by);
  b.months.push({ day:G.day, cash:Math.round(G.cash), moved });
  if(b.months.length > 24) b.months.shift();
}

const depositsHeld = () => (G.books && G.books.by.deposits) || 0;
/* Catering, comps and event costs since the last time this was asked, for the night's row. */
function otherMoney(){
  const l = G.ledger, by = l.by || {}, now = (by.functions || 0) + (by.goodwill || 0) + (by.events || 0);
  const since = now - (l.otherSeen || 0);
  l.otherSeen = now;
  return Math.round(since);
}

/* ---------- profit: what a month of trading makes at this restaurant ---------- */
/* Food is what was cooked and binned, not what was delivered. One-off purchases and fines are not in here. */
function incomeStatement(){
  const days = G.metrics.slice(-30), n = days.length;
  if(!n) return null;
  const sum = k => days.reduce((a, d) => a + (d[k] || 0), 0) * 30 / n;
  const grows = new Set(["card fees", "supplies", "dishwashers, hosts and prep", "payroll tax"]);
  const running = runningCosts().lines.reduce((a, [what, cost]) => a + cost * (grows.has(what) ? 30 / n : 1), 0);
  const out = { days:n, sales:sum("revenue"), food:sum("food"), spoiled:sum("spoiled"), wages:sum("labor"),
                rent:rentDue(sum("revenue")), running,
                other:sum("other"), licence:G.licence ? LICENCE_RENEWAL : 0, marketing:marketingSpend() };
  out.oneOff = out.other;                  // before the crew's share, which does come back every month
  if(crewShare()) out.other -= Math.max(0, out.sales + out.other - out.food - out.spoiled - out.wages - out.rent - out.running - out.licence - out.marketing) * crewShare();
  out.profit = out.sales + out.other - out.food - out.spoiled - out.wages - out.rent - out.running - out.licence - out.marketing;
  return out;
}

/* What each of the last twelve months made here: one good month is luck, three are a business. */
function keepTheMonth(){
  const m = incomeStatement();
  if(!m || m.days < 20) return;
  G.earned.push(Math.round(m.profit));
  if(G.earned.length > 12) G.earned.shift();
}
const PROVEN = 3;
const siteProven = s => { const l = (s.earned || []).slice(-PROVEN); return l.length === PROVEN && l.at(-1) > 0 && l.reduce((a, b) => a + b, 0) > 0; };

/* ---------- what there is to sell ---------- */
/* What the owner has put into a restaurant and still has: nothing for publicity, recipes or things
   already sold. Read from what is there, so old saves need nothing. */
function propertyAt(site){
  let kit = 0;
  for(const st in site.stations) for(const u of site.stations[st]) kit += (EQUIPMENT.find(e => e.id === u.id) || { cost:0 }).cost;
  const perSeat = c => FURNITURE.reduce((a, f) => Math.abs(f.comfort - c) < Math.abs(a.comfort - c) ? f : a).perSeat;
  const room = site.fittings.reduce((a, f) => a + f.seats * perSeat(f.comfort), 0);
  // What was paid for the pitch, and floor bought since. A signed lease comes with its whole floor, and that floor is the
  // landlord's: counting it let a lease on a big hall be sold the same day for three times what it cost.
  const own = site.site, land = own.property ? own : SITES.find(x => x.id === own.id) || own, had = own.property ? own.maxArea : Math.min(900, land.maxArea);
  return Math.round(kit + room + land.key + Math.max(0, site.floorArea - had) * land.landPer +
                    (site.licence ? LICENCE_FEE : 0));
}
/* At what you would pay for it today. Worth nothing to a buyer, which is why it is not in groupWorth(). */
function stockValue(site){
  let n = 0;
  withSite(G.sites.indexOf(site), () => { for(const id in site.pantry) n += stockOf(id) * unitPrice(id); });
  return Math.round(n);
}

/* Everything at once, ready to show. */
function moneyReport(){
  const by = G.books.by, lines = Object.keys(BOOK).filter(k => by[k]).map(k => ({ id:k, what:BOOK[k][1], amount:Math.round(by[k]) }));
  const sites = G.sites.map((s, i) => { const v = restaurantValue(i); return { id:s.id, name:s.name, month:withSite(i, incomeStatement),
    fitOut:v.fitOut, goodwill:v.goodwill, worth:v.total, stock:stockValue(s) }; });
  return { cash:Math.round(G.cash), opened:G.books.opened, lines, off:Math.round(reconcile().off * 100) / 100,
           months:G.books.months, sites, owed:Math.round(loanOwed()), taxDue:taxOwed(),
           franchise:Math.round(franchiseWorth()), worth:groupWorth() };
}
