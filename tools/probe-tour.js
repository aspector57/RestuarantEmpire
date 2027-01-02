/* THE TUTORIAL MACHINE: does it notice what was really done, whoever's buttons were used, and never trap anybody?
   The steps here are this probe's own. What is in tutorial_steps.js is only checked for words the machine does not know. */
let bad = 0; const ok = (name, pass, more = "") => { if(!pass) bad++; print(pass ? "  pass" : "  FAIL", name, more); };
const now = () => SIM.tutorial(), act = (name, a) => SIM.do(name, a), look = a => act("tutorialNotice", a || {});
const play = (steps, o = {}) => { TUTORIAL.splice(0, TUTORIAL.length, ...steps); SIM.start(Object.assign({ seed:5 }, o)); G.cash += 60000; G.books.opened += 60000; return act("tutorialStart"); };
const night = () => { SIM.open(); while(LIVE){ const r = SIM.step(LIVE.S.m + 30); if(r.stopped) SIM.answer(r.stopped.uid, r.stopped.safe); if(r.done) break; } SIM.close(); };

print("THE STEPS THAT SHIP");
{ const wrong = [], ids = new Set();
  for(const s of TUTORIAL){
    if(ids.has(s.id)) wrong.push("twice: " + s.id); ids.add(s.id);
    if(!s.title || !s.body) wrong.push(s.id + ": needs a title and a body");
    if(s.ask && !s.done) wrong.push(s.id + ": asks for something it cannot notice");
    if(s.go && !s.done) wrong.push(s.id + ": goes on by itself, but when?");
    for(const o of [s.when, s.done]) for(const k of Object.keys(o || {})) if(!LEARNED[k]) wrong.push(`${s.id}: no such condition "${k}"`);
    for(const n of [].concat((s.done || {}).noticed || [])) if(!NOTICEABLE.includes(n)) wrong.push(`${s.id}: nothing tells the game about "${n}"`);
    for(const t of [s.title, s.body, s.ask, s.then]) for(const m of String(t || "").matchAll(/\{(\w+)\}/g)) if(!LIVE_WORDS[m[1]] && !Object.values(CHAPTERS).some(c => c.cast[m[1]])) wrong.push(`${s.id}: {${m[1]}}`);
  }
  ok(TUTORIAL.length + " steps, every word one the machine knows", !wrong.length, wrong.join("; "));
  if(!TUTORIAL.length){ SIM.start({ seed:5 }); ok("none written yet: none is offered, and starting it says so", now() === null && !act("tutorialStart").ok && now() === null); } }

print("NOTICING WHAT WAS DONE");
const tries = {
  "a price put up":        [{ priced:"up" }, () => act("setPrice", { dish:"margherita", price:G.prices.margherita + 2 })],
  "a price put down":      [{ priced:"down" }, () => act("setPrice", { dish:"margherita", price:G.prices.margherita - 2 })],
  "the whole menu, from the management screen": [{ changed:"prices" }, () => { for(const id of G.onMenu) G.prices[id] += 1; }],
  "a dish taken off":      [{ changed:"menu" }, () => act("takeOffMenu", { dish:"caprese-salad" })],
  "somebody hired":        [{ hired:true }, () => G.servers.push(makeStaff("server", 0.5))],
  "tables bought":         [{ bought:"seats" }, () => { G.seats += 10; }],
  "an oven bought":        [{ bought:"oven" }, () => buyEquip(EQUIPMENT.find(e => e.station === "oven"))],
  "other hours":           [{ changed:"hours" }, () => act("setHours", { name:"Lunch + dinner" })],
  "another supplier":      [{ changed:"supplier" }, () => act("setSupplier", { id:"budget-wholesale" })],
  "the doors opened":      [{ doorsOpened:true }, () => SIM.open()],
  "dinner being served":   [{ eating:true }, () => SIM.open()],
  "a night watched":       [{ nightOver:true }, night],
  "a day skipped instead": [{ nightOver:true }, () => SIM.skip(1)],
  "a page opened":         [{ on:"menu" }, () => look({ tab:"menu" })],
  "the Advisor asked":     [{ noticed:"advisor" }, () => look({ what:"advisor" })],
  "two things, both needed": [{ on:"menu", priced:"up" }, () => { look({ tab:"menu" }); if(now().did) throw Error("one was enough"); act("setPrice", { dish:"margherita", price:G.prices.margherita + 2 }); }]
};
for(const [name, [done, job]] of Object.entries(tries)){
  play([{ id:"x", title:"t", body:"b", ask:"do it", done, then:"Well done." }, { id:"y", title:"t", body:"b" }]);
  look(); const early = now().did, asked = now().ask; job(); look();
  ok(name, !early && asked === "do it" && now().did && now().body === "Well done." && now().ask === null, now().did ? "" : JSON.stringify(now()));
}
play([{ id:"x", title:"t", body:"b", done:{ bought:"oven" } }]); night(); act("setPrice", { dish:"margherita", price:20 }); look(); ok("and not something else", !now().did);
play([{ id:"x", title:"t", body:"b", done:{ priced:"up" } }, { id:"y", title:"t", body:"b", done:{ priced:"up" } }]);
{ const was = G.prices.margherita; act("setPrice", { dish:"margherita", price:was + 2 }); look(); act("setPrice", { dish:"margherita", price:was }); look(); ok("once done it stays done, even if it is put back", now().did);
  act("tutorialNext"); look(); ok("the next step starts from how things are now", now().id === "y" && !now().did); }

print("GETTING ABOUT");
const five = [{ id:"a", title:"a", body:"b" }, { id:"b", title:"b", body:"b", when:{ career:true } }, { id:"c", title:"c", body:"b", done:{ on:"team" }, go:true }, { id:"d", title:"d", body:"b" }];
play(five); ok("starts at the first", now().id === "a" && now().first && !now().last);
act("tutorialNext"); ok("what does not apply is passed over", now().id === "c"); act("tutorialBack"); ok("both ways", now().id === "a"); ok("no further back than the first", !act("tutorialBack").ok && now().id === "a");
act("tutorialNext"); look({ tab:"team" }); ok("a step can go on by itself", now().id === "d" && now().last);
{ const save = JSON.parse(JSON.stringify(SIM.save())), at = JSON.stringify(now()); act("tutorialNext"); ok("it ends", now() === null && !act("tutorialNext").ok); SIM.load(save); ok("a save goes back to the same step", JSON.stringify(now()) === at); }
act("tutorialLeave"); ok("it can be left", now().left && now().id === "d"); act("tutorialResume"); ok("and taken up again", !now().left);
act("tutorialStart", { from:"c" }); ok("or begun from the middle", now().id === "c"); ok("but not from nowhere", !act("tutorialStart", { from:"zz" }).ok && now().id === "c");
play([{ id:"c", title:"c", body:"b", done:{ on:"team" } }]); act("tutorialLeave"); look({ tab:"team" }); ok("nothing is ticked off while it is left", !now().did);
play(five); night(); act("tutorialLeave"); SIM.skip(30); act("tutorialResume"); ok("a month later it is still there", now().id === "a");
for(const b of SIM.backgrounds().filter(b => b.ready)){ play(five, { background:b.id, chefName:"Sam Reed" }); act("tutorialNext"); ok(b.id + ": runs beside the story", now().id === "b" && !!SIM.story().now); }

print("THE WORDS AND THE POINTING");
const every = Object.keys(LIVE_WORDS).map(k => `${k}={${k}}`).join(" | ");
for(const [name, o] of [["a new restaurant", {}], ["a career", { background:"heir", chefName:"Sam Reed" }]]){
  play([{ id:"x", title:"t", body:every, point:{ person:"cook" } }], o); const first = now().body; night(); const then = now().body;
  ok(name + ": every number can be said, before the first night and after", !/undefined|NaN|null|\{|=( |$)/.test(first + then), then);
  ok(name + ": a person to point at is a real one", SIM.restaurant().cooks.some(c => c.id === now().point.person)); }
play([{ id:"x", title:"t", body:"b", point:{ station:"oven" } }, { id:"y", title:"t", body:"b", point:{ station:"tandoor" } }, { id:"z", title:"t", body:"b", point:"#cash" }]);
ok("and a machine", SIM.restaurant().machines.some(m => m.id === now().point.machine)); act("tutorialNext"); ok("one you do not own is nowhere", now().point === null); act("tutorialNext"); ok("a mark on the page is passed through", now().point === "#cash");

print("IT CHANGES NOTHING");
{ const run = tour => { TUTORIAL.splice(0, TUTORIAL.length, { id:"x", title:"{expected} {advice} {held}", body:every, done:{ bought:"oven" } }); SIM.start({ seed:9 }); if(tour) act("tutorialStart");
    for(let d = 0; d < 20; d++){ if(tour){ now(); look({ tab:d % 2 ? "menu" : null }); } SIM.skip(1); } return JSON.stringify([G.cash, G.rep, G.metrics]); };
  ok("twenty nights come out the same with it and without it", run(true) === run(false)); }
print(bad ? `${bad} CHECKS FAILED` : "ALL CHECKS PASS");
if(bad) throw Error(bad + " failed");
