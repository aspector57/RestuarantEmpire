// Franchising: who you sign, what the agreement does, real money, and no busywork at a hundred.
let fails = 0;
function check(name, ok, got){ print(`  ${ok ? "PASS" : "FAIL"}  ${name}  ${got ?? ""}`); if(!ok) fails++; }
const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1], money = n => { G.cash += n; G.books.opened += n; };
function top(seed, stand = 0.8, month = 60000){
  chosenChef = "cook"; LAUNCH_SPEND = 0; G = newGame(SITES[2], seed); fitOutOpening(CONCEPTS[1]); money(400000); openSite(SITES[2]);
  for(const s of G.sites){ s.rep.standing = stand; s.earned = [4000, 4000, 4000]; s.recent = Array.from({ length:30 }, () => ({ revenue:month/30, food:month/30*.28, labor:month/30*.3, covers:80 })); }
}
/* One chain, a month at a time, answering what reaches the desk. */
function chain(seed, months, o = {}){
  top(seed, o.stand, o.month); G.franchise = newFranchise(); Object.assign(G.franchise.terms, o.terms || {}); G.asked = 0; const first = { good:null };
  for(let m = 1; m <= months; m++){
    G.day += 30; for(const s of G.sites) s.rep.standing = o.stand || 0.8; if(G.cash < 200000) money(200000);
    const f = G.franchise, need = Math.max(1, Math.ceil((f.units.length - 4) / FRANCHISE.looksAfter));
    if(!o.alone){ if(need !== f.managers) setManagers(need); if(f.pace !== (o.pace || "steady")) setPace(o.pace || "steady"); }
    else for(const p of f.people.slice()) signFranchise(p.id, true);
    franchiseMonth();
    for(const t of G.threads.filter(t => t.id === "franchise-trouble")){ G.asked++; const u = unitById(t.data.unitId); if(u) settle(u, t.data.trouble, sensible(u, t.data.trouble)); closeEntry(t, "done", ""); }
    if(first.good == null && profitableUnits() >= 50) first.good = m;
  }
  const f = G.franchise;
  return { open:f.units.length, good:profitableUnits(), closed:f.closed, net:f.months.reduce((a, m) => a + m.net, 0), last:f.last, worth:franchiseWorth(), q:f.units.reduce((a, u) => a + u.quality, 0) / Math.max(1, f.units.length), first:first.good, asked:G.asked, off:reconcile().off };
}
const many = (months, o) => { const r = [1, 2, 3, 4, 5, 6, 7].map(s => chain(s, months, o)); return Object.fromEntries(Object.keys(r[0]).map(k => [k, med(r.map(x => x[k] ?? 999))])); };

top(1, 0.65); check("it wants a name first", !!franchiseBar() && !startFranchising());
top(1); for(const s of G.sites) s.earned = [9000]; check("and three months of earning, not one", !!franchiseBar());
top(1); check("then it can start, with people waiting", startFranchising() && G.franchise.people.length === 2 && G.threads.length >= 0);
{
  const f = G.franchise, book = franchiseBook(), p = f.people[0]; p.capital = 200000; p.asks = null;
  check("nobody signs without you", !setPace("fast") && f.pace === "me");
  const had = G.cash, said = signFranchise(p.id, false);
  check("a signing is the fee less the training", f.units.length === 1 && Math.abs(G.cash - had - 30000 + 6000) < 0.01, said);
  check("references cost, and then you see what they are", checkReferences(f.people[0].id) && f.people[0].seen === +strengthOf(f.people[0]).toFixed(2));
  const q = f.people[0]; Object.assign(q, { asks:"royalty", seen:0.9, commitment:0.1, capital:200000 });
  check("a good one walks if you will not bend", !wouldSign(q, false) && wouldSign(q, true) && /gone to somebody else/.test(signFranchise(q.id, false)));
  for(let m = 0; m < 12; m++){ G.day += 30; for(const s of G.sites) s.rep.standing = 0.8; franchiseMonth(); }
  const u = f.units[0], v = unitView(u), m = v.months.at(-1);
  const sum = m.sales - m.food - m.labor - m.rent - m.running - m.royalty - m.advertising - (m.profit), interest = u.owes * 0.007;
  check("the profit is the sales less every line", sum >= -8 && sum < 900, `${Math.round(sum)} of it interest`);
  check("and your share is really the share of the sales", Math.abs(m.royalty - m.sales * (termOf(u.terms, "royalty") - u.off)) < 2 || u.holiday > 0);
  check("a screen gets plain data", JSON.stringify(JSON.parse(JSON.stringify(franchiseBook()))) === JSON.stringify(franchiseBook()) && book.towns.length === TOWNS.length);
  check("the books agree", Math.abs(reconcile().off) < 0.01);
  // Profitable is about money. A lovely restaurant that loses it is not, and one good month is not enough.
  u.quality = 0.95; u.total.months = 12; u.months = Array.from({ length:12 }, () => [0,30000,0,0,0,0,0,0,0,-500]);
  check("lovely and losing money is not profitable", !unitProfitable(u)); u.months.push([0,30000,0,0,0,0,0,0,0,9000]);
  check("nor is one good month", !unitProfitable(u)); u.months = Array.from({ length:12 }, () => [0,30000,0,0,0,0,0,0,0,900]); u.quality = 0.4;
  check("a plain one that keeps earning is", unitProfitable(u)); u.total.months = 3; check("but not before six months", !unitProfitable(u));
}
{
  top(5); G.franchise = newFranchise(); const f = G.franchise; newApplicants(f, franchiseLuck("x"), 1); f.people[0].capital = 250000; f.people[0].asks = null; signFranchise(f.people[0].id, false);
  const u = f.units[0]; franchiseMonth(); u.cash = -40000; G.day += 30; franchiseMonth();
  const s = situations().find(x => x.id === "franchise-trouble");
  check("somebody going broke comes to your desk", !!s && s.choices.length === 3, s && s.title);
  answerSituation(s.uid, 0); check("and can be helped", u.holiday === 6 && !situations().some(x => x.id === "franchise-trouble"));
  G.day += 30; franchiseMonth(); check("no share means no share", u.months.at(-1)[6] === 0);
  const price = buyBackPrice(u), had = G.cash; check("bought back at the price shown", buyBack(u.id) && u.mine && Math.abs(had - G.cash - price) < 0.01, price);
  G.day += 30; const c = G.cash; franchiseMonth(); check("and then what it makes is yours", Math.abs(G.cash - c - (u.months.at(-1)[9] - FRANCHISE.support)) < 2);
  u.mine = false; u.cash = -40000; G.day += 30; franchiseMonth(); const d = G.threads.find(t => t.id === "franchise-trouble"), before = bestStanding(); closeUnit(u, "x");
  check("a closing hurts the name", bestStanding() < before); G.interrupt = null; advance(2, false);
  check("and a question about somewhere gone goes too", !d || !G.threads.includes(d));
}
const usual = many(72), careful = many(72, { pace:"careful" }), fast = many(72, { pace:"fast" }), greedy = many(72, { terms:{ fee:2, royalty:2, ads:2, training:0 } }), kind = many(72, { terms:{ fee:0, royalty:0, training:2, area:1 } }), alone = many(72, { alone:true });
const show = (n, r) => print(`    ${n.padEnd(9)} six years: ${r.open} open, ${r.good} profitable, ${r.closed} closed, ${formatMoney(r.last)} a month, ${formatMoney(r.net)} kept, worth ${formatMoney(r.worth)}, quality ${r.q.toFixed(2)}, fifty at month ${r.first}, ${r.asked} questions`);
show("usual", usual); show("careful", careful); show("fast", fast); show("greedy", greedy); show("kind", kind); show("alone", alone);
check("asking for everything gets fewer people", greedy.open < usual.open * 0.6);
check("a kind agreement is a smaller, better chain", kind.open < usual.open && kind.q > usual.q + 0.05 && kind.closed <= usual.closed);
check("signing anybody grows faster and closes more", fast.first <= careful.first && fast.closed >= careful.closed);
check("fifty profitable ones takes years, not months", usual.first >= 30 && usual.first < 72, usual.first);
check("doing it all yourself holds you back", alone.open < usual.open && alone.q < usual.q);
check("managers keep it off your desk", usual.asked <= 12, usual.asked);
check("a big chain does not fill the desk", alone.asked <= 72 * FRANCHISE.desk);
check("every dollar is in the books", [usual, fast, greedy, kind, alone].every(r => Math.abs(r.off) < 0.01));
{
  chain(3, 60); const t = Date.now(); for(let i = 0; i < 12; i++){ G.day += 30; franchiseMonth(); } check("a month of a big chain is quick", (Date.now() - t) / 12 < 25, `${((Date.now() - t) / 12).toFixed(1)} ms for ${G.franchise.units.length}`);
  const save = JSON.parse(JSON.stringify(saveState())), was = JSON.stringify(franchiseBook()); loadState(save); check("it survives a save", JSON.stringify(franchiseBook()) === was, `${Math.round(JSON.stringify(save.franchise).length / 1000)} KB`);
  save.franchise = { since:10, pace:"steady", units:Array.from({ length:30 }, (_, i) => ({ id:"f" + i, town:"Salem", operator:0.9, quality:0.7, since:20 })), seq:30, due:0.4, closed:2, last:9000 };
  loadState(save); G.day += 30; franchiseMonth(); check("and an older one gets people to run it", G.franchise.units.length >= 28 && G.franchise.units.filter(u => u.since === 20).every(u => u.who && u.months.length === 1) && Number.isFinite(franchiseWorth()));
}
print(fails ? `${fails} CHECKS FAILED` : "ALL CHECKS PASSED");
