// Five years played for each ambition: when is each step reached, by somebody trying for it and by
// somebody who is not? A report. `PART` picks one player; `YEARS` sets the length.
const span = typeof YEARS === "undefined" ? 5 : YEARS, seeds = typeof SEEDS === "undefined" ? [1, 2] : SEEDS;
function follow(top){
  if(!top) return;
  if(top.enter) enterCompetition(top.enter.tier, top.enter.dishId); else if(top.buy) buyEquip(top.buy); else if(top.repairAll) repairAll(); else if(top.upgrade) swapEquip(top.upgrade.from, top.upgrade.to);
  else if(top.refurbish) refurbish(top.refurbish); else if(top.repay) repayLoan(); else if(top.reprice) G.prices[top.reprice.id] = top.reprice.to; else if(top.addDish) putOnCard(top.addDish); else if(top.restock) restockNow();
  else if(top.cardAt) priceCardAt(top.cardAt); else if(top.keep) matchOffer(top.keep); else if(top.campaign) G.campaign = top.campaign; else if(top.stopCampaign) G.campaign = null; else if(top.hours) G.windows = top.hours.w;
  else if(top.id === "losing" && top.acts) top.acts[0].fn();
  else if(top.seats) buySeats(top.seats); else if(top.extend) extendBuilding();
  else if(top.needsWage && G.cash > 6000){ const role = top.role === "server" ? "server" : "cook", p = G.applicants.filter(p => p.role === role).sort((a, b) => b.claim / b.wage - a.claim / a.wage)[0] || makeStaff(role, 0.5);
    G.applicants = G.applicants.filter(x => x !== p); (role === "server" ? G.servers : G.cooks).push(p); }
}
const branch = different => { const c = different ? CONCEPTS.filter(c => !G.sites.some(s => kindOf(s) === c.id))[0] : CONCEPTS.find(c => c.id === "neighborhood-standard");
  const site = SITES.filter(s => canOpenSite(s, c) && !G.sites.some(x => x.site.id === s.id)).concat(SITES.filter(s => canOpenSite(s, c)))[0];
  if(site && G.cash > 90000 + 60000 * G.sites.length + siteKey(site)) openSite(site, c); };
const PLAY = {
  "one place, hands off": { one:true, idle:true },
  "one place, for the food": { one:true, best:true },
  "one place, for the street": { one:true, warm:true },
  "five kinds": { grow:d => d % 30 === 0 && G.sites.length < 6 && branch(true) },
  "rescuer": { grow(d){ setPolicy("for-sale", G.cash > 250000 ? 0 : 1); } },
  "franchise": { grow(d){ if(d % 10) return; if(G.sites.length < 2) branch(false); if(!franchiseBar() && !G.franchise) startFranchising(); const f = G.franchise; if(!f) return;
      if(f.pace === "me") for(const p of f.people.slice()) if(p.seen >= 0.55 && wouldSign(p, false)) signFranchise(p.id, false);
      if(f.units.length > 3 && !f.managers){ setManagers(1); setPace("steady"); } while(f.managers && f.managers * 15 + 4 < f.units.length) setManagers(f.managers + 1); } },
  "group and franchise": { grow(d){ PLAY["franchise"].grow(d); if(d % 30 === 0 && G.sites.length < 8) branch(false); } }
};
const who = Object.keys(PLAY).filter((n, i) => typeof PART === "undefined" || i === PART);
for(const name of who) for(const seed of seeds){
  const how = PLAY[name], reached = {}; let calm = 0, last = 0, quiet = 0;
  chosenChef = "cook"; LAUNCH_SPEND = 0; G = newGame(SITES[seed % 2 ? 2 : 0], 500 + seed); fitOutOpening(CONCEPTS[1]); if(how.warm) setStyle("warm"); if(how.best) setStyle("teaching");
  if(how.start) how.start();
  const marks = [];
  for(let d = 1; d <= span * 365 && !isClosed(); d++){
    G.active = (d - 1) % G.sites.length;
    while(G.cooks.length < 1) G.cooks.push(makeStaff("cook", 0.5)); while(G.servers.length < 1) G.servers.push(makeStaff("server", 0.5));
    if(!how.idle){ for(const p of staffWithOffers()) if(G.cash > 3000) matchOffer(p); follow(advise()[0]); }
    if(how.best){ for(const s of SUPPLIERS) if(supplierUnlocked(s) && s.tier > (SUPPLIERS.find(x => x.id === G.supplier) || {}).tier) switchSupplier(s.id); if(d % 30 === 1) priceCardAt(1.5); }
    if(how.best && d > 60){
      const dish = [...G.onMenu].map(dishOf).filter(r => r.cat !== "drink").sort((a, b) => compScore(b.id).total - compScore(a.id).total)[0];
      if(dish && !rndState().spend && G.cash > 15000 && refineLevel(dish.id) < RND.tiers.length) setDevelopment(dish.id, 1800);
      if(dish && d > 700 && !G.extras[dish.id]) G.extras[dish.id] = (EXTRAS[dish.id] || []).slice(0, 2).map(x => x.id);
      const c = COMPETITIONS.find(c => compUnlocked(c) && !G.comps.won[c.id]), e = G.comps.entry;
      if(c && !e) enterCompetition(c.id, dish.id);
      if(e && e.basket && e.pick == null) chooseBasket(Math.max(0, e.basket.findIndex(o => basketFit(o, e.dishId, e.theme))));
    }
    if(how.grow) how.grow(d);
    G.interrupt = null; const m = rivalMove(); if(m && m.acts.length) m.acts.at(-1).fn();
    advance(1, false);
    for(const p of careerBook()) if(p.reached.length > (reached[p.id] || []).length){ (reached[p.id] = reached[p.id] || []).push(Math.round(d / 30)); last = d; }
    if(d - last > 180) quiet++;
    if(d === 365 || d === 730 || d === 1095 || d === 1825 || d === 3650) marks.push(`${d / 365}y ${Math.round(groupWorth() / 1000)}k/${G.sites.length}`);
  }
  print(`${name.padEnd(26)} s${seed}${isClosed() ? " SHUT" : ""} worth ${marks.join(" ")} | ` + careerBook().map(p => `${p.id.slice(0, 6)} ${(reached[p.id] || []).join(",") || "-"}`).join(" | ") + ` | ${Math.round(quiet / G.day * 100)}% of days half a year or more since the last step`);
}
