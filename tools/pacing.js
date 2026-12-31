/* HOW SOON THINGS HAPPEN. A report, not a check: one line of JSON a game.
     node/headless with FROM, SEEDS, DAYS set in front.
   The player is sensible and new: takes the first affordable thing the Advisor offers every other day,
   answers questions in turn, buys a small thing when there is money, and takes a project when offered. */
(function(){
  const from = typeof FROM === "undefined" ? 0 : FROM, count = typeof SEEDS === "undefined" ? 4 : SEEDS, days = typeof DAYS === "undefined" ? 365 : DAYS;
  const chefs = CHEFS.map(c => c.id);
  for(let n = from; n < from + count; n++){
    chosenChef = chefs[n % chefs.length]; LAUNCH_SPEND = 0; LIVE = null; LIVE_DONE = null;
    G = newGame(SITES[n % SITES.length], 7000 + n); fitOutOpening(CONCEPTS[1 + n % 3]);
    if(typeof HARDNESS !== "undefined" && typeof setDifficulty === "function") setDifficulty(HARDNESS);
    const at = {}, mark = k => { if(at[k] == null) at[k] = G.day; };
    let asked14 = 0, asked = 0, stops = 0;
    for(let d = 1; d <= days && !isClosed(); d++){
      G.active = 0;
      if(!G.cooks.length) G.cooks.push(makeStaff("cook", 0.45));
      if(!G.servers.length) G.servers.push(makeStaff("server", 0.45));
      const small = d > 2 && d % 3 === 0 && G.cash > 6000 && touchBook().find(t => t.can);
      if(small){ buyTouch(small.id); mark("small"); }
      if(d % 2 === 0) for(const a of counsel()){
        const b = adviceButtons(a).find(b => b.cost <= G.cash * 0.6);
        if(!b) continue;
        const kit = JSON.stringify([G.stations, G.seats].map(x => typeof x === "number" ? x : Object.values(x).map(us => us.map(u => u.id)))), sites = G.sites.length;
        b.act();
        mark("advised");
        G.active = 0;
        if(G.sites.length > sites) mark("second");
        else if(kit !== JSON.stringify([G.stations, G.seats].map(x => typeof x === "number" ? x : Object.values(x).map(us => us.map(u => u.id))))) mark("upgrade");
        break;
      }
      if(G.sites.length < 2 && counsel(true).some(a => a.id === "expand" && a.openSite)) mark("ready");
      const offers = projectOffers();
      if(offers.length && startProject(offers[d % offers.length].id)) mark("project");
      G.interrupt = null;
      const m = rivalMove(); if(m && m.acts.length) m.acts[0].fn();
      advance(1, true);
      if(G.interrupt) stops++;
      for(const x of situations().filter(x => x.until != null)){ asked++; if(d <= 14) asked14++; const c = x.choices.filter(c => c.affordable); answerSituation(x.uid, c[n % c.length].index); }
      const tonight = ((G.lastNight && G.lastNight.events) || []).length;
      if(tonight){ mark("question"); asked += tonight; if(d <= 14) asked14 += tonight; }
      if(Object.keys(G.habits || {}).length) mark("habit");
      if(G.metrics.length >= 7 && weekKept(G.metrics.slice(-7)) > 0) mark("week");
      if(G.metrics.length >= 30 && (incomeStatement() || { profit:-1 }).profit > 0) mark("month");
    }
    const f = G.firsts || {};
    print(JSON.stringify(Object.assign({ street:SITES[n % SITES.length].id, seed:n, closed:isClosed() ? G.day : null, cash:Math.round(G.cash), worth:Math.round(groupWorth()), sites:G.sites.length,
      asked14, asked, stops, firsts30:Object.values(f).filter(d => d <= 30).length, firstFirst:Math.min(...Object.values(f), 9999), regular:f.regular == null ? null : f.regular, loved:f.loved == null ? null : f.loved, known:f.known == null ? null : f.known }, at)));
  }
})();
