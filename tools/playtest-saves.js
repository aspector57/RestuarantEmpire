/* SAVES TO PLAY FROM -- python3 tools/playtest-saves.py writes them to docs/playtest/. Each is the evening before the thing it is
   for, found by playing the rules ahead and going back a day, so "Skip a day" (or playing the night through) makes it happen. */
"use strict";
const copy = x => JSON.parse(JSON.stringify(x));
const crew = (n = 2) => G.sites.forEach((s, i) => withSite(i, () => { if(notOpenYet(s)) return; while(G.cooks.length < (i ? 2 : n)) G.cooks.push(makeStaff("cook", 0.6)); while(G.servers.length < 2) G.servers.push(makeStaff("server", 0.6)); }));
/* The room the 3D game would lay out is made when the save is opened. */
const quiet = () => { for(const q of SIM.situations()) if(q.choices && q.choices.length) SIM.answer(q.uid, 0); G.interrupt = null; G.news = null; };
let k = 0; const go = (a, x) => { const r = SIM.do(a, x, "save" + k++); if(!r.ok) throw Error(a + ": " + r.why); return r; };
const LOOKS = [["Ana Castillo", { person:"Female_Adult_11", skin:null, hair:null, shirt:0, apron:0, build:0 }, "tomato", ["#1f4a37", "#f1e4c6", "#a5322b"], "Sunday's"], ["Marcus Bell", { person:"Male_Adult_12", skin:null, hair:null, shirt:2, apron:1, build:0 }, "slice", ["#a5322b", "#f6ead2", "#e0a63a"], "Corner Slice"]];
function begin(seed, who, money){
  SIM.start({ seed }); const [name, look, mark, colors, house] = LOOKS[who]; go("setOwner", { look, name }); go("setBrand", { brand:{ mark, colors, cook:{ cut:"bib", color:0 }, server:{ cut:"waist", color:0 }, menu:who ? 0 : 1 }, name:house });
  G.cash += money; G.books.opened += money; G.rep.word = 9000; crew(); buySeats(FURNITURE.find(f => f.id === "bistro") || FURNITURE[0]); quiet();
}
const out = (name, what) => { const text = JSON.stringify(SIM.save()); if(!SIM.load(JSON.parse(text)).ok) throw Error(name + " does not load"); print("@@" + name + "\t" + what + "\t" + text); };
function until(done, most){ for(let i = 0; i < most; i++){ const before = copy(SIM.save()); SIM.skip(1); if(done()){ const day = G.day; SIM.load(before); return day; } crew(); quiet(); } return null; }

for(let seed = 11, got = false; !got && seed < 30; seed++){
  begin(seed, 0, 12000);
  const first = until(() => SIM.memories().pages.length > 0, 60); if(!first) continue;
  const kept = copy(SIM.save()); SIM.skip(1); const regular = until(() => SIM.memories().pages.some(p => p.lines.length > 1), 120);
  if(!regular) continue;
  const then = copy(SIM.save()); SIM.load(kept); out("1-a-face-you-know", "Sunday's, day " + G.day + ", seed " + seed + ". Play or skip the next day: somebody comes back for the first time.");
  SIM.load(then); out("2-the-usual", "Sunday's, day " + G.day + ". Play or skip the next day: the same guest becomes a regular, and their page is finished."); got = true;
}
begin(24, 1, 40000); for(let i = 0; i < 62; i++){ SIM.skip(1); crew(); quiet(); }
if(!SIM.restaurant().lead) go("setLead", { id:hired().sort((a, b) => b.skill - a.skill)[0].id }); out("3-a-night-off", "Corner Slice, day " + G.day + ". " + SIM.restaurant().lead.name + " is your second. Choose Leave Nadia in charge tonight, and read the report in the morning.");
begin(25, 1, 400000); for(let i = 0; i < 40; i++){ SIM.skip(1); crew(); quiet(); }
if(!SIM.restaurant().lead) go("setLead", { id:hired()[0].id }); for(const s of G.sites) s.rep.word = 20000;
for(const street of SITES.map(s => s.id).filter(s => s !== G.site.id).slice(0, 3)){ go("openRestaurant", { street }); for(const s of G.sites) s.rep.word = Math.max(s.rep.word, 20000); G.active = G.sites.length - 1; buySeats(FURNITURE[1]); if(G.seats < 22) buySeats(FURNITURE[1]); for(let i = 0; i < 12; i++){ quiet(); SIM.skip(1); crew(); } }
G.active = 2; go("setBrand", { brand:{ mark:"letter", colors:["#1d2740", "#e6c98a", "#8a4a5e"], cook:{ cut:"bib", color:0 }, server:{ cut:"waist", color:0 }, menu:0 }, name:"Midnight Pie" }); G.active = 0;
for(let i = 0; i < 25; i++){ SIM.skip(1); crew(); } for(let i = 0; i < 4 && !SIM.situations().length; i++) SIM.skip(1);
out("4-four-restaurants", G.sites.length + " restaurants, day " + G.day + ". See what reaches you, and what the people in charge dealt with.");
