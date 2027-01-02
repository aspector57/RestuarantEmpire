/* Mrs. Okafor's first scene needs her at a table in the first nights. Found no table in one game of nine, and was then not due for
   six days: the scene had gone by then. Somebody who has come for years tries again tomorrow. */
let missed = [], second = 0; const N = 80;
for(let seed = 1; seed <= N; seed++){
  SIM.start({ background:"heir", seed, chefName:"Sam Reed" });
  let met = -1;
  const talk = () => { let hit = false; for(let i = 0; i < 20 && SIM.story().now; i++){ const now = SIM.story().now; hit = hit || now.id === "first-okafor"; SIM.do(now.choices.length ? "storyChoose" : "storyNext", { index:0 }); } return hit; };
  for(let night = 0; night < 4 && met < 0; night++){
    talk(); if(!SIM.open()) break;
    for(;;){ const r = SIM.step(SIM.room().minute + 10); if(r.stopped) SIM.answer(r.stopped.uid, r.stopped.safe); if(talk()) met = night; if(r.done) break; }
    SIM.close();
  }
  if(met < 0) missed.push(seed); else if(met) second++;
}
print(`${missed.length ? "FAIL" : "ok  "} she is met in every game (${N - missed.length} of ${N}, ${second} of them after the first night) ${missed.join(" ")}`);
print(`${second ? "ok  " : "FAIL"} and some of them did need a second night, so this is being tested`);
print(missed.length || !second ? "CHECKS FAILED" : "ALL CHECKS PASS");
