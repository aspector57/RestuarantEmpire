/* Closed books: every dollar has a name, cash is always what the books say, nothing is charged or
   counted twice, and buying and selling cannot make money. Never sets G.cash: that would hide a leak. */
let fails = 0;
const check = (name, ok, more) => { if(!ok) fails++; print(`  ${ok ? "PASS" : "FAIL"}  ${name}  ${more == null ? "" : more}`); };
const near = (a, b, by = 0.01) => Math.abs(a - b) <= by;
const give = n => { G.cash += n; G.books.opened += n; };              // an outside gift, written down
const open = (seed, site = 2, concept = 1) => { chosenChef = "cook"; LAUNCH_SPEND = 0; G = newGame(SITES[site], seed); fitOutOpening(CONCEPTS[concept]); };
const off = () => Math.abs(reconcile().off);
const reload = () => loadState(JSON.parse(JSON.stringify(saveState())));

/* A year and a half of somebody pressing everything, on several seeds. */
let worst = 0, nights = 0, short = 0;
const seen = new Set();
for(let seed = 1; seed <= 6; seed++){
  open(seed, seed % 4, seed % CONCEPTS.length); give(400000);
  const luck = rng(seed * 77);
  const pick = list => list[Math.floor(luck() * list.length)];
  for(let d = 0; d < 540 && !isClosed(); d++){
    if(luck() < 0.15) buyEquip(pick(EQUIPMENT));
    if(luck() < 0.06){ const u = (G.stations[pick(Object.keys(G.stations))] || [])[0]; if(u) sellEquip(EQUIPMENT.find(e => e.id === u.id)); }
    if(luck() < 0.1) buySeats(pick(FURNITURE));
    if(luck() < 0.03) extendBuilding();
    if(luck() < 0.02) refurbish("standard");
    if(d === 30) G.campaign = { channel:"local", claim:"ingredients" };
    if(d === 40){ G.rnd.on = [...G.onMenu][0]; G.rnd.spend = RND_SPEND[RND_SPEND.length - 1].perMonth; }
    if(d % 97 === 50) enterCompetition(COMPETITIONS[0].id, [...G.onMenu][0]);
    if(d === 60 || d === 200) openSite(SITES[(seed + d) % 4], pick(CONCEPTS));
    if(d === 300 && G.sites.length > 1) sellSite(G.sites.length - 1);
    if(d === 250){ G.sites.forEach(s => s.rep.standing = 0.8); startFranchising("fast"); }
    if(d === 120 && seed % 2) takeLoan();
    if(d === 240) repayLoan();
    const move = rivalMove(), act1 = move && move.acts && pick(move.acts);
    if(act1 && act1.fn) act1.fn();
    G.policies = {};
    for(const e of HOUSE_EVENTS) G.policies[e.id] = Math.floor(luck() * 3);
    for(const role of ["cooks", "servers"]) if(!G[role].length) G[role].push(makeStaff(role.slice(0, -1), 0.5));
    advance(1, false); nights++;
    worst = Math.max(worst, off());
    for(const s of G.sites) for(const id in s.pantry) for(const b of s.pantry[id]) if(b.qty < -1e-9) short++;
    if(d === 333){ const cash = G.cash; reload(); worst = Math.max(worst, off(), Math.abs(cash - G.cash)); }
  }
  for(const k in G.books.by) seen.add(k);
}
check(`the bank matches the books on every one of ${nights} nights`, worst < 0.01, `worst gap $${worst.toFixed(4)}`);
check("no ingredient ever goes below nothing", short === 0);
const never = Object.keys(BOOK).filter(k => !seen.has(k));
print("        kinds of money moved: " + seen.size + " of " + Object.keys(BOOK).length + (never.length ? ". Not reached here: " + never.join(", ") : ""));
{
  const l = G.sites[0].ledger, sum = line => Object.keys(BOOK).filter(k => BOOK[k][0] === line).reduce((a, k) => a + (l.by[k] || 0), 0);
  check("a restaurant's lines add up from their parts", near(l.revenue, sum("revenue")) && near(l.food, -sum("food")) && near(l.labor, -sum("labor")) &&
        near(l.running, -sum("running")) && near(l.capex, -sum("capex")));
}

/* Buying and selling. */
open(11); give(200000);
const worth0 = groupWorth(), prop0 = propertyAt(G.sites[0]), oven = EQUIPMENT.find(e => e.station === "oven");
for(let i = 0; i < 20; i++){ buyEquip(oven); sellEquip(oven); }
check("buying and selling an oven twenty times loses money", groupWorth() < worth0 - 5000, groupWorth() - worth0);
check("and leaves nothing behind in the value of the building", propertyAt(G.sites[0]) === prop0);
{
  const cash = G.cash; G.rnd.on = [...G.onMenu][0]; G.rnd.spend = RND_SPEND[RND_SPEND.length - 1].perMonth; spendOnDevelopment();
  check("recipe development is not something a buyer pays for", propertyAt(G.sites[0]) === prop0 && near(cash - G.cash, G.rnd.spend) && G.rnd.spend > 0);
}
{
  openSite(SITES[2]);
  const had = G.cash, w = groupWorth(); sellSite(1);
  check("selling moves worth from the building to the bank, less tax, and makes none", groupWorth() <= w && G.cash > had, groupWorth() - w);
}
{
  const w = groupWorth(); takeLoan();
  check("borrowing does not make you richer", groupWorth() === w, groupWorth() - w);
  const owed = G.loan.owed; chargeLoanInterest();
  check("interest is added to the debt", near(G.loan.owed, owed * (1 + LOAN.monthlyRate)) && groupWorth() < w);
  const cash = G.cash, due = G.loan.owed; repayLoan();
  check("the loan is paid back once", near(cash - G.cash, due) && loanOwed() === 0 && off() < 0.01);
}

/* Profit means after every bill. */
open(12); give(50000); advance(40, false);
{
  const m = incomeStatement(), cost = m.food + m.spoiled + m.wages + m.rent + m.running + m.licence + m.marketing - m.other;
  check("monthly profit is sales less every bill", near(m.profit, m.sales - cost) && m.running > 0 && near(trailingMonthlyProfit(), m.profit), Math.round(m.profit));
}
{
  let far = 0;
  for(let s = 20; s < 28; s++){
    open(s); give(50000); G.standingOrder = true;
    for(const e of HOUSE_EVENTS) if(e.routine) setPolicy(e.id, e.safe);
    advance(30, false);
    const stock = stockValue(G.sites[0]), was = Object.assign({}, G.ledger.by); advance(30, false);
    let moved = stockValue(G.sites[0]) - stock;
    for(const k of ["sales", "food", "wages", "rent", "running", "functions", "goodwill", "events"]) moved += (G.ledger.by[k] || 0) - (was[k] || 0);
    far = Math.max(far, Math.abs(moved - incomeStatement().profit));
  }
  check("and agrees with what the month really brought, stock included", far < 1500, `worst $${Math.round(far)}`);
}

/* Things a save used to lose. */
G.campaign = { channel:"local", claim:"ingredients" }; reload();
check("a marketing campaign survives a save", !!campaign());
{
  give(100000); openSite(SITES[2]);
  const bill = i => { const was = G.books.by.marketing || 0; withSite(i, billTheMonth); return was - (G.books.by.marketing || 0); };
  check("a campaign is paid for by the restaurant that runs it, once", bill(0) > 0 && bill(1) === 0);
}
{
  const old = JSON.parse(JSON.stringify(saveState())); delete old.books;
  for(const s of old.sites) delete s.ledger.by;
  loadState(old); advance(35, false);
  check("a save from before the books starts them from today", off() < 0.01 && G.books.months.length > 0);
}

/* A health inspector warns first, comes back, and fines a restaurant what it can feel but survive. */
{
  let fined = 0, unwarned = 0, worst = 0, cleared = 0;
  for(let s = 60; s < 84; s++){
    open(s); give(50000);
    for(let i = 0; i < 240; i++){
      const was = G.warned, fines = G.books.by.fines || 0;
      if(i < 90 || s % 2) for(const id of menuIngredients()) if(i % 6 === 0) orderStock(id, 25);       // half of them learn
      advance(1, false);
      const paid = fines - (G.books.by.fines || 0);
      if(paid > 0){ fined++; if(was == null) unwarned++; worst = Math.max(worst, paid / G.metrics.slice(-30).reduce((a, m) => a + m.revenue, 0)); }
      else if(was != null && G.warned == null) cleared++;
    }
  }
  check("nobody is fined without a warning, or more than they can bear", fined > 0 && !unwarned && worst < 0.25, `${fined} fines, worst ${Math.round(worst * 100)}% of a month's sales`);
  check("and putting it right closes the file", cleared > 0, cleared);
}

/* A plate sent back by somebody who then walks out never cost you a meal you had not sold. */
{
  let bad = 0;
  for(let s = 40; s < 60; s++){
    open(s); give(50000); G.cooks[0].skill = 0.05;
    for(let i = 0; i < 25; i++){ advance(1, false); if(G.metrics[G.metrics.length - 1].revenue < 0) bad++; }
  }
  check("a night's takings are never negative", bad === 0, bad);
}
print(fails ? `\n${fails} FAILED` : "\nall good");
