// What the game asks of a player, and what it gives without asking. Run by attention.py; one line of JSON a game.
// Every night is watched and every question answered. FROM, SEEDS, DAYS, SITES_WANTED and TRY come from outside.
// TRY: { career:"heir" } plays a career, { manager:1 } has one from day 61, { pace:{...} } tries other values of EVENTS_PACE, { before:1 } is the game before the calmer month, { calm:n } rations trouble, { rest:x, fresh:y } the chance ones.
// KIND is what a moment feels like; whether it asks for an answer is measured, not assumed.
const KIND = {}, kinds = {
  // Something has gone wrong in the running of the place.
  problem:"wrong-plate unhappy-table note-taker asked-again short-delivery cold-oven running-out gave-up bad-night broken-glasses refused-crate lost-table no-show cannot-eat bad-review back-door flood outbreak stop:cash stop:room stop:kitchen stop:price stop:rep",
  // Somebody needs an answer, and saying nothing has a price.
  decision:"conversation raise raise-due feud own-dish old-hand worn-out own-place wage-law landlord insurance street-news copycat rival-goes franchise-trouble offer stop:favor stop:cut stop:basket stop:hello stop:rival",
  // Something you could have, and lose little by leaving.
  chance:"story_card blogger off-menu late-table bigparty booking supplier-deal festival rival-launch holiday-parties warm-week recipe-idea regular-catering next-door local-paper office-order school-raffle four-became-seven busker manager better-way for-sale project-next project-stakes project-tempt grower cookbook cameras hotel-group jar school ten-visit crew-share successor",
  // Somebody is glad to be here, or has something to mark.
  celebration:"birthday-table proposal celebrity regular-party regular-friend opening-friends old-boss good-luck-card wedding last-dinner thousandth pupil year-end first report stop:competition",
  // What comes of something earlier: a thing to see or read.
  passive:"post booked festival-day trial-result catering-day paper-returns raffle-winners stop:story"
};
for(const k in kinds) for(const id of kinds[k].split(" ")) KIND[id] = k;
Object.assign(EVENTS_PACE, TRY.pace);
if(TRY.schedule === 0) setSchedule(false);
if(TRY.before){ Object.assign(EVENTS_PACE, { rest:1, fresh:1, calm:1 }); setSchedule(false); }      // the month as it was before 2027-01-02
// A breather: after a night with a question, tonight's chance ones come up only this often. Promises always keep.
let askedLast = false;
if(TRY.rest != null){ const plans = planTonight; planTonight = S => { const out = plans(S), keep = G.day === 1 || S.eventLuck() < (askedLast ? TRY.rest : TRY.fresh == null ? 1 : TRY.fresh); return keep ? out : out.filter(x => !x.slot); }; }
if(TRY.calm) for(const e of HOUSE_EVENTS) if(e.trouble) e.cooldown *= TRY.calm;
const LATEST = [14, 30, 60, 180, 365, 730, 1095], stageOf = d => LATEST.findIndex(n => d <= n);

for(let n = FROM; n < FROM + SEEDS; n++){
  chosenChef = CHEFS[n % CHEFS.length].id; LAUNCH_SPEND = 0; LIVE = null; LIVE_DONE = null;
  if(TRY.career) SIM.start({ background:TRY.career, seed:7000 + n, chefName:"Sam Reed" }); else { G = newGame(SITES[n % SITES.length], 7000 + n); fitOutOpening(CONCEPTS[1 + n % 3]); }
  let today; const rows = [], unsorted = new Set(), met = (id, asks, stops) => { if(!KIND[id]) unsorted.add(id); today.push([id, KIND[id] || "unsorted", asks ? 1 : 0, stops ? 1 : 0]); };
  const wasRaised = raise;
  raise = function(S, e, f, t){
    const paused = wasRaised(S, e, f, t), open = S.ask || (S.open || []).slice(-1)[0], asks = !!S.watched && !!open && open.kind === e.id && open.state === "open" && open.acts.length > 1;
    if(S.watched) met(e.id, asks, paused);               // elsewhere the staff dealt with it
    return paused;
  };
  const seen = new Set(), offers = new Set();
  // Conversations: one that starts by itself stops you; a card in the corner is there to be opened.
  const cards = new Set(), talks = () => { for(let k = 0; k < 40; k++){ const s = SIM.story(); if(!s) return;
    for(const w of s.waiting) if(!cards.has(w.id)){ cards.add(w.id); met("story_card", true, false); }
    const b = s.now; if(!b){ if(!s.waiting.length) return; SIM.do("storyOpen", { id:s.waiting[0].id }); continue; }
    if(!cards.has(b.id)){ cards.add(b.id); met("conversation", b.choices.length > 0, true); }
    const can = b.choices.filter(c => c.can); if(!(can.length ? SIM.do("storyChoose", { index:can[(n + G.day) % can.length].index }) : SIM.do("storyNext")).ok) return; } };
  const pick = list => { const can = list.filter(c => c.affordable); return can.length ? can[(n + G.day) % can.length].index : null; };
  for(let d = 1; d <= DAYS && !isClosed(); d++){
    today = [];
    if(SITES_WANTED > 1 && d === 181){ const had = G.cash; G.cash = 1e7; while(G.sites.length < SITES_WANTED) openSite(SITES.find(s => !G.sites.some(x => x.site.id === s.id)) || SITES[0], CONCEPTS[1]); G.cash = had + 60000 * (SITES_WANTED - 1); G.books.opened += G.cash - had; }
    G.sites.forEach((s, i) => withSite(i, () => {
      while(G.cooks.length < 2) G.cooks.push(makeStaff("cook", 0.5)); while(G.servers.length < 1) G.servers.push(makeStaff("server", 0.5));
      for(const p of staffWithOffers()) if(!offers.has(p.id + p.offer.by)){ offers.add(p.id + p.offer.by); met("offer", true, false); if(G.cash > 3000) matchOffer(p); }
    }));
    G.active = d % G.sites.length; talks();
    if(TRY.manager && d > 60) G.sites.forEach((s, i) => withSite(i, () => { if(!managerOf()) G.managerId = hired()[0].id; }));
    if(d % 3 === 0) for(const a of counsel()){ const b = adviceButtons(a).find(b => b.cost <= G.cash * 0.6 && b.id !== "hire"); if(b && a.id !== "expand"){ const at = G.active, many = G.sites.length; if(a.openSite) continue; b.act(); G.active = Math.min(at, G.sites.length - 1); break; } }
    const offered = projectOffers(); if(offered.length && !G.project) startProject(offered[d % offered.length].id);
    G.interrupt = null;
    openNight();
    for(let guard = 0; LIVE && guard < 400; guard++){
      const r = stepNight(LIVE.S.m + 5);
      for(const x of situations().filter(x => x.opened != null)){ const c = pick(x.choices); answerSituation(x.uid, c == null ? x.safe : c); }
      talks(); if(r.done) break;
    }
    const firsts = Object.keys(G.firsts || {}).length;
    closeNight();
    if(Object.keys(G.firsts || {}).length > firsts) met("first", false, false);
    const good = (dayReport() || { moments:[] }).moments.filter(x => /delighted\.$|to remember\.$/.test(x)).length; if(good) met("report", false, false);      // a line in the morning about somebody who was happy
    const stop = G.interrupt, acts = stop && (stop.acts || stop.actions) || [];
    if(stop && !stop.uid) met("stop:" + (["hello", "favor", "cut"].includes((rivalMove() || {}).kind) && stop.kind === "rival" ? rivalMove().kind : stop.kind || "story"), acts.length > 0, true);
    for(const x of situations().filter(x => x.opened == null)){
      if(!seen.has(x.uid)){ seen.add(x.uid); met(x.id, true, !!stop && stop.uid === x.uid); }
      const c = pick(x.choices); answerSituation(x.uid, c == null ? x.safe : c);
    }
    const m = rivalMove(); if(m && m.acts.length) m.acts[n % m.acts.length].fn();
    askedLast = today.some(m => m[2]);
    rows.push({ d, stage:stageOf(d), sites:G.sites.length, met:today });
  }
  raise = wasRaised;
  print(JSON.stringify({ n, shut:isClosed() ? G.day : 0, worth:Math.round(groupWorth()), by:G.books.by, standing:Math.round(G.rep.standing * 100), unsorted:[...unsorted], rows }));
}
