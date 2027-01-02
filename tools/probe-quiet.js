/* QUIET MOMENTS: written down only when they happened, told once, the same watched or skipped. */
let bad = 0; const ok = (n, p, more = "") => { if(!p) bad++; print(p ? "ok   " : "FAIL ", n, more); };
const kinds = {}; let days = 0, told = 0; const perSite = new Set(); let twice = 0, soon = 0;
for(let n = 1; n <= 6; n++){
  chosenChef = CHEFS[n % CHEFS.length].id; G = newGame(SITES[n % SITES.length], 8100 + n); fitOutOpening(CONCEPTS[1 + n % 3]); G.cash = 60000;
  const last = {};
  for(let d = 0; d < 160 && !isClosed(); d++){
    while(G.cooks.length < 2) G.cooks.push(makeStaff("cook", 0.6)); while(G.servers.length < 1) G.servers.push(makeStaff("server", 0.6));
    for(const x of situations().filter(x => x.opened == null)) answerSituation(x.uid, x.choices.find(c => c.affordable) ? x.choices.find(c => c.affordable).index : x.safe);
    const was = (G.quiet || []).length, day = G.day; G.interrupt = null;
    if(d % 2 === 0) SIM.skip(1); else { openNight(); let shown = null; for(let g = 0; LIVE && g < 200; g++){ const r = stepNight(LIVE.S.m + 5); const q = SIM.quiet(); if(q) shown = q; for(const x of situations().filter(x => x.opened != null)) answerSituation(x.uid, 0); if(r.done) break; } const q = (G.quiet || []).filter(q => q.day === day)[0]; if(q && !shown) kinds.unseen = (kinds.unseen || 0) + 1; if(shown && /[{}]|undefined/.test(shown.say)) kinds.broken = shown.say; closeNight(); }
    days++;
    const now = (G.quiet || []).filter(q => q.day === day); if(now.length > 1) twice++;
    for(const q of now){ kinds[q.kind] = (kinds[q.kind] || 0) + 1; if(last[q.kind] != null && day - last[q.kind] < 9) soon++; last[q.kind] = day; told++; }
  }
}
print("   in " + days + " days: " + JSON.stringify(kinds));
ok("most kinds turn up by themselves", ["candle", "old_order", "off_menu", "hundred", "friend"].filter(k => kinds[k]).length >= 4);
ok("seen in the room whenever they are written down there", !kinds.unseen && !kinds.broken, JSON.stringify(kinds));
ok("once a day at most, and no kind again for nine days", !twice && !soon); ok("not every day either", told / days < 0.35 && told / days > 0.03, (told / days).toFixed(2));
const text = JSON.stringify(SIM.save()); SIM.load(JSON.parse(text)); ok("they keep", JSON.stringify(SIM.save()) === text);
/* A restaurant the player is not in. */
SIM.start({ seed:3 }); G.cash = 1e6; G.rep.word = 20000; openSite(SITES.find(s => s.id !== G.site.id), CONCEPTS[1]); G.active = 0;
withSite(1, () => noticed({ present:false }, "old_order", { party:1, at:1, guest:"June Park" }));
G.active = 0; const day = G.day, name = G.sites[1].name || G.sites[1].site.name; SIM.skip(1);
G.quiet = G.quiet.filter(q => q.kind === "old_order"); G.memories = []; G.firstNews = null;
ok("the morning tells about the other place, by name", dayReport().moments.some(m => m === `At ${name}, June Park ordered the usual with a nod.`), JSON.stringify(dayReport().moments));
const old = JSON.parse(JSON.stringify(SIM.save())); delete (old.save || old).quiet; ok("a save from before loads", SIM.load(old).ok !== false && Array.isArray(G.quiet));
print(bad ? bad + " CHECKS FAILED" : "all good"); if(bad) throw Error(bad + " failed");
