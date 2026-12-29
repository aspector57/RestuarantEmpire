/*
 * A WATCHED NIGHT AND A FAST-FORWARDED NIGHT MUST BE THE SAME NIGHT.
 *
 * runDay() used to own the whole service in one call, with everything it knew -- which seats were
 * busy, which oven slots were booked, which cook was free -- in local variables that evaporated on
 * return. So a night could be summarised and never watched. It is now beginService / runMinutes /
 * finishService, which lets the clock step it a minute at a time and pause in between.
 *
 * That refactor is only safe if slicing the loop changes nothing. If watching a service and
 * fast-forwarding it produce different restaurants, every number measured over the last three weeks
 * was measured against a game nobody will play. So: run the same seeded night several ways and
 * require the results to be identical to the cent.
 *
 *     python3 tools/headless.py tools/probe-steppable.js
 */
function pad(s,n){ s=String(s); while(s.length<n) s+=" "; return s; }
var sub = SITES.filter(function(s){return s.id==="suburban-high-street";})[0];
var fails = 0;
function check(label, cond, detail){
  if(!cond) fails++;
  console.log("  " + pad(cond ? "PASS" : "FAIL",6) + pad(label,44) + (detail||""));
}

// Identical starting state every time, or this compares two different restaurants.
function build(){
  G = newGame(sub, 0x4a95a6e2);
  G.cash=200000; G.seats=16; G.fittings=[{id:"t",name:"T",seats:16,comfort:1.0}]; G.seatSpend=320; G.floorArea=1400;
  G.chefIsYou=true; G.cooks=[{id:"c0",name:"You",role:"cook",wage:0,skill:0.55,claim:0.55,potential:0.7}];
  G.servers=[{id:"s0",name:"S",role:"server",wage:16,skill:0.6,claim:0.6,potential:0.7}];
  var oven=EQUIPMENT.filter(function(e){return e.id==="oven-secondhand";})[0];
  var gm=EQUIPMENT.filter(function(e){return e.station==="garde-manger";})[0];
  var grill=EQUIPMENT.filter(function(e){return e.station==="grill";}).sort(function(a,b){return a.cost-b.cost;})[0];
  G.stations["oven"]=[{id:oven.id,speed:oven.speed,foot:oven.foot,capacity:0,holds:oven.holds},
                      {id:oven.id,speed:oven.speed,foot:oven.foot,capacity:0,holds:oven.holds}];
  G.stations["garde-manger"]=[{id:gm.id,speed:gm.speed,foot:gm.foot,capacity:0,holds:gm.holds}];
  G.stations["grill"]=[{id:grill.id,speed:grill.speed,foot:grill.foot,capacity:0,holds:grill.holds}];
  G.stations["cold-storage"]=[{id:"c",speed:1,foot:90,capacity:9000}];
  G.stations["dry-storage"]=[{id:"d",speed:1,foot:34,capacity:9000}];
  G.windows=[{name:"Dinner",from:18,to:23}];
  G.rep.standing=0.78; G.rep.meals=30000; G.rep.word=30000;
  G.onMenu=new Set(["margherita","house-focaccia","caprese-salad","sea-bass"]);
  RECIPES.forEach(function(r){ if(!G.onMenu.has(r.id)) return; for(var k in r.ing) orderStock(k,120); });
}

// Everything a night is. Compared as a string so a single cent anywhere fails the test.
function fingerprint(d){
  return [d.covers, Math.round(d.revenue*100), Math.round(d.food*100), Math.round(d.labor*100),
          d.walkouts, d.balkedWait, d.balkedPrice, d.noTable, d.lostMenu,
          d.remakes||0, d.comped||0, d.recovered||0, Math.round((d.satTotal||0)*10000),
          d.lookedFull, JSON.stringify(d.axes||null), JSON.stringify(d.complaints||null)].join("|");
}

// 1. the whole day in one call, which is what every probe and the fast-forward do
build();
var whole = fingerprint(runDay());

// 2. a minute at a time, which is what the clock does
build();
var S = beginService();
for(var m=0; m<1440; m++) runMinutes(S, m, m+1);
var stepped = fingerprint(finishService(S));

// 3. ragged slices, because the clock's accumulator does not hand over even steps -- a dropped frame
//    or a change of speed mid-service means 1, then 4, then 2 minutes. If the night depends on the
//    SHAPE of the slicing, the speed buttons would quietly alter the restaurant.
build();
var S2 = beginService(), sizes = [1,4,2,7,1,3,11,1,1,5], i = 0;
while(S2.m < 1440){
  var n = sizes[i++ % sizes.length];
  runMinutes(S2, S2.m, Math.min(1440, S2.m + n));
}
var ragged = fingerprint(finishService(S2));

// 4. straight to the open window, which is what the clock really does -- it skips the closed hours
//    rather than making the player sit through nineteen hours of a locked door.
build();
var S3 = beginService();
var from = null, to = null;
for(var m2=0; m2<1440; m2++){ if(!isOpenAt(Math.floor(m2/60))) continue; if(from===null) from=m2; to=m2+1; }
S3.m = from;
while(S3.m < to) runMinutes(S3, S3.m, Math.min(to, S3.m + 3));
var skipped = fingerprint(finishService(S3));

console.log("ONE SEEDED NIGHT, RUN FOUR WAYS");
check("a minute at a time matches the whole day", stepped === whole);
check("ragged slices match too", ragged === whole);
check("and skipping the closed hours matches", skipped === whole);

if(stepped !== whole || ragged !== whole || skipped !== whole){
  console.log("");
  console.log("  whole   " + whole);
  console.log("  stepped " + stepped);
  console.log("  ragged  " + ragged);
  console.log("  skipped " + skipped);
}

// The clock's own arithmetic: the open window is what gets watched, and at a game minute per real
// second that is how long the player actually sits there.
build();
var span = { from: from, to: to };
console.log("");
console.log("WHAT THE PLAYER SITS THROUGH");
console.log("  open " + Math.floor(span.from/60) + ":00 to " + Math.floor(span.to/60) + ":00" +
            "  =  " + (span.to - span.from) + " game minutes");
[1,3,6,12].forEach(function(sp){
  console.log("    at " + sp + "x: " + ((span.to-span.from)/sp/60).toFixed(1) + " real minutes of watching");
});
console.log("  (the other " + (1440 - (span.to - span.from)) + " minutes are a locked door and are skipped)");

console.log("");
console.log(fails === 0 ? "ALL CHECKS PASSED" : fails + " CHECK(S) FAILED");
