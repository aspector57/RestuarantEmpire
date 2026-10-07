/*
 * DOES WRECKING YOUR REPUTATION COST ANYTHING YET?
 *
 * The defect, measured on Aaron's own save: he switched to the cheapest stock in the game while
 * still advertising his ingredients, drove his standing from 78 to 14, watched walk-ins fall from
 * 183 a night to 86 -- and made $71 A DAY MORE. He could only seat 44 either way, so the whole
 * punishment landed on people already being turned away at the door.
 *
 * Reputation only ever bought AWARENESS: how many people had heard of you. Worthless once demand
 * runs at four times capacity. `ARCHETYPES.fame` makes it buy something that still matters when
 * you are full -- WHO walks in.
 *
 * Everything below is one restaurant at four reputations. Seats, brigade, kitchen, card, prices,
 * hours, supplier and seed are identical; standing is the only thing that moves. If the game is
 * right, covers should barely budge and the money should.
 *
 *     python3 tools/headless.py tools/probe-namepull.js
 */
function pad(s,n){ s=String(s); while(s.length<n) s+=" "; return s; }
var sub = SITES.filter(function(s){return s.id==="suburban-high-street";})[0];

function hisPlace(standing){
  G = newGame(sub, 0x4a95a6e2);
  G.cash = 200000; G.seats = 16;
  G.fittings=[{id:"t",name:"T",seats:16,comfort:1.0}]; G.seatSpend=320; G.floorArea=900;
  G.chefIsYou = true;
  G.cooks=[{id:"c0",name:"You",role:"cook",wage:0,skill:0.55,claim:0.55,potential:0.7}];
  G.servers=[{id:"s0",name:"S",role:"server",wage:16,skill:0.6,claim:0.6,potential:0.7}];
  var oven = EQUIPMENT.filter(function(e){return e.id==="oven-secondhand";})[0];
  var gm   = EQUIPMENT.filter(function(e){return e.station==="garde-manger";})[0];
  var grill= EQUIPMENT.filter(function(e){return e.station==="grill";}).sort(function(a,b){return a.cost-b.cost;})[0];
  G.stations["oven"] = [
    {id:oven.id,speed:oven.speed,foot:oven.foot,capacity:0,holds:oven.holds},
    {id:oven.id,speed:oven.speed,foot:oven.foot,capacity:0,holds:oven.holds}];
  G.stations["garde-manger"] = [{id:gm.id,speed:gm.speed,foot:gm.foot,capacity:0,holds:gm.holds}];
  // A grill this time, so the sea bass is actually on sale -- the $35 dish is the whole point of
  // asking whether a better crowd is worth more, and without it every row sells the same pizza.
  G.stations["grill"] = [{id:grill.id,speed:grill.speed,foot:grill.foot,capacity:0,holds:grill.holds}];
  // A FRIDGE BIG ENOUGH FOR THE WHOLE CARD, or this measures a three-dish restaurant.
  // At capacity 3000 the first three dishes filled the cold store and `orderStock("sea-bass", 900)`
  // silently stocked ZERO -- so the $35 dish never sold in any row, and the question being asked
  // here ("is a better crowd worth more?") had no expensive dish to be worth more ON. A fourth
  // instance of the fixture-measures-the-wrong-thing mistake, and a real bug in its own right:
  // a dish whose ingredients will not fit drops off the menu as silently as one with no station.
  G.stations["cold-storage"] = [{id:"c",speed:1,foot:90,capacity:30000}];
  G.stations["dry-storage"]  = [{id:"d",speed:1,foot:34,capacity:40000}];
  G.windows = [{from:18,to:23}];
  G.rep.standing = standing; G.rep.meals = 30000; G.rep.awareness = 1;
  G.rep.word = 30000;
  G.onMenu = new Set(["margherita","house-focaccia","caprese-salad","sea-bass"]);
  RECIPES.forEach(function(r){ if(!G.onMenu.has(r.id)) return; for(var k in r.ing) orderStock(k,900); });
}

// Standing drifts towards what the restaurant deserves, which would erase the thing being
// measured over sixty days. Pinning it each day keeps reputation the independent variable.
function run(standing, days){
  var start = G.cash, sold = {};
  for(var i=0;i<days;i++){
    G.rep.standing = standing;
    runDay(); G.day++;
    if(G.day%30===0) billTheMonth();
  }
  var m = G.metrics.slice(-days);
  var avg = function(f){ return m.reduce(function(a,x){return a+f(x);},0)/m.length; };
  return {
    covers: avg(function(x){return x.covers;}),
    revenue: avg(function(x){return x.revenue;}),
    perCover: avg(function(x){return x.revenue;})/Math.max(0.01,avg(function(x){return x.covers;})),
    profit: avg(function(x){return x.profit;}),
    balkPrice: avg(function(x){return x.balkPrice;}),
    noTable: avg(function(x){return x.noTable;}),
    sat: avg(function(x){return x.sat;}),
    cashPerDay: (G.cash-start)/days
  };
}

// WHO actually walked in, counted rather than assumed. pickWhoWalksIn is the thing being changed,
// so the mix is the mechanism and the money is only its consequence.
function mixAt(standing){
  var tally = {}, n = 4000;
  G.rep.standing = standing;
  var pool = likelyAt("dinner", sub.id);
  for(var i=0;i<n;i++){
    var a = pickWhoWalksIn(pool);
    tally[a] = (tally[a]||0)+1;
  }
  return tally;
}

var rows = [0.14, 0.50, 0.78, 0.95];
var out = [];
rows.forEach(function(s){ hisPlace(s); out.push({ s:s, r:run(s,60), mix:mixAt(s) }); });

// AT DEFAULT PRICES THE WHOLE PRICE MODEL IS INERT, which the first run of this hid completely.
// `wouldConsider` returns 1 outright when the card sits at or below its designed position, and
// `priceAppeal` is ~1 when a dish is near the card average -- so `sens` multiplies into nothing and
// tying it to the name changed nothing. Zero balks on every row was the tell. Aaron's save was at
// 1.42x, which is where a guest's willingness to pay is actually load-bearing, so the sweep has to
// be run there too or it measures a mechanism that is switched off.
function repriceTo(mult){
  RECIPES.forEach(function(r){ if(G.onMenu.has(r.id)) G.prices[r.id] = r.base*mult; });
}
function dishShare(days){
  var m = G.metrics.slice(-days), total = 0;
  m.forEach(function(x){ total += x.covers; });
  return { bass: (G.sold["sea-bass"]||0), total: total };
}
var priced = [];
[1.00, 1.42].forEach(function(mult){
  rows.forEach(function(s){
    hisPlace(s); repriceTo(mult);
    var r = run(s, 60);
    priced.push({ mult:mult, s:s, r:r, bass:(G.sold["sea-bass"]||0),
                  allSold:Object.keys(G.sold).reduce(function(a,k){return a+G.sold[k];},0) });
  });
});

console.log("WHO WALKS IN, by reputation (4,000 arrivals each, dinner, same street)");
var pool0 = Object.keys(out[0].mix).concat(Object.keys(out[3].mix))
                 .filter(function(v,i,a){return a.indexOf(v)===i;});
console.log("  " + pad("standing",11) + pool0.map(function(a){return pad(ARCHETYPES[a].label,17);}).join(""));
out.forEach(function(o){
  var total = pool0.reduce(function(a,k){return a+(o.mix[k]||0);},0);
  console.log("  " + pad(Math.round(o.s*100)+"/100",11) +
    pool0.map(function(k){ return pad(Math.round((o.mix[k]||0)/total*100)+"%",17); }).join(""));
});

console.log("");
console.log("WHAT THAT IS WORTH (60 days each, only standing differs)");
console.log("  " + pad("standing",11)+pad("covers",9)+pad("per cover",12)+pad("revenue",11)+
            pad("profit/day",13)+pad("balked",9)+pad("turned away",13)+"satisfaction");
out.forEach(function(o){
  var r = o.r;
  console.log("  " + pad(Math.round(o.s*100)+"/100",11) + pad(r.covers.toFixed(1),9) +
    pad("$"+r.perCover.toFixed(2),12) + pad("$"+r.revenue.toFixed(0),11) +
    pad("$"+r.profit.toFixed(0),13) + pad(r.balkPrice.toFixed(1),9) +
    pad(r.noTable.toFixed(0),13) + r.sat.toFixed(3));
});

console.log("");
console.log("AND AGAIN AT THE PRICES HE WAS ACTUALLY CHARGING");
console.log("  " + pad("card",9)+pad("standing",11)+pad("covers",9)+pad("per cover",12)+
            pad("profit/day",13)+pad("balked",9)+pad("sea bass",11)+"satisfaction");
priced.forEach(function(p){
  console.log("  " + pad(p.mult.toFixed(2)+"x",9) + pad(Math.round(p.s*100)+"/100",11) +
    pad(p.r.covers.toFixed(1),9) + pad("$"+p.r.perCover.toFixed(2),12) +
    pad("$"+p.r.profit.toFixed(0),13) + pad(p.r.balkPrice.toFixed(1),9) +
    pad(Math.round(p.bass/Math.max(1,p.allSold)*100)+"% of plates",11) + p.r.sat.toFixed(3));
});

var hi = priced.filter(function(p){return p.mult===1.42;});
console.log("");
console.log("AT 1.42x, REPUTATION IS WORTH:");
console.log("  profit/day   $" + hi[0].r.profit.toFixed(0) + " at 14/100  ->  $" +
            hi[3].r.profit.toFixed(0) + " at 95/100   (" +
            ((hi[3].r.profit/Math.max(1,hi[0].r.profit)-1)*100).toFixed(0) + "% more)");
console.log("  balked       " + hi[0].r.balkPrice.toFixed(1) + "/night at 14/100  ->  " +
            hi[3].r.balkPrice.toFixed(1) + "/night at 95/100");

// ------------------------------------------------------------------ THE TEST HE ACTUALLY RAN
// Everything above pins standing, which proves the mechanism but not the case. This runs his
// decision: switch to the cheapest stock in the game while still advertising your ingredients,
// and let the reputation fall where it falls. On the old build that earned +$71 a day.
console.log("");
console.log("HIS ACTUAL SABOTAGE: budget stock, still claiming the ingredients, 1.42x card");
console.log("  standing moves on its own -- nothing is pinned");
function sabotage(doIt, days){
  hisPlace(0.78);
  repriceTo(1.42);
  G.campaign = { claim:"ingredients", channel:"local" };
  if(doIt) G.supplier = "budget-wholesale";
  var start = G.cash;
  // REPLACING SOMEBODY WHO QUIT IS NOT A STRATEGY, IT IS OPENING THE DOORS -- and the first run of
  // this comparison had the CONTROL on 0.0 covers for its final month, because its server walked
  // and nobody hired. That is the trap already written down at the top of probe-canyoulose.js, read
  // at the start of this session and walked into regardless. Fifth instance. Backfilling at market
  // wage keeps the supplier the only thing that differs between the two rows.
  for(var i=0;i<days;i++){
    runDay(); G.day++;
    if(G.day%30===0){
      billTheMonth();
      while(G.servers.length < 1)
        G.servers.push({ id:"s"+G.servers.length+"r", name:"S", role:"server",
                         wage: HIRE.serverFloor + 0.6*HIRE.serverPremium,
                         skill:0.6, claim:0.6, potential:0.7 });
    }
  }
  var m = G.metrics.slice(-30);
  var avg = function(f){ return m.reduce(function(a,x){return a+f(x);},0)/m.length; };
  return { profit: avg(function(x){return x.profit;}), food: avg(function(x){return x.food;}),
           covers: avg(function(x){return x.covers;}), perCover: avg(function(x){return x.revenue;})/avg(function(x){return x.covers;}),
           standing: G.rep.standing, sat: avg(function(x){return x.sat;}),
           cashPerDay: (G.cash-start)/days };
}
var ctl = sabotage(false, 365), sab = sabotage(true, 365);
console.log("  " + pad("",22)+pad("standing",11)+pad("covers",9)+pad("per cover",12)+
            pad("food/day",11)+pad("profit/day",13)+"kept/day");
console.log("  " + pad("good stock",22) + pad(Math.round(ctl.standing*100)+"/100",11) +
  pad(ctl.covers.toFixed(1),9) + pad("$"+ctl.perCover.toFixed(2),12) + pad("$"+ctl.food.toFixed(0),11) +
  pad("$"+ctl.profit.toFixed(0),13) + "$"+ctl.cashPerDay.toFixed(0));
console.log("  " + pad("budget stock + the lie",22) + pad(Math.round(sab.standing*100)+"/100",11) +
  pad(sab.covers.toFixed(1),9) + pad("$"+sab.perCover.toFixed(2),12) + pad("$"+sab.food.toFixed(0),11) +
  pad("$"+sab.profit.toFixed(0),13) + "$"+sab.cashPerDay.toFixed(0));
console.log("");
console.log("  the lie is now worth $" + (sab.cashPerDay-ctl.cashPerDay).toFixed(0) + "/day " +
  "(it used to be +$71)");
console.log(sab.cashPerDay < ctl.cashPerDay
  ? "  FIXED: wrecking your name to save on food now loses money."
  : "  STILL BROKEN: the cheap-and-dishonest route still pays.");

var worst = out[0].r, best = out[3].r;
console.log("");
console.log("THE VERDICT (standing pinned, default prices)");
console.log("  covers barely move:      " + worst.covers.toFixed(1) + " at 14/100 against " +
            best.covers.toFixed(1) + " at 95/100  (" +
            (Math.abs(best.covers-worst.covers)/worst.covers*100).toFixed(0) + "% apart)");
console.log("  the money does:          $" + worst.profit.toFixed(0) + "/day against $" +
            best.profit.toFixed(0) + "/day  (" +
            ((best.profit/Math.max(1,worst.profit) - 1)*100).toFixed(0) + "% more)");
console.log("  per cover:               $" + worst.perCover.toFixed(2) + " against $" + best.perCover.toFixed(2));
console.log("");
console.log(best.profit > worst.profit * 1.15
  ? "  A ruined name now costs real money on the same number of covers."
  : "  STILL BROKEN: reputation does not pay for itself at a fixed number of covers.");
