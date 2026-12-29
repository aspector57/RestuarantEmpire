/*
 * WHY DOES THE FOOD TAKE TOO LONG ON A KITCHEN WITH HEADROOM?
 *
 * From Aaron's day-6064 save: binding on the ROOM at 11/hr against a pass rated 17/hr, and yet
 * "the food took too long" was the worst complaint on nearly every one of six hundred days.
 * A kitchen running at 65% should not be the thing guests notice.
 *
 * The first version of this fired ONE PLATE PER PARTY and found 0.7 minutes of queueing, which
 * would have cleared the kitchen of blame wrongly -- a party of four fires four plates onto the
 * same cook, and the fourth guest waits behind the other three. So this wraps the real
 * scoreSpeed during a real service and records what guests were actually judged on, rather than
 * measuring a reconstruction of the night.
 *
 *     python3 tools/headless.py tools/probe-waits.js
 */
function pad(s,n){ s=String(s); while(s.length<n) s+=" "; return s; }
var sub = SITES.filter(function(s){return s.id==="suburban-high-street";})[0];

// His restaurant: 16 seats, owner-chef at 2.8/5, oven x2 + garde-manger x1, dinner 18:00-23:00.
G = newGame(sub, 0x4a95a6e2);
G.cash = 200000; G.seats = 16;
G.fittings=[{id:"t",name:"T",seats:16,comfort:1.0}]; G.seatSpend=320; G.floorArea=900;
G.chefIsYou = true;
G.cooks=[{id:"c0",name:"You",role:"cook",wage:0,skill:0.55,claim:0.55,potential:0.7}];
G.servers=[{id:"s0",name:"S",role:"server",wage:16,skill:0.6,claim:0.6,potential:0.7}];
var oven = EQUIPMENT.filter(function(e){return e.station==="oven";})[0];
var gm   = EQUIPMENT.filter(function(e){return e.station==="garde-manger";})[0];
G.stations["oven"] = [
  {id:oven.id,speed:oven.speed,foot:oven.foot,capacity:0,holds:oven.holds},
  {id:oven.id,speed:oven.speed,foot:oven.foot,capacity:0,holds:oven.holds}];
G.stations["garde-manger"] = [{id:gm.id,speed:gm.speed,foot:gm.foot,capacity:0,holds:gm.holds}];
// Storage, or the pantry empties on day one and this measures an empty fridge, not the pass.
G.stations["cold-storage"] = [{id:"c",speed:1,foot:90,capacity:3000}];
G.stations["dry-storage"]  = [{id:"d",speed:1,foot:34,capacity:4000}];
G.windows = [{from:18,to:23}];
G.rep.standing = 0.78; G.rep.meals = 30000; G.rep.awareness = 1;
G.onMenu = new Set(["margherita","house-focaccia","caprese-salad","sea-bass"]);
RECIPES.forEach(function(r){ if(!G.onMenu.has(r.id)) return; for(var k in r.ing) orderStock(k,600); });

console.log("WHAT THE KITCHEN CAN ACTUALLY COOK");
console.log("  on the card:  " + Array.from(G.onMenu).join(", "));
console.log("  orderable:    " + menuFor("dinner").map(function(r){return r.id;}).join(", "));
RECIPES.forEach(function(r){
  if(!G.onMenu.has(r.id)) return;
  var units = stationUnits(r.station);
  console.log("    " + pad(r.id,18) + pad("station "+r.station,26) +
              (units>0 ? units+" unit(s)" : "NO UNIT -- on the card, priced, SILENTLY UNSELLABLE"));
});

console.log("");
console.log("PLATES ONE COOK CAN WORK AT ONCE");
console.log("  PLATES_PER_COOK = " + PLATES_PER_COOK + ", cook skill " + G.cooks[0].skill +
            "  ->  plateCapacity() = " + plateCapacity());

// --- wrap the real judge -----------------------------------------------------------------
var seen = [];
var realScoreSpeed = scoreSpeed;
scoreSpeed = function(wait, patience){
  var s = realScoreSpeed(wait, patience);
  seen.push({ wait: wait, patience: patience, score: s });
  return s;
};

for(var i=0;i<30;i++){ runDay(); G.day++; if(G.day%30===0) billTheMonth(); }

seen.sort(function(a,b){ return a.wait - b.wait; });
var q = function(p){ return seen[Math.min(seen.length-1, Math.floor(seen.length*p))]; };
var grumbled = seen.filter(function(x){ return x.score < GRUMBLE; });

console.log("");
console.log("EVERY WAIT THE GAME JUDGED, over 30 services (" + seen.length + " plates)");
console.log("  median   " + q(0.50).wait + " min      75th  " + q(0.75).wait +
            " min      90th  " + q(0.90).wait + " min      worst  " + seen[seen.length-1].wait + " min");
console.log("  grumbled on speed: " + grumbled.length + " of " + seen.length +
            " plates (" + Math.round(grumbled.length/seen.length*100) + "% scored under " + GRUMBLE + ")");

console.log("");
console.log("WHO GRUMBLES  (patience identifies the crowd the plate belonged to)");
console.log("  " + pad("crowd",16)+pad("patience",12)+pad("relaxed to",12)+pad("plates",9)+pad("grumbled",11)+"share");
Object.keys(ARCHETYPES).forEach(function(a){
  var A = ARCHETYPES[a];
  var mine = seen.filter(function(x){ return x.patience >= A.pl && x.patience <= A.ph; });
  if(!mine.length) return;
  var bad = mine.filter(function(x){ return x.score < GRUMBLE; });
  console.log("  " + pad(A.label,16) + pad(A.pl+"-"+A.ph+" min",12) +
              pad(((A.pl+A.ph)/2*COMFY_WAIT).toFixed(0)+" min",12) + pad(mine.length,9) +
              pad(bad.length,11) + Math.round(bad.length/mine.length*100) + "%");
});

// --- how much of the wait is the queue rather than the dish? -------------------------------
console.log("");
console.log("COOKING AGAINST QUEUEING");
var soloOven = Math.round(9*complexityLoad()/stationSpeed("oven"));
var soloGm   = Math.round(4*complexityLoad()/stationSpeed("garde-manger"));
console.log("  a margherita with nothing ahead of it:  " + soloOven + " min");
console.log("  a caprese with nothing ahead of it:     " + soloGm + " min");
console.log("  the median plate actually waited:       " + q(0.50).wait + " min");
console.log("  the 90th-percentile plate waited:       " + q(0.90).wait + " min");

console.log("");
console.log("THE SERVICE ITSELF (last 30 days)");
var m30 = G.metrics.slice(-30);
var avg = function(f){ return m30.reduce(function(a,x){return a+f(x);},0)/m30.length; };
console.log("  covers " + avg(function(x){return x.covers;}).toFixed(1) +
            "   revenue $" + avg(function(x){return x.revenue;}).toFixed(0) +
            "   per cover $" + (avg(function(x){return x.revenue;})/avg(function(x){return x.covers;})).toFixed(2) +
            "   turned away " + avg(function(x){return x.noTable;}).toFixed(0));
console.log("  satisfaction " + avg(function(x){return x.sat;}).toFixed(3) +
            "   peak occupancy " + avg(function(x){return x.lookedFull;}).toFixed(2));
// `complaints` on the metrics row is an OBJECT keyed by complaint code -- {code:{text,count}} --
// not an array and not a number. Reading it as either gives NaN or throws.
var tally = {};
m30.forEach(function(x){
  var c = x.complaints; if(!c) return;
  Object.keys(c).forEach(function(k){ tally[c[k].text] = (tally[c[k].text]||0) + c[k].count; });
});
console.log("  grumbles over the 30 days, most said first:");
Object.keys(tally).sort(function(a,b){return tally[b]-tally[a];}).forEach(function(k){
  console.log("    " + pad(tally[k],6) + k);
});
