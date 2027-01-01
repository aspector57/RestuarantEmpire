/* IS IT WORTH BEING SOMEBODY? -- each background's advantage, played with and without it in the same restaurants.
   The words on the menu have to be true: an edge that needs something bought first is worth nothing to most players. */
let bad = 0; const ok = (name, pass, more = "") => { if(!pass) bad++; print(pass ? "  pass" : "  FAIL", name, more); };
const putUp = x => { for(const d of SIM.restaurant().menu) SIM.do("setPrice", { dish:d.id, price:Math.round(d.price * x * 2) / 2 }); };
function hearOut(){
  for(let n = 0; n < 40; n++){
    const s = SIM.story(); if(!s) return;
    if(s.now){ const ch = s.now.choices.filter(c => c.can); if(ch.length) SIM.do("storyChoose", { index:ch[ch.length - 1].index }); else SIM.do("storyNext"); }
    else if(s.waiting.length) SIM.do("storyOpen", { id:s.waiting[0].id }); else return;
  }
}
/* A sensible owner for 120 days, in the restaurant of `id`, with the advantages `perks`. */
function play(id, seed, perks){
  const b = backgroundById(id), had = b.perks; b.perks = perks;
  try {
    SIM.start({ background:id, seed, chefName:"Sam Reed", guided:false });
    const crew = everyone().map(p => p.id), skill = () => everyone().filter(p => crew.includes(p.id)).reduce((a, p) => a + p.skill, 0) / Math.max(1, everyone().filter(p => crew.includes(p.id)).length);
    for(let i = 0; i < 120 && !G.closed; i++){ hearOut(); if(i === 1) putUp(id === "chef" ? 1.2 : 1.25); if(i === 2 && id === "chef") SIM.do("setSupplier", { id:"valley-produce" }); if(i === 3) SIM.do("setHours", { name:"Dinner only" }); if(i > 3) SIM.do("repairAll"); SIM.skip(1); }
    const sum = k => G.sites[0].metrics.reduce((a, m) => a + (m[k] || 0), 0);
    return { cash:G.cash, regulars:G.guests.filter(wonRegular).length, loyalty:G.guests.reduce((a, p) => a + p.loyalty, 0), skill:skill() * 5, food:sum("food") / Math.max(1, sum("revenue")), stayed:everyone().filter(p => crew.includes(p.id)).length };
  } finally { b.perks = had; }
}
const SEEDS = [11, 23, 37, 58], ready = SIM.backgrounds().filter(b => b.ready).map(b => b.id);
const mean = (rows, k) => rows.reduce((a, r) => a + r[k], 0) / rows.length;
const show = (name, r) => print(`    ${name.padEnd(22)} cash ${Math.round(mean(r, "cash"))}  regulars ${mean(r, "regulars").toFixed(1)}  loyalty ${mean(r, "loyalty").toFixed(1)}  skill ${mean(r, "skill").toFixed(2)}  food ${(mean(r, "food") * 100).toFixed(1)}%  stayed ${mean(r, "stayed").toFixed(1)}`);
// Every advantage in the same restaurant, so that they can be compared; PART picks the restaurant.
ready.forEach((id, n) => {
  if(typeof PART !== "undefined" && PART !== n) return;
  print(`IN ${INHERITED[id].concept.toUpperCase()} (${id})`);
  const plain = SEEDS.map(s => play(id, s, {})); show("nobody in particular", plain);
  const as = {};
  for(const b of BACKGROUNDS){ as[b.id] = SEEDS.map(s => play(id, s, b.perks)); show(b.name, as[b.id]); }
  ok(`${id}: the family name fills the room with people who know you`, mean(as.heir, "loyalty") > mean(plain, "loyalty") * 1.05);
  ok(`${id}: a teacher's crew is better`, mean(as.chef, "skill") > mean(plain, "skill") + 0.1);
  ok(`${id}: a head for business is a smaller food bill`, mean(as.entrepreneur, "food") < mean(plain, "food") * 0.96);
});
for(const b of SIM.backgrounds()) ok(`${b.id}: the menu can say what the advantage is`, !!b.edge && !!b.edge.name && b.edge.does.length >= 2);
SIM.start({ seed:5 }); ok("a sandbox game has none of them", Object.keys(BACKGROUNDS[0].perks).every(k => comesWith(k) === 1));
if(bad) throw Error(bad + " failed");
