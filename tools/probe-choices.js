// Every choice of every event, made in a real evening: it runs, says something, and leaves sound books.
let failed = 0;
function check(name, ok, got){ print(`  ${ok ? "PASS" : "FAIL"}  ${name}  ${got ?? ""}`); if(!ok) failed++; }
const DAY = { "holiday-parties":300, "warm-week":100 };
const known = { "regular-catering":"catering", "regular-party":"party", "regular-friend":"friend" };
let crew;
function setUp(id, seed, concept){
  chosenChef = "cook"; LAUNCH_SPEND = 0; LIVE = null; G = newGame(SITES[2], seed); fitOutOpening(CONCEPTS[concept]);
  G.cash += 300000; G.books.opened += 300000; G.rep.standing = 0.75; G.rep.word = REP.mealsToBecomeKnown;
  crew = [makeStaff("cook", 0.6), makeStaff("cook", 0.6), makeStaff("server", 0.6)];
  crew.forEach((p, k) => { p.since = -400; p.potential = 0.9; p.trait = [id === "own-dish" ? "ambitious" : "hothead", "talented", "loyal"][k]; });
  G.cooks.push(crew[0], crew[1]); G.servers.push(crew[2]); buySeats(FURNITURE[0]);
  G.bonds = [{ a:crew[0].id, b:crew[1].id, kind:"feud", since:0 }];
  for(let d = 0; d < (id === "project-next" ? 45 : 6); d++){ G.interrupt = null; advance(1, false); }
  G.day = DAY[id] || 46; G.threads = []; G.managerId = null; G.tweakUntil = 0; G.deal = null; G.critic = null; G.warned = null;
  for(const st in G.stations) for(const u of G.stations[st]) u.fitted = -500;
  if(id === "rival-launch" && !G.rival) rivalArrives("time");
  if(id === "running-out") G.pantry["mozzarella"] = [{ qty:4, day:G.day }];
  if(id === "good-luck-card") G.rival = null;
  if(/^project-(stakes|tempt)/.test(id)) G.project = { id:PROJECTS[seed % PROJECTS.length].id, from:45, left:9, got:2, need:9, bar:50, dish:"margherita" };
  else G.project = null;
  let pid = null;
  if(known[id] || id === "booked"){
    const g = newGuest({ kind:"Local", size:2, taste:null, patience:30, dish:"margherita", mood:"delighted" }, G.rand);
    Object.assign(g, { persona:Object.keys(PERSONAS).find(k => PERSONAS[k].brings === (known[id] || "party")), loyalty:0.9, visits:6, next:G.day }); pid = g.id;
  }
  if(id === "franchise-trouble"){
    G.franchise = newFranchise(); newApplicants(G.franchise, franchiseLuck(seed), 1); const p = G.franchise.people[0]; p.capital = 200000; p.asks = null; signFranchise(p.id, false); franchiseMonth();
    return { unitId:G.franchise.units[0].id, trouble:["broke", "standard", "renewal", "dispute"][seed % 4], town:"", who:"" };
  }
  if(id === "keys"){ const home = G.sites[0].id; openSite(SITES[0], CONCEPTS[1]); G.active = 0; return { id:crew[0].id, who:crew[0].name, home, site:G.sites[1].id }; }
  const e = eventById(id);
  if(!e.follow) return undefined;
  return { pid, from:45, fee:500, warmth:2, reach:2, score:0.7, stall:seed % 2 === 0, dish:RECIPES[3].id, name:RECIPES[3].name, id:crew[0].id, seats:4, deposit:0, comes:true,
           who:"Sam", to:crew[0].wage + 1, secret:SECRETS[0].id, idea:SECRETS[0].name };
}
// Long stories need a real past to be about: probe-years.js makes these same checks of every one.
const list = HOUSE_EVENTS.filter(e => !e.story).map(e => e.id).filter((id, i) => typeof PART === "undefined" || i % 3 === PART);
const MOST = {}, broken = [], unmet = [], silent = [], one = [];
for(const id of list){
  const e = eventById(id); let choices = 1;
  for(let i = 0; i < choices; i++){
    let done = false;
    for(let seed = 1; seed <= 10 && !done; seed++){
      const data = setUp(id, seed * 31 + i, seed % 2 ? 1 : seed % CONCEPTS.length);
      if(!openNight()) continue;
      const S = LIVE.S; S.agenda = [];
      try {
        while(S.m < LIVE.endM - 15 && !done){
          stepNight(S.m + 5); if(S.ask) S.ask = null;
          onNight(S, () => {
            const found = e.when(S, data || {}); if(!found || found.over) return;
            if(data && data.deposit != null) data.deposit = 0;
            const t = e.follow ? later(id, 0, data) : null;
            S.asked = 0; S.open = []; raise(S, e, Object.assign({}, data, found), t);
            const a = S.open[0] || S.ask, note = e.quiet ? S.happened.at(-1) : null;
            choices = MOST[id] = a ? a.acts.length : 1;
            if(!e.quiet && choices < 2 && !one.includes(id)) one.push(id);
            const said = a ? decide(S, a, i, "you") : note && note.said;
            const words = [said, a && a.title, a && a.body, a && a.why, ...(a ? a.acts.map(x => x.label + x.hint) : [])].join(" ");
            if(typeof said !== "string" || !said) silent.push(`${id}[${i}]`);
            if(/undefined|NaN|\[object|null/.test(words)) throw new Error("bad words: " + words);
            if(![G.cash, G.rep.standing, G.rep.word, S.d.revenue, S.d.satTotal || 0].every(Number.isFinite)) throw new Error("a number went wrong");
            done = true;
          });
        }
        closeNight(); G.interrupt = null; advance(2, false);
        if(Math.abs(reconcile().off) > 0.01) throw new Error("the books are off by " + reconcile().off);
        if(G.sites.some(s => Object.values(s.pantry).some(l => l.some(b => b.qty < -1e-9)))) throw new Error("less than no stock");
      } catch(err){ broken.push(`${id}[${i}] ${err.message}`); LIVE = null; done = true; }
    }
    if(!done) unmet.push(`${id}[${i}]`);
  }
}
check(`every choice of ${list.length} events works`, !broken.length, broken.slice(0, 5).join("; "));
check("every one of them can really come up", !unmet.length, unmet.join(", "));
check("each says what happened", !silent.length, silent.join(", "));
check("a question always has more than one answer", !one.length, one.join(", "));
const off = HOUSE_EVENTS.filter(e => e.choices).map(e => e.id).filter(id => (MOST[id] || 0) && (eventById(id).safe ?? 0) >= MOST[id]);
check("the answer staff would give is one of the answers", !off.length, off.join(", "));
print(failed ? `${failed} CHECKS FAILED` : "ALL CHECKS PASSED");
