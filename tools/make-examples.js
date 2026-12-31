/* What SIM really hands over, for docs/interface-examples.json. Run through headless.py and save what it prints. */
SIM.start({ street:"nightlife-quarter", seed:12 });
const few = (x, n) => Array.isArray(x) ? x.slice(0, n) : x, out = { "SIM.version":SIM.version };
{ const n = {}; const list = SIM.restaurant().machines.map((m, i) => ({ station:m.station, id:`${m.station}-${n[m.station] = (n[m.station] || 0) + 1}`, at:[i, 0] }));
  out["SIM.do(setFloorPlan)"] = SIM.do("setFloorPlan", { plan:{ version:1, width:9, depth:9, entrance:[4,8], pass:[4,2], tables:[[0,4],[1,4],[3,4],[5,4],[6,4],[8,4]].map((at, i) => ({ id:"t" + (i + 1), at, seats:2 })), stations:list } }); }
SIM.skip(8);
{ const r = SIM.restaurant(); for(const k of ["staff", "menu", "machines"]) r[k] = few(r[k], 2); out["SIM.restaurant()"] = r; }
let r, asked; for(let night = 0; night < 12 && !asked; night++){ if(night) SIM.close(); SIM.open(); do { r = SIM.step(SIM.room().minute + 1); if(r.stopped) SIM.answer(r.stopped.uid, r.stopped.safe); asked = SIM.situations().find(x => x.opened != null); } while(!r.done && !(asked && SIM.room().parties.length > 1)); }
{ const room = SIM.room(); room.situations = few(room.situations, 1); out["SIM.room()"] = room; out["SIM.eventsAfter(key)"] = few(SIM.eventsAfter(null).slice(-60).filter((e, i, all) => all.findIndex(x => x.type === e.type) === i), 14); }
if(asked) out["SIM.answer(uid, 0)"] = SIM.answer(asked.uid, 0);
out["SIM.do(buyMachine, ..., \"click-1\")"] = SIM.do("buyMachine", { model:"oven-hearth" }, "click-1");
out["SIM.tick(500, 6)"] = SIM.tick(500, 6);
{ const end = SIM.close(); end.events = few(end.events, 2); out["SIM.close()"] = end; const c = SIM.company(); c.careers = few(c.careers, 1); out["SIM.company()"] = c; }
print(JSON.stringify(out, null, 1));
