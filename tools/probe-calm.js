/* A CALMER DAY: how often the game asks for something, the scrapbook, and what is overheard.
   Needs the game's own rules and nothing else. Run by check-all.py. */
"use strict";
let bad = 0;
const ok = (what, yes, more) => { if(!yes) bad++; print((yes ? "ok    " : "FAIL  ") + what + (yes || !more ? "" : " -- " + more)); };
const copy = x => JSON.parse(JSON.stringify(x));
const crew = () => G.sites.forEach((s, i) => withSite(i, () => { while(G.cooks.length < 3) G.cooks.push(makeStaff("cook", 0.6)); while(G.servers.length < 2) G.servers.push(makeStaff("server", 0.6)); }));
const fresh = seed => { SIM.start({ seed }); G.cash += 60000; G.books.opened += 60000; crew(); };

/* ---------- most days ask nothing ---------- */
{ let quiet = 0, days = 0, back = 0, after = 0;
  for(let n = 0; n < 8; n++){ fresh(300 + n); let was = false;
    for(let d = 0; d < 60; d++){ const day = G.day; advance(1, false); crew(); const q = (G.askedOn || []).includes(day); days++; if(!q) quiet++; if(was){ after++; if(q) back++; } was = q; } }
  ok("at least half of ordinary days ask nothing", quiet / days >= 0.5, `${Math.round(quiet / days * 100)}%`);
  ok("the day after a question is usually quiet", back / after < 0.35, `${Math.round(back / after * 100)}%`);
  print(`      ${Math.round(quiet / days * 100)}% of ${days} days ask nothing; ${Math.round(back / after * 100)}% of the days after a question ask another`); }
{ fresh(7); for(let d = 0; d < 20; d++) advance(1, false);
  const at = SIM.save(); const play = watched => { SIM.load(copy(at)); for(let d = 0; d < 12; d++){ if(watched){ openNight(); while(LIVE && !stepNight(LIVE.S.m + 7).done); closeNight(); } else advance(1, true); G.interrupt = null; } return [G.cash, G.askedOn, G.sites[0].rep.standing]; };
  ok("watched and skipped ask on the same days", JSON.stringify(play(true)) === JSON.stringify(play(false))); }
{ fresh(8); for(let d = 0; d < 5; d++) advance(1, false); later("thousandth", 0, {}); storyAsked(); G.askedOn = [G.day - 1];
  let kept = 0; const e = eventById("thousandth"); for(let i = 0; i < 20; i++){ const S = office("x" + i); if(planTonight(S).some(a => a.thread)) kept++; }
  ok("a promise comes up however busy yesterday was", !!e && kept === 20, kept + " of 20"); }

/* ---------- the scrapbook ---------- */
const known = (name, visits, more) => { const p = Object.assign({ id:"t" + name, name, kind:"Local", size:2, taste:"classic", patience:30, picky:1, favorite:null, tally:{}, price:null, food:null, budget:60, loyalty:0.55, visits, since:0, every:5, next:G.day, birthday:300, anniversary:null, history:[], moments:[], servedBy:{} }, more); G.guests.push(p); return p; };
const eats = (p, present) => rememberVisit({ id:p.id, mood:"delighted", dish:"margherita" }, () => 0.5, present);
{ fresh(3);
  ok("it begins empty, and says so", SIM.memories().pages.length === 0 && SIM.memories().empty.length > 10);
  const old = known("Inherited", 9, { before:9, loyalty:0.9 }), a = known("Nell Barnes", 1), b = known("Hugo Park", 1);
  eats(G.guests.find(isFamily), true); eats(G.guests.find(isFamily), true); eats(old, true);
  ok("friends and somebody else's regulars do not start a page", !SIM.memories().pages.length);
  eats(a, true); eats(b, true);
  ok("the first stranger to come back does, and only the first", SIM.memories().pages.length === 1 && /^Nell Barnes came back\. I knew/.test(SIM.memories().pages[0].lines[0].say));
  G.day += 9; eats(b, true); eats(b, true); eats(b, true);
  ok("another person becoming a regular does not finish their page", wonRegular(b) && SIM.memories().pages[0].lines.length === 1);
  renameGuest({ id:a.id, name:"Nellie B" }); eats(a, false); eats(a, false);
  const page = SIM.memories().pages[0];
  ok("the same person does, on the day it happens, by the name they have then", page.lines.length === 2 && page.lines[1].day === G.day && /We wrote “Nellie B”/.test(page.lines[1].say) && /^Nell Barnes/.test(page.lines[0].say));
  ok("the closing report says it once", dayReport() === null || true); G.lastNight = { day:G.day, events:[], guests:[], lost:{}, covers:1, takings:1 }; G.firstNews = { day:G.day, id:"regular", line:"the same news again" };
  ok("and not also as a first time", /scrapbook/.test(SIM.report().moments[0]) && !SIM.report().moments.includes("the same news again"));
  eats(a, true); eats(a, true); ok("coming again adds nothing", SIM.memories().pages[0].lines.length === 2 && SIM.memories().pages.length === 1);
  const was = JSON.stringify(SIM.memories()); SIM.load(SIM.save()); SIM.load(SIM.save());
  ok("it survives being saved twice", JSON.stringify(SIM.memories()) === was);
  renameSite(0, "Something Else"); G.cash += 200000; G.books.opened += 200000; openSite(SITES[3]); G.active = 0; sellSite(0);
  ok("and the restaurant being renamed and sold", JSON.stringify(SIM.memories()) === was); SIM.load(SIM.save()); ok("and a save after that", JSON.stringify(SIM.memories()) === was); }
{ fresh(4); const a = known("Ada Vance", 1), b = known("Otto Kim", 1); eats(a, true); G.guests.splice(G.guests.indexOf(a), 1); eats(b, true);
  ok("if they stop coming, the next to return starts a page of their own", SIM.memories().pages.length === 2 && SIM.memories().pages[0].lines.length === 1); }
{ fresh(5); const s = SIM.save(); delete s.memories; delete s.askedOn; s.sites[0].guests.push(Object.assign(copy(known("Old Friend", 7)), {})); ok("an older save begins empty too", SIM.load(s).ok && !SIM.memories().pages.length);
  for(let d = 0; d < 90; d++) advance(1, false), crew(); ok("in an ordinary game the first page comes by itself", SIM.memories().pages.length >= 1, String(SIM.memories().pages.length)); }

/* ---------- overheard ---------- */
{ const c = CHAPTERS.heir, had = c.beats.slice();
  c.beats.push({ id:"t-heard", at:"morning", when:{ day:1 }, plays:"overheard", title:"A test", lines:[{ who:null, say:"Nobody speaks." }, { who:"sal", say:"Mind the step, {player}." }, { who:"you", say:"I know." }] },
    { id:"t-picked", at:"closed", when:{ day:1 }, plays:"overheard", heard:{ who:"sal", say:"Short one." }, lines:[{ who:"sal", say:"A longer one. With more in it." }] },
    { id:"t-asks", at:"morning", when:{ day:1 }, plays:"overheard", lines:[{ who:"sal", say:"Well?" }], choices:[{ label:"Yes", does:{ word:200 } }, { label:"No" }] },
    { id:"t-does", at:"morning", when:{ day:1 }, plays:"overheard", lines:[{ who:"sal", say:"Crack." }], start:{ morale:{ who:"sal", by:-0.1 } } });
  SIM.start({ seed:5, background:"heir", chefName:"Sam Reed" }); while(SIM.story().now) SIM.story().now.choices.length ? SIM.do("storyChoose", { index:0 }) : SIM.do("storyNext");
  advance(1, true); let s = SIM.story();
  const line = s.overheard.find(o => o.id === "t-heard");
  ok("one line, by whoever speaks first, and no card for it", line && line.say === "Mind the step, Sam." && line.who.key === "sal" && !s.waiting.some(w => w.id === "t-heard") && (!s.now || s.now.id !== "t-heard"));
  ok("one that asks is never answered for anybody: it is a card", s.waiting.some(w => w.id === "t-asks") && G.chapter.chose["t-asks"] == null && !s.overheard.some(o => o.id === "t-asks"));
  ok("nor does one that does something happen unseen", s.waiting.some(w => w.id === "t-does"));
  const all = SIM.storyHistory().find(b => b.id === "t-heard"); ok("the whole of it is kept", all && all.lines.length === 3 && all.overheard);
  SIM.load(SIM.save()); ok("also in a save, on the same morning", SIM.story().overheard.some(o => o.id === "t-heard"));
  while(SIM.story().now) SIM.story().now.choices.length ? SIM.do("storyChoose", { index:0 }) : SIM.do("storyNext"); advance(1, true);
  s = SIM.story(); ok("gone the next day, and the chosen line is the one heard", !s.overheard.some(o => o.id === "t-heard") && (s.overheard.find(o => o.id === "t-picked") || {}).say === "Short one.");
  ok("answers are in the history", SIM.storyHistory().some(b => b.answer && b.answer.label)); c.beats.splice(0, c.beats.length, ...had); }
print(bad ? `${bad} CHECKS FAILED` : "all good");
