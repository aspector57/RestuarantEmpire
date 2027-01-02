/* THE FIRST THIRTY DAYS OF EVERY CAREER, played by people who behave differently. Is every scene reachable, does each
   month end once and truthfully, and does a talk anybody could have had get hidden until it was too late? */
let bad = 0; const ok = (name, pass, more = "") => { if(!pass) bad++; print(pass ? "  pass" : "  FAIL", name, more); };
const SEEDS = [11, 15], DAYS = 30;
const putUp = x => { for(const d of SIM.restaurant().menu) SIM.do("setPrice", { dish:d.id, price:Math.round(d.price * x * 2) / 2 }); };
/* Putting it right, a thing a day: the same as "sensible" in probe-careeryear.js. */
function runWell(i, id){
  if(id === "entrepreneur"){ if(i === 1) SIM.do("setHours", { name:"Breakfast + lunch" }); if(i === 3) G.campaign = { channel:"influencer", claim:"ingredients" }; if(i === 4) putUp(1.2); if(i === 5) SIM.do("letGo", { id:"kit" }); if(i === 6) SIM.do("setSupplier", { id:"valley-produce" }); }
  else { if(i === 1) putUp(id === "chef" ? 1.2 : 1.25); if(i === 2 && id === "chef") SIM.do("setSupplier", { id:"valley-produce" }); if(i === 3) SIM.do("setHours", { name:"Dinner only" }); if(i === 5) SIM.do("takeOffMenu", { dish:id === "chef" ? "house-focaccia" : "truffle-risotto" }); }
  if(i > 3) SIM.do("repairAll");
}
/* pick: which answer. talks: how many waiting cards they open in a day. watch: dinner is watched, not skipped. */
const PLAYERS = {
  "first answers, watching":   { pick:0, talks:9, watch:true },
  "second answers, watching":  { pick:1, talks:9, watch:true },
  "last answers":              { pick:9, talks:9 },
  "runs it well":              { pick:1, talks:9, each:runWell },
  "renames it, adds coffee":   { pick:0, talks:9, each:i => { if(i === 2) SIM.do("rename", { name:"The Blue Door" }); } },
  "opens one card a day":      { pick:0, talks:1 },
  "never opens a card":        { pick:0, talks:0 },
  "lets everybody go":         { pick:0, talks:9, each:(i, id) => { if(i === 1) for(const k in CHAPTERS[id].cast) if(CHAPTERS[id].cast[k].as === "staff") SIM.do("letGo", { id:k }); } }
};
const BRITISH = /\b(colour|favour|flavour|neighbour|labour|centre|theatre|grey(?!hound)|cosy|realise|organise|apologise|recognise|travelled|cancelled|licence|cheque|kerb|tyre|plough|jewellery|aeroplane|programme|whilst|towards)\w*/i;
for(const id of SIM.backgrounds().filter(b => b.ready).map(b => b.id)){
  print(id.toUpperCase());
  const c = CHAPTERS[id], heard = {}, wrong = new Set(), hidden = new Set(), ends = [], quiet = [];
  for(const name of Object.keys(PLAYERS)) for(const seed of name.startsWith("first answers, watching") ? [...SEEDS, 16, 19] : SEEDS){
    const P = PLAYERS[name], said = []; let days = new Set(), up = {};
    SIM.start({ background:id, seed, chefName:"Sam Reed" });
    const passing = () => { for(const o of SIM.story().overheard){ if(said.includes(o.id)) continue; if(heard[o.id] == null) heard[o.id] = name; said.push(o.id); days.add(G.day);
      if(/[{}]|undefined|NaN|\bnull\b/.test(o.say) || BRITISH.test(o.say) || o.say.length > 130) wrong.add(o.id + " in passing: " + o.say); if(o.who && !o.who.name) wrong.add(o.id + ": nobody is speaking"); } };
    const hear = () => { passing(); for(let n = 0; n < 30; n++){ const s = SIM.story(), b = s.now; if(!b) return;
      if(heard[b.id] == null) heard[b.id] = name; said.push(b.id); days.add(G.day - (b.at === "closed" ? 1 : 0));
      const words = [b.title, ...b.lines.map(l => l.say), ...b.choices.flatMap(x => [x.label, x.hint])].filter(Boolean).join(" ");
      if(/[{}]|undefined|NaN|\bnull\b/.test(words)) wrong.add(b.id + ": " + words.match(/.{0,20}([{}]|undefined|NaN|null).{0,20}/)[0]);
      if(BRITISH.test(words)) wrong.add(b.id + " is not American: " + words.match(BRITISH)[0]);
      if(b.lines.some(l => l.who && !l.who.name)) wrong.add(b.id + ": nobody is speaking");
      if(/^month-/.test(b.id)){ const mine = G.cash - (G.loan ? G.loan.owed : 0); if(/high$/.test(b.id) !== (mine >= INHERITED[id].cash)) wrong.add(`${b.id} with ${Math.round(mine)} of their own`); }
      const can = b.choices.filter(x => x.can); const r = b.choices.length ? SIM.do("storyChoose", { index:can[Math.min(P.pick, can.length - 1)].index }) : SIM.do("storyNext"); if(!r.ok){ wrong.add(b.id + ": " + r.why); return; } } };
    for(let d = 0; d < DAYS && !G.closed; d++){
      hear();
      for(let n = 0; n < P.talks && SIM.story().waiting.length; n++){ SIM.do("storyOpen", { id:SIM.story().waiting[0].id }); hear(); }
      const w = SIM.story().waiting; w.forEach((x, i) => { if(i < 3) up[x.id] = true; else if(x.lastDay && !up[x.id] && P.talks) hidden.add(`${x.id} (${name})`); });
      if(P.each) P.each(d, id);
      if(P.watch && SIM.open()){ while(LIVE){ const r = SIM.step(LIVE.S.m + 20); if(r.stopped) SIM.answer(r.stopped.uid, r.stopped.safe); for(const x of SIM.story().waiting.filter(x => x.at === "service")) SIM.do("storyOpen", { id:x.id }); hear(); if(r.done) break; } passing(); SIM.close(); }
      else SIM.skip(1);
    }
    const open = !G.closed; if(open) hear();
    const end = said.filter(x => /^month-/.test(x)); ends.push(`${name}/${seed}: ${end.join("+") || "none"}${G.books.by.loan ? " after a loan" : ""}`);
    if(open && end.length !== 1) wrong.add(`${name}, seed ${seed}: ${end.length} endings`);
    const at = said.map(x => c.beats.find(b => b.id === x)).filter(b => b.plays === "now" && typeof b.when.day === "number").map(b => b.when.day); if(at.some((d, i) => i && d < at[i - 1])) wrong.add(`${name}: out of order`);
    for(const b of c.beats) if(b.at === "closed" && b.when.day >= 6 && b.plays !== "now") wrong.add(b.id + ": an ending nobody may hear");
    let gap = 0, worst = 0, to = 0; for(let d = 0; d < DAYS; d++){ gap = days.has(d) ? 0 : gap + 1; if(gap > worst){ worst = gap; to = d; } } quiet.push(`${name} ${worst} (to day ${to})`);
  }
  const never = c.beats.filter(b => heard[b.id] == null).map(b => b.id);
  ok(`every line is sound`, !wrong.size, [...wrong].slice(0, 8).join("; "));
  ok(`all ${c.beats.length} scenes can be heard`, !never.length, never.join(" "));
  ok(`no talk is hidden until it has gone`, !hidden.size, [...hidden].join("; "));
  print("    endings: " + ends.join("; ")); print("    longest silence, in days: " + quiet.filter((x, i) => i % 2 === 0).join("; "));
}
print(bad ? `${bad} CHECKS FAILED` : "ALL CHECKS PASS");
if(bad) throw Error(bad + " failed");
