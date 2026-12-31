/* NEGLECT HAS TO COST SOMETHING INSIDE A NORMAL GAME, and never without warning. */
let fails = 0;
const check = (what, ok, detail) => { if(!ok) fails++; print((ok ? "  PASS  " : "  FAIL  ") + what + (detail ? "   " + detail : "")); };
const fresh = tier => {
  chosenChef = "cook"; LAUNCH_SPEND = 0;
  G = newGame(SITES[2], 485); fitOutOpening(CONCEPTS[1]); G.cash = 80000; G.upkeepTier = tier;
};
const oven = () => G.stations.oven[0];
const at = (tier, day) => { fresh(tier); G.day = day; return unitCondition(oven()); };
const firstBreak = tier => { fresh(tier); let d = 0; while(unitCondition(oven()) >= WEAR.breakBelow){ G.day += 5; d += 5; } return d; };

const [p, s, c] = ["patch", "standard", "planned"].map(firstBreak);
check("nothing breaks in the first year on ordinary servicing", at("standard", 360) > WEAR.breakBelow);
check("neglect bites inside two years", s < 720, "patch day " + p + ", standard day " + s + ", planned day " + c);
check("each maintenance setting buys real time", p < s - 60 && c > s + 60);

fresh("standard"); G.day = s - 40;
const warn = advise().find(a => a.id === "wornkit");
check("told before anything can break", !!warn, warn && warn.head);
check("and offered a replacement", !!(warn && warn.upgrade), warn && warn.upgrade && warn.upgrade.to.name);
if(warn && warn.upgrade){
  const was = G.day;
  swapEquip(warn.upgrade.from, warn.upgrade.to);
  check("replacing it settles it", G.stations.oven.every(u => u.fitted === was));
}

const breaks = tier => {
  fresh(tier); G.day = 1300; let down = 0;
  for(let i = 0; i < 40; i++){
    if(!G.cooks.length) G.cooks.push(makeStaff("cook", .7)); if(!G.servers.length) G.servers.push(makeStaff("server", .7));
    advance(1, false); down += downUnits().length;
  }
  return { down, said:G.log.filter(l => /broke down during prep/.test(l.text || l.msg || JSON.stringify(l))).length };
};
const pat = breaks("patch"), pla = breaks("planned");
check("a worn-out kitchen breaks", pat.down > 0, pat.down + " machine-nights broken in 40");
check("a contract never leaves a machine broken", pla.down === 0 && pla.said > 0, pla.said + " breakdowns, all fixed before service");
fresh("patch"); G.day = 900; oven().down = true;
const br = advise().find(a => a.id === "broken");
check("a broken machine can be repaired or replaced", !!(br && br.repairAll && br.upgrade));

fresh("standard"); G.day = 1000; oven().fitted = 0;
const old = saveState(); delete old.wear;
const text = JSON.stringify(old); loadState(JSON.parse(text));
check("an older save keeps its kitchen's condition", Math.abs(unitCondition(oven()) - (1 - 1000/360*0.12)) < 0.01, unitCondition(oven()).toFixed(2));
const again = JSON.stringify(saveState()); loadState(JSON.parse(again));
check("and is only adjusted once", Math.abs(unitCondition(oven()) - (1 - 1000/360*0.12)) < 0.01);
print(fails ? fails + " CHECK(S) FAILED" : "ALL CHECKS PASSED");
