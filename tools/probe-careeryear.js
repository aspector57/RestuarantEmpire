/* A YEAR IN THE RESTAURANT YOU ARE GIVEN -- is it losing money, and can it be saved? Run in parts, one way of playing each. */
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
print("A YEAR, AND WHAT YOU DO WITH IT");
const PLAYS = {
  "nothing at all": () => {},
  "sensible":       (i, id) => { if(id === "entrepreneur") return runItWell(i); if(i === 1) putUp(id === "chef" ? 1.2 : 1.25); if(i === 3) SIM.do("setHours", { name:"Dinner only" }); if(i === 5) SIM.do("takeOffMenu", { dish:id === "chef" ? "house-focaccia" : "truffle-risotto" }); if(i === 2 && id === "chef") SIM.do("setSupplier", { id:"valley-produce" });
                                 if(i > 3) SIM.do("repairAll"); },
  "the Advisor":    i => { SIM.do("repairAll"); if(i % 3) return; const a = SIM.advice()[0], o = a && a.options.find(o => o.recommended) || a && a.options[0]; if(o && !o.sure) SIM.do("takeAdvice", { id:a.id, option:o.id }); }
};
/* Most of what is wrong with it, a thing a day, all of it suggested by the people who work there. */
function runItWell(i){
  if(i === 1) SIM.do("setHours", { name:"Breakfast + lunch" });
  if(i === 3) G.campaign = { channel:"influencer", claim:"ingredients" };
  if(i === 4) putUp(1.2);
  if(i === 5) SIM.do("letGo", { id:"kit" });
  if(i === 6) SIM.do("setSupplier", { id:"valley-produce" });
  if(i > 3) SIM.do("repairAll");
}
const putUp = x => { for(const d of SIM.restaurant().menu) SIM.do("setPrice", { dish:d.id, price:Math.round(d.price * x * 2) / 2 }); };
const SEEDS = [11, 23, 37, 58], CHECKPOINTS = [7, 30, 90, 180], results = {};
for(const id of ready()) if(typeof ONLY === "undefined" || ONLY === id) for(const name of Object.keys(PLAYS)){
  if(typeof PART !== "undefined" && Object.keys(PLAYS).indexOf(name) !== PART) continue;
  const rows = SEEDS.map(seed => { begin(id, seed); const at = {}; for(let d = 0; d < 180 && !G.closed; d++){ talkThrough(last); PLAYS[name](d, id); SIM.skip(1); if(CHECKPOINTS.includes(G.day)) at[G.day] = { cash:Math.round(G.cash), loan:!!G.loan, standing:Math.round(G.rep.standing * 100) }; } at.end = G.closed ? G.closed.day : null; return at; });
  results[id + "/" + name] = rows;
  print(`  ${id}, ${name}`); for(const m of CHECKPOINTS) print(`    day ${m}: ` + rows.map(r => r[m] ? `$${r[m].cash}${r[m].loan ? "*" : ""} (${r[m].standing})` : "closed").join("  "));
}
print("  * owes the bank");
for(const id of ready()) if(typeof ONLY === "undefined" || ONLY === id){
  const idle = results[id + "/nothing at all"], well = results[id + "/sensible"];
  if(idle) ok(`${id}: it is losing money`, idle.every(r => !r[90] || r[90].loan || r[90].cash < INHERITED[id].cash));
  if(well) ok(`${id}: it can be saved`, well.filter(r => r[180] && !r[180].loan && r[180].cash > INHERITED[id].cash).length >= 3);
}

if(bad) throw Error(bad + " failed");
