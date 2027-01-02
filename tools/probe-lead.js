/* SECOND-IN-COMMAND: a night without you, and who gets the keys to the second restaurant. Run by check-all.py. */
"use strict";
let bad = 0;
const ok = (what, yes, more) => { if(!yes) bad++; print((yes ? "ok    " : "FAIL  ") + what + (yes || !more ? "" : " -- " + more)); };
const copy = x => JSON.parse(JSON.stringify(x)), all = () => G.sites.flatMap(s => [...s.cooks, ...s.servers]);
// Anybody who quits is replaced, and nobody is hired in place of somebody who is only away.
const crew = () => G.sites.forEach((s, i) => withSite(i, () => { if(notOpenYet(s)) return; const out = role => G.sites.flatMap(x => role === "cook" ? x.cooks : x.servers).filter(p => p.loan && p.loan.home === s.id).length, guest = l => l.filter(p => p.loan).length;
  while(G.cooks.length + out("cook") - guest(G.cooks) < (i ? 2 : 3)) G.cooks.push(makeStaff("cook", 0.55)); while(G.servers.length + out("server") - guest(G.servers) < 2) G.servers.push(makeStaff("server", 0.55)); }));
const fresh = (seed, days = 0) => { SIM.start({ seed }); G.cash += 250000; G.books.opened += 250000; crew(); G.seats = 30; for(let d = 0; d < days; d++){ advance(1, false); crew(); } G.interrupt = null; };
const ask = id => SIM.situations().find(s => s.id === id);

{ let seen = 0, first = []; for(let n = 0; n < 6; n++){ fresh(40 + n); for(let d = 0; d < 75 && !ask("second"); d++){ advance(1, false); crew(); } if(ask("second")){ seen++; first.push(G.day); } }
  ok("somebody asks for the keys at about two months", seen >= 5 && first.every(d => d >= 50 && d <= 75), first.join());
  const q = ask("second"); if(q){ SIM.answer(q.uid, 0); ok("saying yes makes them the one", !!SIM.restaurant().lead); } }
{ fresh(51, 35); ok("nobody, nobody in charge", !SIM.do("nightOff").ok);
  const p = hired()[0], wage = p.wage; ok("chosen by hand", SIM.do("setLead", { id:p.id }).ok && SIM.restaurant().lead.id === p.id && p.wage > wage && !SIM.do("setLead", { id:p.id }).ok);
  ok("not you", !SIM.do("setLead", { id:G.cooks[0].id }).ok);
  const at = SIM.save(), run = watched => { SIM.load(copy(at)); SIM.do("nightOff"); const f = forecastDay(true).covers; if(watched){ openNight(); while(LIVE && !stepNight(LIVE.S.m + 7).done); closeNight(); } else advance(1, true); return { f:Math.round(f), r:SIM.report(), cash:G.cash, day:G.day }; };
  const a = run(false), b = run(true);
  ok("the night is run, and told in the morning", a.r.led && a.r.led.id === p.id && a.r.led.nights === 1 && a.r.led.expected === a.f && /for the first time/.test(a.r.led.line));
  ok("the same night watched or skipped", a.cash === b.cash && a.r.led.covers === b.r.led.covers);
  ok("one night only", !SIM.restaurant().lead.tonight);
  SIM.load(copy(at)); const mine = plateCapacity(); SIM.do("nightOff"); ok("you are not in the kitchen", plateCapacity() < mine && G.cooks[0].id !== cooksOn()[0].id); SIM.do("nightOff", { on:false }); ok("until you change your mind", plateCapacity() === mine);
  G.cooks = G.cooks.slice(0, 1); ok("the only cook cannot leave", !SIM.do("nightOff").ok || hired()[0].id !== p.id); }
{ // Who they are decides how it goes.
  const nights = skill => { let sat = 0, best = 0, asks = 0; for(let n = 0; n < 24; n++){ fresh(60 + n, 20); const p = G.servers[0]; p.skill = skill; G.leadId = p.id; p.led = skill > 0.5 ? 10 : 0; best += judgment(p); G.ledOn = G.day; sat += ledMistakes(); advance(1, false); asks += G.lastNight.events.filter(e => e.by === "lead").length; } return { j:best / 24, m:sat / 24, asks }; };
  const good = nights(0.95), poor = nights(0.15);
  ok("a good one sees more and spoils less than a poor one", good.j > poor.j + 0.25 && good.m < poor.m - 0.08, JSON.stringify([good, poor])); ok("and really answers what comes up", good.asks + poor.asks > 0, String(good.asks + poor.asks)); }
{ fresh(71, 35); G.leadId = hired()[0].id; later("feud", 0, {}); G.bonds = [{ a:hired()[0].id, b:hired()[1].id, kind:"feud", since:G.day }]; G.ledOn = G.day; advance(1, true);
  ok("what only an owner can settle waits for you", !!ask("feud") || !G.lastNight.events.some(e => e.id === "feud"), ""); }

/* ---------- who gets the keys ---------- */
const open = seed => { fresh(seed, 40); SIM.do("setLead", { id:G.cooks[1].id }); G.rep.standing = Math.max(G.rep.standing, 0.7); G.rep.word = 20000; const r = SIM.do("openRestaurant", { street:"nightlife-quarter" }); if(!r.ok) print("      " + r.why); return ask("keys"); };
{ const q = open(81); ok("opening another restaurant asks", !!q && q.choices.length === 3, q && q.choices.map(c => c.label).join(" | "));
  if(q){ print("      " + q.title + " " + q.body); q.choices.forEach(c => print("      > " + c.label + ": " + c.hint));
    const at = SIM.save(), total = all().length, lead = G.sites[0].leadId;
    const fortnight = i => { SIM.load(copy(at)); const r = SIM.answer(ask("keys").uid, i), there = G.sites[1].cooks.some(p => p.id === lead); const traded = []; let news = null; for(let d = 0; d < 32 && !news; d++){ advance(1, true); if(G.interrupt && G.interrupt.kind === "keys") news = G.interrupt; G.interrupt = null; crew(); traded.push(G.sites[1].metrics.length); } return { r, there, traded, news, sites:G.sites.map(s => s.cooks.map(p => p.id)) }; };
    const home = fortnight(0), sent = fortnight(1), train = fortnight(2);
    ok("kept at home, they stay", home.r.ok && !home.there); ok("sent, they go, and somebody covers", sent.r.ok && sent.there);
    ok("and come home after a fortnight", sent.sites[0].includes(lead) && !sent.sites[1].includes(lead));
    ok("a week of training is a week without sales", train.traded[5] === 0 && train.traded[7] >= 1, train.traded.slice(0, 10).join());
    for(const x of [home, sent, train]) ok("what really happened is told two weeks later", x.news && /guests and/.test(x.news.body)); if(sent.news) print("      " + sent.news.body + " " + sent.news.why);
    SIM.load(copy(at)); SIM.answer(ask("keys").uid, 1); const s2 = SIM.save(); ok("nobody is doubled or lost, also by saving", all().length === total && SIM.load(s2).ok && all().length === total && new Set(all().map(p => p.id)).size === total);
    G.active = 0; sellSite(1); ok("selling the new one brings them home", G.sites[0].cooks.some(p => p.id === lead)); for(let d = 0; d < 20; d++) advance(1, false);
    SIM.load(copy(at)); SIM.answer(ask("keys").uid, 1); G.active = 1; sellSite(0); for(let d = 0; d < 20; d++) advance(1, false); ok("selling home leaves them where they are", G.sites[0].cooks.some(p => p.id === lead) || G.log.some(l => /left|poach|gone/.test(l.text)));
    SIM.load(copy(at)); for(let d = 0; d < 9; d++) advance(1, false); ok("no answer means nobody moved", !ask("keys") && G.sites[0].cooks.some(p => p.id === lead));
    SIM.load(copy(at)); SIM.answer(ask("keys").uid, 2); ok("the doors stay shut that week", SIM.restaurant(1).opensIn === 7 && (G.active = 1, SIM.open() === null)); } }
print(bad ? `${bad} CHECKS FAILED` : "all good");
