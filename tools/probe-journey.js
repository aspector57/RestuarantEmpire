// Two years played by five kinds of player, on each street. A report, not a pass mark: read it.
// Every night is opened and every question answered, so it counts what a person would be asked.
// check-all.py runs one player per job (PART); alone, this runs them all.
const STYLE = {
  "steady hand":  { advice:true,  answer:d => d.safe ?? 0 },
  "cheap":        { advice:true,  answer:d => d.acts.length - 1, supplier:"budget-wholesale", price:0.95, run:"exacting" },
  "craftsman":    { advice:true,  answer:() => 0, best:true, price:1.6, run:"teaching" },
  "empire":       { advice:true,  answer:d => d.safe ?? 0, expand:true, run:"warm" },
  "hands off":    { advice:false, answer:d => d.safe ?? 0 }
};
const DAYS = 730, SEEDS = 1, MARKS = [30, 90, 365, 730];
const names = Object.keys(STYLE).filter((n, i) => typeof PART === "undefined" || i === PART);

function follow(top){
  if(top.enter) enterCompetition(top.enter.tier, top.enter.dishId);
  else if(top.buy) buyEquip(top.buy);
  else if(top.repairAll) repairAll();
  else if(top.upgrade) swapEquip(top.upgrade.from, top.upgrade.to);
  else if(top.refurbish) refurbish(top.refurbish);
  else if(top.repay) repayLoan();
  else if(top.reprice) G.prices[top.reprice.id] = top.reprice.to;
  else if(top.addDish) putOnCard(top.addDish); else if(top.restock) restockNow();
  else if(top.cardAt) priceCardAt(top.cardAt);
  else if(top.keep) matchOffer(top.keep);
  else if(top.campaign) G.campaign = top.campaign;
  else if(top.stopCampaign) G.campaign = null;
  else if(top.hours) G.windows = top.hours.w;
  else if(top.seats) buySeats(top.seats);
  else if(top.extend) extendBuilding();
  else if(top.needsWage && G.cash > 6000){
    const role = top.role === "server" ? "server" : "cook", fits = G.applicants.filter(p => p.role === role).sort((a, b) => b.claim / b.wage - a.claim / a.wage)[0];
    const p = fits || makeStaff(role, 0.5);
    G.applicants = G.applicants.filter(x => x !== p);
    (role === "server" ? G.servers : G.cooks).push(p);
    return false;
  } else return false;
  return !!(top.buy || top.upgrade || top.seats || top.extend);
}

const said = {};
for(const name of names) for(let si = 0; si < SITES.length; si++){
  const how = STYLE[name], at = {};
  let stops = 0, shut = 0, firstUp = [], asks = 0, nights = 0, first = [], ids = {}, twice = 0, left = 0, staffDays = 0, faces = 0, steps = 0;
  for(let seed = 1; seed <= SEEDS; seed++){
    chosenChef = "cook"; LAUNCH_SPEND = 0; G = newGame(SITES[si], seed * 97 + si); fitOutOpening(CONCEPTS[1]); setPrefs({ pause:"all" });      // so that every question can be answered
    if(how.run) setStyle(how.run);
    let up = null, met = null, seenAt = {};
    for(let d = 1; d <= DAYS && !isClosed(); d++){
      G.active = (d - 1) % G.sites.length;                      // a day in each restaurant in turn
      const here = G.sites[G.active], crew = [...here.cooks, ...here.servers].map(p => p.id);
      if(how.supplier) G.supplier = how.supplier;
      if(how.best) for(const s of SUPPLIERS) if(supplierUnlocked(s) && s.tier > (SUPPLIERS.find(x => x.id === G.supplier) || {}).tier) switchSupplier(s.id);
      for(const p of staffWithOffers()) if(how.advice || G.cash > 3000) matchOffer(p);
      if(how.advice){ const top = advise()[0]; if(top && follow(top) && up == null) up = d; }
      if(how.price && d % 30 === 1) for(const id of G.onMenu) G.prices[id] = +(designedPrice(dishOf(id)) * how.price).toFixed(2);
      if(!G.cooks.length) G.cooks.push(makeStaff("cook", 0.45));
      if(!G.servers.length) G.servers.push(makeStaff("server", 0.45));
      if(how.expand && d % 30 === 0){
        const site = SITES.filter(s => canOpenSite(s)).sort((a, b) => b.key - a.key)[0];
        if(site && G.sites.length < 4 && G.cash > 60000 + siteKey(site)){ openSite(site); G.active = 0; }
        if(!franchiseBar() && !G.franchise) startFranchising();
        if(G.franchise){ const f = G.franchise; if(f.units.length > 3 && !f.managers){ setManagers(1); setPace("steady"); } while(f.managers && f.managers * 15 + 4 < f.units.length) setManagers(f.managers + 1); if(f.pace === "me") for(const p of f.people.slice()) if(p.seen >= 0.5) signFranchise(p.id, true); }
      }
      const m = rivalMove(); if(m && m.acts.length) m.acts[how.best ? 0 : m.acts.length - 1].fn();
      let q = 0;
      if(openNight()){
        while(LIVE.S.m < LIVE.endM){
          const x = stepNight(LIVE.endM).decision;
          if(!x) continue;
          const kind = x.kind || x.title, i = how.answer(x);
          if(met == null) met = LIVE.S.m - openHoursRange().from;
          if(d <= 90){ q++; if(x.critical) stops++; ids[kind] = (ids[kind] || 0) + 1; if(seenAt[kind] != null && d - seenAt[kind] < 7) twice++; seenAt[kind] = d; }
          const act = x.acts[Math.max(0, Math.min(x.acts.length - 1, i))]; if(act) act.fn();
        }
        closeNight();
      } else advance(1, false);
      G.interrupt = null;
      if(d <= 90){ asks += q; nights++; }
      const now = new Set([...here.cooks, ...here.servers].map(p => p.id));
      left += crew.filter(id => !now.has(id)).length / Math.max(1, crew.length); staffDays++;
      if(MARKS.includes(d)){ const a = at[d] || (at[d] = { cash:0, worth:0, stand:0, reg:0, open:0 }); a.cash += G.cash; a.worth += groupWorth(); a.stand += bestStanding(); a.reg += regularsBest(); a.open++; }
    }
    if(isClosed()) shut++;
    if(up != null) firstUp.push(up); if(met != null) first.push(met);
    steps += careerBook().reduce((a, p) => a + p.reached.length, 0); faces += G.sites.length;
  }
  const k = n => n == null ? "-" : Math.round(n / 1000) + "k", avg = l => l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : "-";
  print(`${name.padEnd(12)} ${SITES[si].id.slice(0, 9).padEnd(10)}` + MARKS.map(d => at[d] ? ` d${d}: ${k(at[d].cash/at[d].open)}/${k(at[d].worth/at[d].open)} st${Math.round(at[d].stand/at[d].open*100)} reg${Math.round(at[d].reg/at[d].open)}` : ` d${d}: gone`).join(" |") +
    ` | shut ${shut}/${SEEDS} sites ${(faces/SEEDS).toFixed(1)} steps ${(steps/SEEDS).toFixed(1)} | first upgrade d${avg(firstUp)}, first question ${avg(first)}m, ${(asks/nights).toFixed(2)}/night over 90 (${stops} stop the clock), ${Object.keys(ids).length} kinds, ${twice} repeats inside a week, staff leaving ${(left/staffDays*365*100).toFixed(0)}%/yr`);
}
print("(cash / group worth, then best standing and regulars)");
