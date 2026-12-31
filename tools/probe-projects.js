/* PROJECTS: carrying on as you are should mostly fail, doing something about it should mostly work, and
   nobody is made to have one. check-all.py runs one street per job (PART). */
let fails = 0;
const check = (what, ok, detail) => { if(!ok) fails++; print((ok ? "  PASS  " : "  FAIL  ") + what + (detail ? "   " + detail : "")); };
const staffed = () => {
  while(G.cooks.length < 2) G.cooks.push(makeStaff("cook", 0.6));
  while(G.servers.length < 2) G.servers.push(makeStaff("server", 0.6));
  G.cash = Math.max(G.cash, 30000);
};
function settled(si, seed){
  chosenChef = "cook"; LAUNCH_SPEND = 0; LIVE = null; LIVE_DONE = null;
  G = newGame(SITES[si], seed); fitOutOpening(CONCEPTS[1]); G.cash = 60000;
  buySeats(FURNITURE[0]); buyEquipSilent("oven-commercial"); staffed();
  for(let d = 0; d < 100; d++){ staffed(); advance(1, false); }
}
/* What somebody who read "what helps" would do. */
const ACTS = {
  pace(){ G.cooks.push(makeStaff("cook", 0.7)); G.servers.push(makeStaff("server", 0.7)); buyEquipSilent("oven-hearth"); buyEquipSilent("gm-pass"); },
  packed(){ priceCardAt(pricePosition() * 0.9); G.campaign = { channel:"local", claim:Object.keys(CLAIMS)[0], since:G.day }; },
  delight(){ priceCardAt(pricePosition() * 0.92); G.cooks.push(makeStaff("cook", 0.8)); G.servers.push(makeStaff("server", 0.7)); },
  waste(){ const on = RECIPES.filter(r => G.onMenu.has(r.id) && r.cat !== "drink").sort((a, b) => (usualSales(a.id) || 0) * a.price - (usualSales(b.id) || 0) * b.price); if(on.length > 3) G.onMenu.delete(on[0].id); },
  rescue(p){ G.prices[p.dish] *= 0.85; G.featured = p.dish; },
  record(){ G.campaign = { channel:"local", claim:Object.keys(CLAIMS)[0], since:G.day }; }
};
/* Plays one out, watched, answering questions the same way each time. */
function play(id, act, answer){
  if(!startProject(id)) return null;
  setPrefs({ pause:"all" }); if(act) ACTS[id](G.project);
  let asked = 0, d = 0;
  while(G.project && d++ < 40){
    staffed();
    if(openNight()){
      while(LIVE.S.m < LIVE.endM){
        const x = stepNight(LIVE.endM).decision; if(!x) continue;
        if(/^project/.test(x.kind)) asked++;
        x.acts[/^project/.test(x.kind) && answer != null ? answer : x.safe ?? 0].fn();
      }
      closeNight();
    } else advance(1, false);
    G.interrupt = null;
  }
  return { won:G.projectNews && G.projectNews.won === true, asked, nights:d };
}

const STREETS = SITES.map((s, i) => i).filter(i => typeof PART === "undefined" || i === PART);
const tally = {};
for(const si of STREETS) for(let seed = 1; seed <= 3; seed++){
  settled(si, seed * 31);
  const save = JSON.stringify(saveState());
  for(const o of projectOffers()) for(const how of ["idle", "act"]){
    loadState(JSON.parse(save));
    const r = play(o.id, how === "act", null);
    if(!r){ check(`${o.id} starts when offered`, false); continue; }
    const t = tally[o.id] = tally[o.id] || { idle:[0, 0], act:[0, 0], asked:0 };
    t[how][0] += r.won ? 1 : 0; t[how][1]++; t.asked += r.asked;
  }
}
let idle = [0, 0], tried = [0, 0];
for(const id in tally){ const t = tally[id]; idle[0] += t.idle[0]; idle[1] += t.idle[1]; tried[0] += t.act[0]; tried[1] += t.act[1];
  print(`   ${id.padEnd(8)} carrying on ${t.idle.join(" of ")}, doing something ${t.act.join(" of ")}, questions ${(t.asked / (t.idle[1] + t.act[1])).toFixed(1)} each`); }
print(`   all: carrying on ${idle.join(" of ")}, doing something ${tried.join(" of ")}`);
check("a settled restaurant is offered something", idle[1] >= STREETS.length * 3, idle[1] + " offers in " + STREETS.length * 3 + " games");
check("doing something beats carrying on", tried[0] > idle[0]);

if(typeof PART === "undefined" || PART === 0){
  // every kind, every temptation, both endings
  settled(2, 5);
  for(const k of PROJECTS) for(let i = 0; i < 3; i++) for(const won of [true, false]){
    G.project = { id:k.id, from:G.day, left:9, got:2, need:9, bar:50, dish:"margherita", loud:i === 0 };
    const S = openService(); S.m = openHoursRange().from + 60; S.d.covers = S.d.covers || 0;
    onNight(S, () => {
      const e = eventById("project-tempt"), f = Object.assign({ from:G.day }, e.when(S, { from:G.day }));
      const said = e.choices(S, f)[i].run(), told = e.tell(f), line = JSON.stringify(projectBook());
      if(typeof said !== "string" || /undefined|NaN|null/.test(said + told.title + told.body + told.why) || /undefined|NaN/.test(line)) check(`${k.id} reads properly`, false, said + told.why);
    });
    G.project = G.project || { id:k.id, from:G.day, left:2, got:2, need:9, bar:50, dish:"margherita" };
    endProject(won);
    if(/undefined|NaN/.test(G.projectNews.line)) check(`${k.id} ends properly`, false, G.projectNews.line);
  }
  check("every kind plays and ends in words", Object.keys(G.habits).length === PROJECTS.length);
  check("the habits are read", habitMistakes() < 1 && habitDraw() > 1 && habitAdopt() > 1 && habitKeeps() > 1 && habitLeaves() < 1 && habitPull("margherita") > 1 && habitLearn() > 1 && habitDip() < 1 && habitAlike() > 0);

  // the harder ones are for a place that has earned them
  settled(2, 5); const plain = projectOffers().map(o => o.id);
  check("a new place is not offered the harder ones", !["quiet", "heir", "alike"].some(id => plain.includes(id)), plain.join(" "));
  G.habits = { pace:1, waste:1 }; const more = projectOffers().map(o => o.id);
  check("one with habits is", more.includes("heir"), more.join(" "));
  const pupil = staffById(planProject(projectById("heir")).who), skillWas = pupil.skill; startProject("heir");
  for(let d = 0; d < 22 && G.project; d++){ staffed(); advance(1, false); G.interrupt = null; }
  check("teaching somebody makes them better, finished or not", !G.project && pupil.skill > skillWas + 0.02, `${skillWas.toFixed(2)} to ${pupil.skill.toFixed(2)}`);
  G.habits = { pace:1 }; setDifficulty("realistic"); for(let d = 0; d < 24; d++){ staffed(); advance(1, false); G.interrupt = null; }
  { const o = planProject(projectById("quiet")); check("slow nights can be worked on where there are any", o === null || (o.need >= 3 && o.need <= 12), o ? `${o.need} nights of ${o.bar}` : "none slow enough"); }
  setDifficulty("standard");
  // handed over: the manager picks one, sees it through and asks nothing
  settled(2, 6); G.managerId = G.cooks[0].id; G.cooks[0].skill = 0.9; setPrefs({ hand:{ plans:true } }); G.habits = {}; let ran = 0, askedOf = 0;
  for(let d = 0; d < 60; d++){ staffed(); if(!managerOf()) G.managerId = G.cooks[0].id; advance(1, false); G.interrupt = null; if(G.project) ran++; askedOf += situations().filter(x => String(x.id || x.kind).startsWith("project")).length; }
  check("a manager can be given the projects", ran > 8 && askedOf === 0, `${ran} nights on a project, ${askedOf} questions`); setPrefs({ hand:{} });
  check("all numbers still finite", [G.cash, G.rep.standing, G.rep.word].every(Number.isFinite));

  // stakes
  const swing = (loud, won) => { settled(2, 5); G.project = { id:"pace", from:G.day, left:3, got:9, need:9, bar:0.05, loud }; const was = G.rep.standing; endProject(won); return G.rep.standing - was; };
  check("telling people raises both ends", swing(true, true) > swing(false, true) && swing(true, false) < swing(false, false));

  settled(2, 5); G.project = { id:"pace", from:G.day, left:3, got:9, need:9, bar:0.05, was:{ price:pricePosition(), ads:false } };
  priceCardAt(pricePosition() * 0.9); G.campaign = { channel:"local", claim:Object.keys(CLAIMS)[0], since:G.day }; endProject(true);
  check("reminds you what you left switched on", /prices are still lower/.test(G.projectNews.line) && /advertising/.test(G.projectNews.line));

  // watched and skipped nights agree while a project runs, through both of its questions. Left alone, a
  // question is settled at the same minute either way.
  const run = watch => {
    settled(2, 5); startProject(projectOffers()[0].id); G.project.need = 50; G.project.left = G.project.nights = 99; let qs = 0;
    for(let d = 0; d < 18; d++){ staffed();
      if(watch && openNight()){ while(LIVE.S.m < LIVE.endM){ stepNight(LIVE.S.m + 20); } closeNight(); qs += G.lastNight.events.filter(e => /^project/.test(e.id)).length; } else advance(1, false);
      G.interrupt = null; }
    return { state:JSON.stringify([G.cash, G.rep.standing, G.rep.word, G.project]), qs };
  };
  const seen = run(true), skipped = run(false);
  check("watched and skipped agree", seen.state === skipped.state && seen.qs === 2, seen.qs + " project questions" + (seen.state === skipped.state ? "" : "\n" + seen.state + "\n" + skipped.state));

  // asked, not imposed; saved; one at a time; old saves load
  settled(2, 5); setPrefs({ pause:"all" });
  let asked = 0;
  for(let d = 0; d < 60; d++){ staffed(); if(openNight()){ while(LIVE.S.m < LIVE.endM){ const x = stepNight(LIVE.endM).decision; if(x){ if(x.kind === "project-next") asked++; x.acts[x.safe ?? 0].fn(); } } closeNight(); } else advance(1, false); G.interrupt = null; }
  check("saying no is respected", asked >= 1 && asked <= 4 && !G.project, asked + " times asked in 60 nights");
  const o = projectOffers()[0];
  if(o){
    startProject(o.id); check("one at a time", !projectOffers().length && !startProject(o.id));
    const was = JSON.stringify(G.project); loadState(JSON.parse(JSON.stringify(saveState()))); check("saved and loaded", JSON.stringify(G.project) === was);
    const old = saveState(); for(const s of old.sites){ delete s.project; delete s.habits; delete s.projectsTried; delete s.projectNews; }
    loadState(JSON.parse(JSON.stringify(old))); advance(3, false); check("an older save plays on", !G.project && projectOffers().length >= 0);
  } else check("something to offer after a quiet spell", false);
}
print(fails ? fails + " CHECK(S) FAILED" : "ALL CHECKS PASSED");
