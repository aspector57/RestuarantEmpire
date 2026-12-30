/* WHAT DOES THE BAR ADD? Each street, a small opening and a grown restaurant, with and without.
 * Staff who leave are put back, so the only difference between two rows is the bar. */
var DAYS = 180, SEEDS = [11, 12, 13, 14, 15, 16];
var DRINKS = ["house-wine", "draught-pint", "negroni"];

function trade(site, grown, bar, seed){
  chosenChef = "cook"; LAUNCH_SPEND = 0;
  G = newGame(site, seed);
  fitOutOpening(CONCEPTS.filter(function(c){ return c.id === "neighborhood-standard"; })[0]);
  G.cash = 200000;
  G.rep.meals = G.rep.word = REP.mealsToBecomeKnown;
  if(grown){
    for(var i = 0; i < 2; i++) buySeats(FURNITURE[0]);
    G.cooks.push({id:"c2",name:"C",role:"cook",wage:16,skill:0.5,claim:0.5,potential:0.5},
                 {id:"c3",name:"C",role:"cook",wage:16,skill:0.5,claim:0.5,potential:0.5});
    G.servers.push({id:"s2",name:"S",role:"server",wage:12,skill:0.5,claim:0.5,potential:0.5});
    buyEquip(EQUIPMENT.filter(function(e){ return e.id === "oven-hearth"; })[0]);
  }
  var spent = 0;
  if(bar){
    var was = G.cash;
    G.licence = true; G.cash -= LICENCE_FEE;
    buyEquip(EQUIPMENT.filter(function(e){ return e.id === "bar-speedrail"; })[0]);
    DRINKS.forEach(function(id){ G.onMenu.add(id); });
    spent = was - G.cash;
  }
  var cooks = G.cooks.slice(), servers = G.servers.slice();
  var start = G.cash, drinks = 0, covers = 0;
  for(var d = 0; d < DAYS; d++){
    G.cooks = cooks.slice(); G.servers = servers.slice(); G.interrupt = null;
    advance(1, false);
    var m = G.metrics[G.metrics.length - 1];
    covers += m.covers;
  }
  for(var k = 0; k < DRINKS.length; k++) drinks += (G.sold[DRINKS[k]] || 0) * (G.prices[DRINKS[k]] || 0);
  return { perDay: (G.cash - start)/DAYS, spent: spent, drinks: drinks/DAYS, covers: covers/DAYS };
}

function mean(site, grown, bar){
  var a = SEEDS.map(function(s){ return trade(site, grown, bar, s); });
  var out = {};
  Object.keys(a[0]).forEach(function(k){ out[k] = a.reduce(function(t,r){ return t + r[k]; }, 0)/a.length; });
  return out;
}

console.log("street                  size     no bar/day  with bar/day    adds   drink takings/day  pays back in");
SITES.forEach(function(site){
  [false, true].forEach(function(grown){
    var dry = mean(site, grown, false), wet = mean(site, grown, true);
    var adds = wet.perDay - dry.perDay;
    console.log((site.name + "                        ").slice(0,24) + (grown ? "grown  " : "opening") +
      "  $" + Math.round(dry.perDay) + "\t$" + Math.round(wet.perDay) + "\t$" + Math.round(adds) +
      "\t$" + Math.round(wet.drinks) + "\t" + (adds > 0 ? Math.round(wet.spent/adds) + " days" : "never"));
  });
});
