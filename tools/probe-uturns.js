// Does the Advisor ask for something, and then ask for the opposite? Half a year of doing what it says, in each career.
let bad = 0, asked = 0;
for(const background of Object.keys(INHERITED)) for(const seed of [11, 37]){
  SIM.start({ background, seed, chefName:"Sam" });
  const turns = [], off = {}, on = {}, dearer = {};
  for(let i = 0; i < 180 && !G.over; i++){
    for(let n = 0; n < 9 && SIM.story().now; n++) SIM.do(SIM.story().now.choices.length ? "storyChoose" : "storyNext", { index:SIM.story().now.choices.length - 1 });
    SIM.do("repairAll");
    const a = i % 3 === 0 && SIM.advice()[0], o = a && (a.options.find(o => o.recommended) || a.options[0]);
    if(o && !o.sure){
      const was = new Set(G.onMenu), prices = Object.assign({}, G.prices);
      SIM.do("takeAdvice", { id:a.id, option:o.id }); asked++;
      for(const r of RECIPES){
        const had = was.has(r.id), has = G.onMenu.has(r.id);
        if(had && !has){ if(i - on[r.id] < 30) turns.push(`day ${i}: ${r.name} on, then off`); off[r.id] = i; }
        if(!had && has){ if(i - off[r.id] < 30) turns.push(`day ${i}: ${r.name} off, then on`); on[r.id] = i; }
        if(has && G.prices[r.id] > prices[r.id] * 1.001) dearer[r.id] = i;
        if(has && G.prices[r.id] < prices[r.id] * 0.999 && i - dearer[r.id] < 21) turns.push(`day ${i}: ${r.name} dearer, then cheaper (${a.id})`);
      }
    }
    SIM.skip(1);
  }
  if(turns.length) bad++;
  print(`${turns.length ? "FAIL" : "ok  "} ${background} ${seed}: $${Math.round(G.cash)}${G.over ? " closed" : ""}  ${turns.join("; ")}`);
}
if(asked < 60) bad++;
print(`${asked < 60 ? "FAIL" : "ok  "} it had plenty to say (${asked})`);
print(bad ? "CHECKS FAILED" : "NO U-TURNS");
