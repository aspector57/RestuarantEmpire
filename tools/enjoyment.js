// What a stretch of the game is like to live through: run by enjoyment.py, one line of JSON a game.
// The player takes the Advisor's first line twice a week, runs a project when there is one, hires replacements,
// and opens elsewhere once comfortable. FROM, SEEDS and YEARS come from outside.
function follow(top){
  if(!top) return false; const cash = G.cash;
  if(top.enter) enterCompetition(top.enter.tier, top.enter.dishId); else if(top.buy) buyEquip(top.buy); else if(top.repairAll) repairAll(); else if(top.upgrade) swapEquip(top.upgrade.from, top.upgrade.to);
  else if(top.refurbish) refurbish(top.refurbish); else if(top.repay) repayLoan(); else if(top.reprice) G.prices[top.reprice.id] = top.reprice.to; else if(top.addDish) putOnCard(top.addDish); else if(top.restock) restockNow();
  else if(top.cardAt) priceCardAt(top.cardAt); else if(top.keep) matchOffer(top.keep); else if(top.campaign) G.campaign = top.campaign; else if(top.stopCampaign) G.campaign = null; else if(top.hours) G.windows = top.hours.w;
  else if(top.id === "losing" && top.acts) top.acts[0].fn(); else if(top.seats) buySeats(top.seats); else if(top.extend) extendBuilding();
  else if(top.needsWage && G.cash > 6000){ const role = top.role === "server" ? "server" : "cook"; (role === "server" ? G.servers : G.cooks).push(makeStaff(role, 0.5)); }
  return !!(top.buy || top.upgrade || top.seats || top.extend) && G.cash < cash;
}
const median = a => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : 0;
const MARKS = [1, 7, 30, 90, 180, 365, 730, 1095, 1460, 1825, 3650];
for(let seed = FROM; seed < FROM + SEEDS; seed++){
  chosenChef = "cook"; LAUNCH_SPEND = 0; G = newGame(SITES[seed % 4], 7000 + seed); fitOutOpening(CONCEPTS[1]);
  const first = {}, once = (k, d) => { if(!(k in first)) first[k] = d; }, seenAt = {}, gaps = [], known = new Set(), team = new Set(); const rows = [];
  let events = 0, asked = 0, stops = 0, idle = 0, fresh = 0, setbacks = 0, recovered = 0, low = false, gone = 0, steps = 0, longest = 0, lastNew = 0, was = 0;
  const news = (k, d) => { if(!known.has(k)){ known.add(k); fresh++; longest = Math.max(longest, d - lastNew); lastNew = d; } };
  // Long stories are answered, a different way each time, as long as it can be paid for.
  const answer = d => { for(const x of situations().filter(x => x.until != null && eventById(x.id).story)){
    news("story:" + x.id, d); stories++; const can = x.choices.filter(c => c.affordable), c = can[(seed + stories) % can.length]; answerSituation(x.uid, c.index); } };
  let stories = 0;
  for(let d = 1; d <= YEARS * 365 && !isClosed(); d++){
    for(let i = 0; i < G.sites.length; i++) withSite(i, () => {
      while(G.cooks.length < 1) G.cooks.push(makeStaff("cook", 0.5)); while(G.servers.length < 1) G.servers.push(makeStaff("server", 0.5));
      for(const p of staffWithOffers()) if(G.cash > 3000) matchOffer(p);
      const todo = advise(); for(const a of todo){ news("advice:" + a.id, d); }
      if((d + i) % 3 === 0 && todo[0] && todo[0].id !== "losing" && follow(todo[0])) once("upgrade", d);
      if(!G.project && d > 20){ const o = projectOffers(); if(o.length && startProject(o[d % o.length].id)) news("project:" + o[d % o.length].id, d); }
      for(const p of hired()) team.add(p.id);
    });
    if(d % 30 === 0 && G.sites.length < 6){ const c = CONCEPTS[G.sites.length % CONCEPTS.length], s = SITES.find(s => canOpenSite(s, c) && !G.sites.some(x => x.site.id === s.id)) || SITES.find(s => canOpenSite(s, c));
      if(s && G.cash > 90000 + 60000 * G.sites.length + siteKey(s)){ openSite(s, c); once("second", d); } }
    // One that keeps losing money goes, as the Advisor says.
    if(d % 30 === 0 && G.sites.length > 1) for(let i = G.sites.length - 1; i >= 0; i--){ const a = withSite(i, advise).find(a => a.id === "losing"); if(a && a.acts && a.acts.length){ G.active = i; a.acts[0].fn(); G.active = 0; break; } }
    G.interrupt = null; const m = rivalMove(); if(m && m.acts.length) m.acts[seed % m.acts.length].fn();
    advance(1, true);
    if(G.interrupt){ stops++; news(G.interrupt.kind === "story" ? "came:" + G.interrupt.id : "stop:" + (G.interrupt.kind || G.interrupt.title), d); }
    answer(d);
    let tonight = 0;
    G.sites.forEach(s => { for(const e of (s.lastNight && s.lastNight.day >= G.day - 1 && s.lastNight.events) || []){ events++; tonight++; if(e.choice) { asked++; once("decision", d); }
      const k = s.site.id + e.id; if(k in seenAt) gaps.push(d - seenAt[k]); seenAt[k] = d; news("event:" + e.id, d); } });
    if(!tonight && !G.sites.some(s => s.project)) idle++;
    if(d % 30 === 0){ const p = G.sites.reduce((a, s, i) => a + (withSite(i, trailingMonthlyProfit) || 0), 0); if(p > 0) once("profit", d); if(p < 0 && !low){ low = true; setbacks++; } else if(p > 0 && low){ low = false; recovered++; } }
    const reached = careerBook().reduce((a, p) => a + p.reached.length, 0); if(reached > steps){ news("career:" + reached, d); steps = reached; }
    if(MARKS.includes(d)){ const now = new Set(); G.sites.forEach((s, i) => withSite(i, () => hired().forEach(p => now.add(p.id))));
      rows.push({ d, events, asked, stops, kinds:[...known].filter(k => k.startsWith("event:")).length, gap:median(gaps), idle, fresh:fresh - was, longest:Math.max(longest, d - lastNew), stories, worth:groupWorth(), sites:G.sites.length,
        left:team.size - now.size, team:now.size, regulars:G.sites.reduce((a, s, i) => a + withSite(i, regularsBest), 0), setbacks, recovered, steps }); was = fresh; }
  }
  print(JSON.stringify({ seed, shut:isClosed() ? G.day : 0, first, rows }));
}
