/* WHERE IS THE BEST PRICE? Every concept on every street: the first year's cash at each multiple
 * of the listed prices, beside the multiple the concept opens at. Staff who leave are put back. */
var DAYS = 360, SEEDS = [11, 12, 13, 14];
var AT = [0.9, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.8];

function year(site, concept, m, seed){
  chosenChef = "cook"; LAUNCH_SPEND = 0;
  G = newGame(site, seed);
  fitOutOpening(concept);
  G.cash = 200000;
  if(concept.card.some(function(id){ return RECIPES.filter(function(r){ return r.id === id; })[0].licence; })) G.licence = true;
  RECIPES.forEach(function(r){ if(G.onMenu.has(r.id)) G.prices[r.id] = Math.round(r.base*m*100)/100; });
  var cooks = G.cooks.slice(), servers = G.servers.slice(), start = G.cash, covers = 0;
  for(var d = 0; d < DAYS; d++){
    G.cooks = cooks.slice(); G.servers = servers.slice(); G.interrupt = null;
    advance(1, false);
    covers += G.metrics[G.metrics.length - 1].covers;
  }
  return { per: (G.cash - start)/DAYS, covers: covers/DAYS };
}

var only = typeof SITE_ONLY === "string" ? SITE_ONLY : null;
SITES.filter(function(s){ return !only || s.id === only; }).forEach(function(site){
  console.log(site.name.toUpperCase() + "   profit a day at " + AT.join("x  ") + "x");
  CONCEPTS.forEach(function(c){
    var row = AT.map(function(m){
      return SEEDS.reduce(function(a,s){ return a + year(site, c, m, s).per; }, 0) / SEEDS.length;
    });
    var best = row.indexOf(Math.max.apply(null, row));
    console.log("  " + (c.name + "                            ").slice(0,28) +
      row.map(function(v){ return ("       " + Math.round(v)).slice(-7); }).join("") +
      "   best " + AT[best] + "x, opens at " + c.pricePosition + "x");
  });
});
