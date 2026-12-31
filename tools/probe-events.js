// House events: a first-night decision, never a pile-up, every choice works, watched = skipped.
let failed = 0;
function check(name, ok, got){ print(`  ${ok ? "PASS" : "FAIL"}  ${name}  ${got ?? ""}`); if(!ok) failed++; }
function open(seed, site, concept){
  chosenChef = "cook"; LAUNCH_SPEND = 0;
  G = newGame(SITES[site], seed);
  fitOutOpening(CONCEPTS[concept]);
}
function watchNight(answer){
  G.interrupt = null;
  if(!openNight()) return null;
  const got = [];
  while(LIVE.S.m < LIVE.endM){
    const d = stepNight(LIVE.S.m + 7).decision;
    if(d){ got.push(d); if(answer) answer(d); else if(!d.event) {} }
  }
  closeNight();
  return got;
}

// 1. The first dinner always asks something, whatever you opened.
let quiet = [], piled = 0, nights = 0;
for(let c = 0; c < CONCEPTS.length; c++) for(let s = 0; s < SITES.length; s++){
  open(100 + c*10 + s, s, c);
  for(let day = 0; day < 10; day++){
    const got = watchNight(d => d.acts[d.acts.length - 1].fn());
    if(got === null) break;
    nights++;
    if(day === 0 && !got.length) quiet.push(CONCEPTS[c].id + "/" + SITES[s].name);
    if(got.length > SERVICE_POPS.maxPerNight) piled++;
  }
}
check("every first night asks something", !quiet.length, quiet.join(" "));
check("no night asks more than twice", !piled, `${piled} of ${nights}`);

// 2. Every choice of every event runs, says something and leaves numbers finite.
const met = new Set();
let broken = [];
for(const e of HOUSE_EVENTS){
  for(let i = 0; i < 3; i++) for(let seed = 1; seed <= 4; seed++){
    open(seed, 2, 0);
    for(let d = 0; d < 20; d++){ G.interrupt = null; advance(1, false); }
    G.cash += 300000;
    if(e.id === "holiday-parties") G.day = 300;
    if(e.id === "warm-week") G.day = 100;
    if(e.id === "rival-launch" && !G.rival) rivalArrives("time");
    G.critic = null; G.deal = null;
    if(/^project/.test(e.id)) G.day = 45;                     // nobody asks before then
    G.project = /^project-(stakes|tempt)/.test(e.id) ? { id:PROJECTS[seed % PROJECTS.length].id, from:45, left:9, got:2, need:9, bar:50, dish:"margherita" } : null;
    const brings = { "regular-catering":"catering", "catering-day":"catering", "regular-party":"party", "regular-friend":"friend" }[e.id];
    let pid = null;
    G.managerId = null; G.tweakUntil = 0;
    const crew = [makeStaff('cook', 0.6), makeStaff('cook', 0.6), makeStaff('server', 0.5)];
    crew.forEach((p, k) => { p.since = -400; p.potential = 0.9; p.trait = ['ambitious','talented','loyal'][k]; });
    G.cooks.push(crew[0], crew[1]); G.servers.push(crew[2]);
    G.bonds = [{ a:crew[0].id, b:crew[1].id, kind:'feud', since:0 }];
    if(brings){
      const p = newGuest({ kind:"Local", size:2, taste:null, patience:30, dish:RECIPES[0].id, mood:"delighted" }, G.rand);
      Object.assign(p, { persona:Object.keys(PERSONAS).find(k => PERSONAS[k].brings === brings), loyalty:0.9, visits:6 });
      pid = p.id;
    }
    const S = openService(); S.m = openHoursRange().from + 90;
    const data = { pid, from:45, fee:500, warmth:2, reach:2, sure:false, stall:i === 0, dish:RECIPES[3].id, name:RECIPES[3].name, id:G.cooks.at(-1).id,
                   who:"Sam", to:G.cooks.at(-1).wage + 1, secret:SECRETS[0].id, idea:SECRETS[0].name };
    try{
      onNight(S, () => {
        const found = e.when(S, data);
        if(!found && !e.follow) return;
        met.add(e.id);
        const f = Object.assign({}, data, found || {});
        const acts = e.choices(S, f); if(!acts[i]) return;
        const told = e.tell(f);
        const said = acts[i].run();
        if(typeof said !== "string" || typeof told.title !== "string" || /undefined|NaN/.test(said + told.title + told.body))
          throw new Error("bad text: " + said + " / " + told.title);
        if(![G.cash, G.rep.standing, G.rep.word ?? 0, S.d.revenue, S.goodwill].every(Number.isFinite)) throw new Error("not finite");
      });
    }catch(err){ broken.push(`${e.id}[${i}] ${err.message}`); break; }
  }
}
const unmet = HOUSE_EVENTS.map(e => e.id).filter(id => !met.has(id));
check("and every event was actually met", !unmet.length, unmet.join(", "));
check("every choice of every event works", !broken.length, broken.slice(0, 4).join("; "));

// 3. Nobody answering is the same night as skipping it.
const run = watched => {
  open(555, 2, 0);
  SERVICE_POPS.maxPerNight = 2;
  const keep = POPS.splice(0);                  // the older crisis prompts only exist on watched nights
  for(let d = 0; d < 30; d++){ G.interrupt = null; if(watched) watchNight(null); else advance(1, false); }
  POPS.push(...keep);
  return [Math.round(G.cash), G.rep.standing.toFixed(6), G.guests.length, G.threads.length].join(" ");
};
const a = run(true), b = run(false);
check("watched and ignored equals skipped", a === b, `${a} | ${b}`);

// 4. A standing order answers for you, and is saved with the threads still pending.
open(7, 2, 0);
for(const e of HOUSE_EVENTS) if(e.routine) setPolicy(e.id, 0);
let askedRoutine = 0;
for(let d = 0; d < 60; d++){ const got = watchNight(x => x.acts[0].fn()) || []; askedRoutine += got.filter(x => x.routine).length; }
check("routine events stop asking once ordered", askedRoutine === 0, askedRoutine);
later("friends-return", 3, { warmth:2 });
const saved = JSON.parse(JSON.stringify(saveState()));
const n = G.threads.length;
loadState(saved);
check("orders and pending follow-ups survive a save", G.threads.length === n && Object.keys(G.policies).length > 0, `${G.threads.length}/${n}`);
print(failed ? `${failed} CHECKS FAILED` : "ALL CHECKS PASSED");
