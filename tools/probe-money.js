// What grows with success: rent as a share of sales, a quarterly tax on profit, extra hands.
let fails = 0;
const check = (name, ok, more) => { if(!ok) fails++; print(`  ${ok ? "PASS" : "FAIL"}  ${name}  ${more == null ? "" : more}`); };
const near = (a, b) => Math.abs(a - b) <= 1;
const open = seed => { chosenChef = "cook"; LAUNCH_SPEND = 0; G = newGame(SITES[2], seed); fitOutOpening(CONCEPTS[1]); G.cash = 60000; };
const month = (revenue, covers) => { G.metrics = Array.from({ length:30 }, () => ({ revenue, covers, labor:revenue * .3, food:revenue * .2, profit:revenue * .5 })); };
const hands = () => runningCosts().lines.find(l => /dishwashers/.test(l[0]))[1];

open(1); month(600, 40);
check("a quiet restaurant pays the lease and no extra hands", rentNow() === G.site.rent && hands() === 0, rentNow());
month(3000, 160);
check("a busy one pays a tenth of its sales", near(rentNow(), 9000), rentNow());
check("and for hands past sixty covers a night, as a share of what they spend", near(hands(), 100 * 30 * (3000 / 160) * RUNNING.handsShare), hands());
month(3000, 260); const crowd = hands(); check("a crowd needs more hands each than a full house", near(crowd, 30 * (3000 / 260) * (100 * RUNNING.handsShare + 100 * RUNNING.crowdShare)), crowd);
month(1500, 260); check("a cheap crowd costs half what a dear one does", near(hands(), crowd / 2)); month(3000, 160);
let had = G.cash; const rented = G.ledger.rent; billTheMonth();
check("the month is billed that rent", near(G.ledger.rent - rented, 9000) && G.cash < had - 9000);

open(2);
check("fitting out counts against tax, so nothing is owed on day one", taxOwed() === 0, siteNet(G.sites[0]));
const opening = -siteNet(G.sites[0]);
G.ledger.revenue += opening + 40000;
check("a quarter of what is cleared beyond that", near(taxOwed(), 10000), taxOwed());
check("putting money into the building brings it down", (() => { G.ledger.capex += 8000; const t = taxOwed(); G.ledger.capex -= 8000; return near(t, 8000); })());
had = G.cash; payTax();
check("it is paid once", near(had - G.cash, 10000) && taxOwed() === 0 && near(G.tax.paid, 10000));
G.ledger.food += 6000; payTax();
check("a losing quarter pays nothing", near(had - G.cash, 10000));
G.ledger.revenue += 10000;
check("and comes off the next one", near(taxOwed(), 1000), taxOwed());

const saved = JSON.parse(JSON.stringify(saveState())); loadState(saved);
check("it survives a save", near(taxOwed(), 1000) && near(G.tax.paid, 10000));
delete saved.tax; for(const s of saved.sites) delete s.taxedTo; loadState(saved);
check("an older save is not billed for its past", taxOwed() === 0);
payTax(); G.ledger.revenue += 4000;
check("only for what comes after", near(taxOwed(), 1000), taxOwed());

open(3); G.cash = 500000; G.rep.floor = 1; openSite(SITES[0]); G.active = 0; G.sites[1].ledger.revenue += 200000;
const before = taxOwed(), price = restaurantValue(1).total; sellSite(1);
check("selling a restaurant does not wipe out its tax, and what it fetched is taxed too", before > 0 && near(taxOwed(), before + price * TAX.rate), before);

open(4); G.cash = 30000; const says = leavesYou(20000);
check("a purchase says how long the rest lasts", /\$10,000/.test(says) && /week/.test(says), says);
const due = G.tax; due.base = 100000; G.day = 86; advance(1, false);
check("the end of the day warns before tax falls due", /^Tax of/.test(dayReport().tomorrow[0]), dayReport().tomorrow[0]);
had = G.cash; while(G.day < 90) advance(1, false);
check("and the calendar collects it", G.tax.paid > 10000);
print(fails ? `${fails} CHECKS FAILED` : "ALL CHECKS PASSED");
