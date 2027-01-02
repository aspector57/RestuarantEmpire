/* WHO GETS THE KEYS: sixty days of each answer, from the same morning. Is any one of them always right? Run by check-all.py. */
"use strict";
let bad = 0;
const ok = (what, yes, more) => { if(!yes) bad++; print((yes ? "ok    " : "FAIL  ") + what + (yes || !more ? "" : " -- " + more)); };
const copy = x => JSON.parse(JSON.stringify(x)), all = () => G.sites.flatMap(s => [...s.cooks, ...s.servers]);
// Anybody who quits is replaced, and nobody is hired in place of somebody who is only away.
const crew = () => G.sites.forEach((s, i) => withSite(i, () => { if(notOpenYet(s)) return; const out = role => G.sites.flatMap(x => role === "cook" ? x.cooks : x.servers).filter(p => p.loan && p.loan.home === s.id).length, guest = l => l.filter(p => p.loan).length;
  while(G.cooks.length + out("cook") - guest(G.cooks) < (i ? 2 : 3)) G.cooks.push(makeStaff("cook", 0.55)); while(G.servers.length + out("server") - guest(G.servers) < 2) G.servers.push(makeStaff("server", 0.55)); }));
const fresh = (seed, days = 0) => { SIM.start({ seed }); G.cash += 250000; G.books.opened += 250000; crew(); G.seats = 30; for(let d = 0; d < days; d++){ advance(1, false); crew(); } G.interrupt = null; };
const ask = id => SIM.situations().find(s => s.id === id);

const open = seed => { fresh(seed, 40); SIM.do("setLead", { id:G.cooks[1].id }); G.rep.standing = Math.max(G.rep.standing, 0.7); G.rep.word = 20000; const r = SIM.do("openRestaurant", { street:"nightlife-quarter" }); if(!r.ok) print("      " + r.why); return ask("keys"); };
{ // No answer is the right one every time.
  const worth = [[], [], []], left = [[], [], []];
  for(let n = 0; n < 8; n++){ open(90 + n); const at = SIM.save(); for(let i = 0; i < 3; i++){ SIM.load(copy(at)); const q = ask("keys"); if(!q || !q.choices[i]) continue; SIM.answer(q.uid, i); for(let d = 0; d < 60; d++){ advance(1, false); crew(); } worth[i].push(Math.round(G.cash)); const m = G.sites[1]; left[i].push([avgSkillRaw([...m.cooks, ...m.servers]), m.rep.standing]); } }
  const mean = l => Math.round(l.reduce((a, b) => a + b, 0) / l.length), wins = [0, 0, 0]; worth[0].forEach((_, k) => { const row = worth.map(l => l[k]); wins[row.indexOf(Math.max(...row))]++; });
  print(`      cash after 60 days: home ${mean(worth[0])}, sent ${mean(worth[1])}, trained ${mean(worth[2])}; best in ${wins.join("/")} of 8`);
  const at = k => left.map(l => (l.reduce((a, x) => a + x[k], 0) / l.length).toFixed(3)).join(" / "); print(`      the new team's skill ${at(0)}, its standing ${at(1)}`);
  ok("no one answer wins every time", worth[0].length === 8 && Math.max(...wins) < 8, wins.join("/")); }
print(bad ? `${bad} CHECKS FAILED` : "all good");
