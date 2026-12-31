// Years two to five: every long story, every answer to it, everything that comes of it, and the streets.
let bad = 0; const ok = (name, pass, more = "") => { if(!pass) bad++; print(pass ? "  pass" : "  FAIL", name, more); };
const begin = (site, seed) => { chosenChef = "cook"; LAUNCH_SPEND = 0; G = newGame(SITES[site], seed); fitOutOpening(CONCEPTS[1]); };
const crew = () => G.sites.forEach((s, i) => withSite(i, () => { while(G.cooks.length < 3) G.cooks.push(makeStaff("cook", 0.65)); while(G.servers.length < 2) G.servers.push(makeStaff("server", 0.6)); }));
const days = (n, fn) => { for(let d = 0; d < n; d++){ crew(); if(fn) fn(); advance(1, false); } };
const rich = n => { G.books.opened += n - G.cash; G.cash = n; };

begin(1, 41); rich(400000); openSite(SITES[2], CONCEPTS[1]); G.active = 0; days(380);
ok("nothing before the end of the first year", G.story.told.length <= 1 && SITES.every(s => streetOf(s.id).had.every(c => c.told >= 400)));
ok("the year in review asked its question", G.sites.some(s => s.threads.some(t => t.id === "year-end") || s.diary.some(t => t.id === "year-end")));

// Somebody to tell every story about.
rich(3000000); G.sites.forEach((s, i) => withSite(i, () => { clearDiary("test"); G.rep.standing = 0.8; for(const p of everyone()) p.since = 1;
  for(const p of G.guests.slice(0, 5)){ p.visits = 30; p.loyalty = 0.9; } G.bonds = [{ a:hired()[0].id, b:hired()[1].id, kind:"friends", since:1 }]; hired()[2].skill = 0.8;
  while(G.metrics.length < 950) G.metrics.unshift(Object.assign({}, G.metrics[0])); }));
if(!G.rival) rivalArrives("day"); G.rival.site = G.sites[0].site.id; G.rival.closed = null; G.rival.ask = null; G.rival.regard = 50;
G.story.gone = [{ id:"x1", name:"Ada Moss", role:"cook", skill:0.6, trait:"steady", potential:0.8, days:200, left:G.day - 200, site:G.sites[0].id, how:"left" }];
G.story.told = []; G.story.waiting = []; G.story.shows = [];
const base = JSON.stringify(saveState()), back = () => { loadState(JSON.parse(base)); };
const made = { pupil:{ name:"Iris Faber" }, flood:{ cost:9000, pays:4500, nights:0 }, "street-news":{ change:"magazine", where:SITES[1].name, from:G.day + 45 }, "ten-visit":{ last:4, cost:900 }, "year-end":{ year:2, says:"Fine." } };
const never = [], wrong = [], words = x => !x || !/undefined|NaN|null|\[object/.test(x); let answers = 0, halves = 0, lapsed = 0;
for(const t of STORIES){
  back(); let at = -1, f = made[t.id] || null;
  if(f) at = 0; else for(let i = 0; i < G.sites.length && !f; i++){ f = withSite(i, () => t.find(i)); at = i; }
  if(!f){ never.push(t.id); continue; }
  const count = withSite(at, () => t.choices(JSON.parse(JSON.stringify(f))).length);
  if(count < 2) wrong.push(t.id + " is not a question");
  if((t.safe || 0) >= count) wrong.push(t.id + " has no safe answer");
  back(); putOnDesk(at, t.id, JSON.parse(JSON.stringify(f)), 1); G.cash = 50; const left = situations().find(x => x.id === t.id);
  if(left && !left.choices[t.safe || 0].affordable) wrong.push(t.id + ": leaving it costs money you may not have");
  back(); const asked = putOnDesk(at, t.id, JSON.parse(JSON.stringify(f)), 1).uid; advance(3, false); lapsed++;
  if(situations().some(x => x.uid === asked) || Math.abs(reconcile().off) > 0.01) wrong.push(t.id + " never let go of the desk");
  for(let c = 0; c < count; c++) for(let luck = 0; luck < 4; luck++){
    back(); G.story.seq = luck * 100; putOnDesk(at, t.id, JSON.parse(JSON.stringify(f)));
    const x = situations().find(x => x.id === t.id);
    if(!x){ wrong.push(t.id + " never reached the desk"); break; }
    try {
      const said = answerSituation(x.uid, c); answers++;
      if(!said || !words([said, x.title, x.body, x.why, ...x.choices.map(k => k.label + k.hint)].join(" "))) wrong.push(`${t.id}/${c}: ${said}`);
      if(situations().some(y => y.uid === x.uid)) wrong.push(`${t.id}/${c} is still on the desk`);
      for(let go = 0; go < 5 && G.story.waiting.length; go++){                     // everything that comes of it, now
        const w = G.story.waiting.shift(), r = withSite(bestPlace(), () => THEN[w.id](w.data)); halves++;
        if(r && !words(r.title + r.body + r.why)) wrong.push(`then ${w.id}: ${r.title} ${r.body} ${r.why}`);
      }
      if(Math.abs(reconcile().off) > 0.01 || ![G.cash, G.rep.standing, G.rep.word].every(Number.isFinite)) wrong.push(`${t.id}/${c} lost track of ${reconcile().off}`);
      if(!words(JSON.stringify(yearsBook()))) wrong.push(`${t.id}/${c} book`);
      JSON.parse(JSON.stringify(saveState()));
      if(luck === 0){ advance(3, false); if(!G.sites.every(s => Number.isFinite(s.rep.standing)) || Math.abs(reconcile().off) > 0.01) wrong.push(t.id + " broke a night");
        if(G.sites.some(s => Object.values(s.pantry).some(l => l.some(b => b.qty < -1e-9)))) wrong.push(t.id + " less than no stock"); }
    } catch(e){ wrong.push(`${t.id}/${c}: ${e.message}`); }
  }
}
ok("every story can be told", !never.length, never.join(", "));
ok("every answer works, reads properly and is paid for", !wrong.length, `${answers} answers, ${halves} second halves, ${lapsed} left unanswered ${[...new Set(wrong)].slice(0, 6).join(" | ")}`);
ok("every second half has somewhere to come from", Object.keys(THEN).every(k => new RegExp(`(afterwards\\("${k}")`).test(STORIES.map(t => t.choices + "" + t.find).join("") + Object.values(THEN).join(""))));

back(); G.cash = 100; const wants = withSite(0, () => STORIES.find(t => t.id === "landlord").find(0)); putOnDesk(0, "landlord", wants);
const poor = situations().find(x => x.id === "landlord");
ok("what you cannot pay for cannot be pressed", !poor.choices[0].affordable && (answerSituation(poor.uid, 0), !G.sites[0].owned && G.cash === 100));

back(); const before = withSite(0, rentNow), tax = G.tax.base, worth = groupWorth(), had = G.cash;
withSite(0, () => { putOnDesk(0, "landlord", wants); answerSituation(situations().find(x => x.id === "landlord").uid, 0); });
ok("your own building: no rent, and it is still yours to sell", before > 0 && withSite(0, rentNow) === 0 && G.cash === had - wants.price && groupWorth() > worth - wants.price * 0.06 && G.tax.base === tax, `rent was ${before}`);
const total = restaurantValue(0).total; G.active = 1; const cash = G.cash; sellSite(0);
ok("the building goes with the restaurant", Math.abs(G.cash - cash - total) < 1 && Math.abs(reconcile().off) < 0.5);

// Streets
const flat = [];
for(const k of STREET_NEWS){
  back(); const id = k.on[0]; G.streets = { [id]:{ next:1e9, had:[{ id:k.id, told:G.day - 200, from:G.day - 150, until:null }] } };
  const site = SITES.find(s => s.id === id), now = site.traffic.reduce((a, x, h) => a + passing(h, site), 0), was = site.traffic.reduce((a, x) => a + x, 0);
  if(Math.abs(now / was - 1) < 0.02 && !k.add && !k.purse) flat.push(k.id);
}
ok("every change to a street can be felt", !flat.length, flat.join(", "));
back(); G.streets = { "business-district":{ next:1e9, had:[{ id:"offices-leave", told:G.day - 45, from:G.day, until:null }] } }; G.active = 0;
const lunch = passing(12), share = rentShare(); G.day += 45; const half = passing(12); G.day += 60;
ok("a street changes over a season, not overnight", lunch === G.site.traffic[12] && half < lunch && passing(12) < half && rentShare() < share);
ok("a street that loses its offices loses its business lunches", likelyAt("lunch", G.site.id).filter(a => a === "BusinessLuncher").length < usuallyAt("lunch", G.site.id).filter(a => a === "BusinessLuncher").length);

// The Ten get better: the same restaurant slides if it stands still.
const place = n => tenField(n).filter(x => x.score > 0.72).length + 1;
ok("standing still loses places on the Ten", place(5) > place(0), `number ${place(0)}, then ${place(5)}`);

// Pace, lived through.
begin(2, 77); rich(150000); const told = []; let most = 0, seen = 0;
days(1500, () => { if(G.story && G.story.told.length > seen){ seen = G.story.told.length; told.push(G.day); }
  const open = situations().filter(x => (eventById(x.id) || {}).story); most = Math.max(most, open.length); if(G.day % 3 === 0) for(const x of open){ const c = x.choices.filter(c => c.affordable); answerSituation(x.uid, c[G.day % c.length].index); } });
const apart = told.slice(1).map((d, i) => d - told[i]);
ok("stories come one at a time, a month or two apart", told.length >= 10 && Math.min(...apart) >= 40 && most <= 3, `${told.length} by day ${G.day}, ${Math.min(...apart)} to ${Math.max(...apart)} days apart`);
ok("the same story is never told twice", new Set(G.story.told).size === G.story.told.length);
print(bad ? `${bad} CHECKS FAILED` : "ALL CHECKS PASS");
