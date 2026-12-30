// Opening hours: nothing opens onto an empty street, and odd hours never break the Advisor.
let fails = 0;
const check = (name, ok, note) => { if(!ok) fails++; console.log(`  ${ok?"PASS":"FAIL"}  ${name}  ${note||""}`); };

const empty = [];
for(const site of SITES) for(const c of CONCEPTS){
  chosenChef = "cook"; LAUNCH_SPEND = 0; G = newGame(site, 1); fitOutOpening(c);
  if(hoursAreWorth(G.windows) <= 0) empty.push(site.id + "/" + c.id);
}
check("every concept opens when its street has people in it", !empty.length, empty.join(" "));

// The first window can be one the card has nothing for, so no station is "the" limit.
let threw = null;
for(const site of SITES) for(const c of CONCEPTS) for(const preset of [...HOUR_PRESETS, {name:"Lunch from eleven", w:[{name:"Lunch",from:11,to:15}]}]){
  chosenChef = "cook"; LAUNCH_SPEND = 0; G = newGame(site, 11); fitOutOpening(c);
  G.windows = preset.w.map(w => ({...w}));
  try { for(let d = 0; d < 30; d++){ G.interrupt = null; advance(1, false); advise(); } }
  catch(e){ threw = `${site.id}/${c.id}/${preset.name}: ${e.message}`; }
}
check("the Advisor survives any hours on any card", !threw, threw);
// The case that actually crashed: a year of fine dining at breakfast on a lunch street, with money.
threw = null;
chosenChef = "cook"; LAUNCH_SPEND = 0;
G = newGame(SITES.find(s => s.id === "business-district"), 11);
fitOutOpening(CONCEPTS.find(c => c.id === "fine-dining")); G.cash = 200000;
G.windows = HOUR_PRESETS[2].w.map(w => ({...w}));
const cooks = G.cooks.slice(), servers = G.servers.slice();
try { for(let d = 0; d < 360; d++){ G.cooks = cooks.slice(); G.servers = servers.slice(); G.interrupt = null; advance(1, false); advise(); } }
catch(e){ threw = e.message; }
check("a year at hours the card cannot fill does not crash", !threw, threw);
console.log(fails ? `${fails} CHECKS FAILED` : "ALL CHECKS PASSED");
