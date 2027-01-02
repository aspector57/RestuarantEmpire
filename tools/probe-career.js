/* A CAREER, without a screen: is the restaurant you are given struggling but recoverable, does every beat use only
   words the machine knows, and does a story saved half way carry on? */
let bad = 0; const ok = (name, pass, more = "") => { if(!pass) bad++; print(pass ? "  pass" : "  FAIL", name, more); };
const ready = () => SIM.backgrounds().filter(b => b.ready).map(b => b.id);
const begin = (id, seed = 11, more = {}) => SIM.start({ background:id, seed, chefName:"Sam Reed", ...more });
/* Somebody who says the cautious thing and gets on with it: `pick` chooses an answer. */
function talkThrough(pick = () => 0){
  for(let n = 0; n < 40; n++){
    const s = SIM.story(); if(!s) return;
    if(s.now){ const ch = s.now.choices.filter(c => c.can); if(ch.length) SIM.do("storyChoose", { index:pick(s.now, ch) }); else if(s.now.choices.length) SIM.do("storyChoose", { index:s.now.choices.length - 1 }); else SIM.do("storyNext"); }
    else if(s.waiting.length) SIM.do("storyOpen", { id:s.waiting[0].id });
    else return;
  }
}
const last = (now, ch) => ch[ch.length - 1].index;
function days(n, each){ for(let i = 0; i < n && !G.closed; i++){ each && each(i); SIM.skip(1); } }

print("THE WORDS");
for(const id of Object.keys(CHAPTERS)){
  const c = CHAPTERS[id], wrong = [], ids = new Set(), who = new Set([...Object.keys(c.cast), "you"]);
  const facts = (o, where) => { for(const k of Object.keys(o || {})) if(!FACTS[k]) wrong.push(`${where}: no such condition "${k}"`); };
  for(const b of [...c.beats, ...allAims(c)]){ if(ids.has(b.id)) wrong.push("twice: " + b.id); ids.add(b.id); facts(b.when, b.id); facts(b.done, b.id); }
  for(const b of c.beats){
    if(!["morning", "service", "closed"].includes(b.at)) wrong.push(b.id + ": at " + b.at);
    if(b.plays && !["now", "waits", "overheard"].includes(b.plays)) wrong.push(b.id + ": plays " + b.plays);
    if(b.at === "service" && (b.choices || b.start)) wrong.push(b.id + ": nothing may be decided during dinner");
    if(b.at !== "service") for(const k of Object.keys(b.when)) if(TONIGHT.has(k)) wrong.push(`${b.id}: "${k}" is only known during dinner`);
    for(const l of b.lines){ if(l.who && !who.has(l.who)) wrong.push(b.id + ": nobody called " + l.who); for(const m of l.say.matchAll(/\{(\w+)\}/g)) if(!["player", "restaurant"].includes(m[1]) && !c.cast[m[1]]) wrong.push(b.id + ": {" + m[1] + "}"); }
    for(const d of [b.start, ...(b.choices || []).map(x => x.does)]) for(const k of Object.keys(d || {})) if(!DOES[k]) wrong.push(`${b.id}: no such effect "${k}"`);
    for(const ch of b.choices || []) if(!ch.label || !ch.hint) wrong.push(b.id + ": a choice must say what it does");
    if(b.choices && b.choices.every(ch => ch.cost)) wrong.push(b.id + ": one answer must be free");
  }
  ok(id + ": every word is one the machine knows", !wrong.length, wrong.join("; "));
}

print("THE RESTAURANT YOU ARE GIVEN");
for(const id of ready()){
  begin(id); const r = SIM.restaurant(), b = SIM.company();
  ok(`${id}: a whole restaurant`, r.seats > 10 && r.cooks.length >= 2 && r.servers.length >= 1 && r.menu.length >= 3 && r.machines.length >= 4 && b.cash === INHERITED[id].cash, `${r.name}, ${r.seats} seats, $${b.cash}`);
  ok(`${id}: every dish can be cooked tonight`, r.menu.every(d => d.inStock));
  ok(`${id}: the books balance`, Math.abs(G.cash - G.books.opened - Object.values(G.books.by).reduce((a, x) => a + x, 0)) < 0.01);
  ok(`${id}: every ambition is open`, SIM.company().careers.length >= 6 || SIM.company().careers.paths, "");
  ok(`${id}: none of it was earned`, G.guests.filter(wonRegular).length === 0);
}

print("SAVING");
for(const id of ready()){
  begin(id); talkThrough(); days(2, () => talkThrough());
  const before = JSON.stringify(SIM.story()), save = JSON.parse(JSON.stringify(SIM.save()));
  days(5, () => talkThrough()); const went = [G.cash, JSON.stringify(SIM.story())];
  ok(`${id}: a story is put back where it was`, SIM.load(save).ok && JSON.stringify(SIM.story()) === before);
  days(5, () => talkThrough()); ok(`${id}: and goes the same way again`, G.cash === went[0] && JSON.stringify(SIM.story()) === went[1]);
  begin(id); SIM.do("storyRead", { line:2 }); const s2 = SIM.save(); SIM.load(s2); ok(`${id}: half way through a sentence`, SIM.story().now.line === 2);
}
SIM.start({ seed:5 }); ok("a sandbox game has no story", SIM.story() === null && SIM.do("storyNext").ok === false);

print("THE FIRST WEEK");
for(const id of ready()){
  begin(id); const heard = [], shown = [];
  for(let d = 0; d < 8; d++){
    for(let s = SIM.story(); s.now; s = SIM.story()){ heard.push(`${G.day}:${s.now.id}`); if(s.now.choices.length) SIM.do("storyChoose", { index:0 }); else SIM.do("storyNext"); }
    for(const w of SIM.story().waiting) heard.push(`${G.day}:(${w.id})`);
    const a = SIM.story().aim; shown.push(`${G.day}:${a ? a.id : "-"}`);
    SIM.open(); while(LIVE){ const r = SIM.step(LIVE.S.m + 15); if(r.stopped) SIM.answer(r.stopped.uid, r.stopped.safe); for(let s = SIM.story(); s.now && s.now.at === "service"; s = SIM.story()){ heard.push(`${G.day}@${LIVE.S.m}:${s.now.id}`); SIM.do("storyNext"); } if(r.done) break; }
    SIM.close();
  }
  print("    said:", heard.join(" ")); print("    aims:", shown.join(" "));
  ok(`${id}: something is said on most days`, new Set(heard.map(h => h.split(/[:@]/)[0])).size >= 6);
  begin(id, 11, { guided:false }); ok(`${id}: no aims for somebody who has played before`, SIM.story().aim === null && !!SIM.story().now);
  begin(id); const t = SIM.story().now; for(let i = 0; i < 5 && SIM.story().now; i++) SIM.do("storySkip"); ok(`${id}: skipping stops at the answer`, SIM.story().now.id === t.id && SIM.story().now.line === t.lines.length - 1);
  begin(id); for(const k of Object.keys(CHAPTERS[id].cast)) if(CHAPTERS[id].cast[k].as === "staff") SIM.do("letGo", { id:k }); SIM.do("storySkip"); ok(`${id}: everybody can be let go`, SIM.restaurant().servers.length === 0);
  talkThrough(last); days(9, () => talkThrough(last)); ok(`${id}: and the story copes`, !SIM.story().now || SIM.story().now.lines.every(l => l.who === null || l.who.name), "");
}
if(bad) throw Error(bad + " failed");
