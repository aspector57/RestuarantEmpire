/* A BUSY STREET MUST NOT FORECAST AN EMPTY ROOM. With a floor plan and far more people than tables, the forecast once fell to five
   guests on nights that served sixty: parties turned away at the door were counted as sitting down. */
let bad = 0; const ok = (n, p, more = "") => { if(!p) bad++; print(p ? "ok   " : "FAIL ", n, more); };
SIM.start({ seed:5 }); G.cash = 200000; for(let i = G.seats; i < 26; i += 10) buySeats(FURNITURE[1]);
while(G.cooks.length < 2) G.cooks.push(makeStaff("cook", 0.6)); while(G.servers.length < 3) G.servers.push(makeStaff("server", 0.6));
const tables = []; for(const x of [1, 2, 6, 7]) for(const y of [3, 4, 6, 7]) if((tables.length + 1) * 2 <= G.seats) tables.push({ id:"t" + x + y, at:[x, y], seats:2 });
const r = SIM.do("setFloorPlan", { plan:{ width:9, depth:10, entrance:[4, 9], pass:[4, 1], tables, stations:SIM.restaurant().machines.map((m, i) => ({ id:m.id, station:m.station, at:[i < 4 ? i : i + 1, 0] })), blocked:[] } });
ok("the plan is taken", r.ok, r.why || "");
const seen = []; for(const word of [200, 1000, 3000, 8000, 20000, 60000]){ G.rep.word = word; G.rep.meals = word; G.rep.standing = Math.min(0.9, 0.5 + word / 60000); const f = SIM.restaurant().forecast; seen.push([Math.round(f.demand), Math.round(f.covers)]); }
ok("more people wanting to come never means fewer served", seen.every((x, i) => !i || x[1] >= seen[i - 1][1] - 1), JSON.stringify(seen));
let said = 0, came = 0; for(let d = 0; d < 20; d++){ said += SIM.restaurant().forecast.covers; SIM.skip(1); came += G.metrics[G.metrics.length - 1].covers; while(G.cooks.length < 2) G.cooks.push(makeStaff("cook", 0.6)); while(G.servers.length < 3) G.servers.push(makeStaff("server", 0.6)); G.interrupt = null; }
ok("twenty full houses, forecast against served", Math.abs(said / came - 1) < 0.15, Math.round(said) + " / " + came);
print(bad ? bad + " CHECKS FAILED" : "all good"); if(bad) throw Error(bad + " failed");
