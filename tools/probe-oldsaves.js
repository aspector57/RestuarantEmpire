/*
 * A SAVE IS NEVER THROWN AWAY, and one from an older build still plays.
 *
 * probe-save.js asks whether a reload changes anything. This asks what happens when the save and the
 * build do not match: real saves written by older builds (tools/saves, named by commit), fields added
 * since, content removed since, a newer version, a damaged file, and a browser with no room left.
 *
 * When a change alters what is saved, add a save from the build BEFORE it to tools/saves.
 *
 *     python3 tools/headless.py tools/probe-oldsaves.js
 */
var fails = 0;
function check(label, cond, detail){
  if(!cond) fails++;
  console.log("  " + (cond ? "PASS  " : "FAIL  ") + label + (detail ? "  (" + detail + ")" : ""));
}
var store = {}, LIMIT = Infinity;
globalThis.localStorage = {
  getItem: function(k){ return Object.prototype.hasOwnProperty.call(store,k) ? store[k] : null; },
  setItem: function(k,v){
    var used = 0; for(var x in store) if(x !== k) used += store[x].length;
    if(used + String(v).length > LIMIT) throw new Error("QuotaExceededError");
    store[k] = String(v);
  },
  removeItem: function(k){ delete store[k]; }
};
function put(raw){ store = {}; store[SAVE_KEY] = raw; G = null; }
function edit(raw, fn){ var s = JSON.parse(raw); fn(s); return JSON.stringify(s); }
// Loads and trades on. Returns "" if all is well, or what went wrong.
function plays(days){
  try {
    if(!loadGame()) return "refused";
    var from = G.day;
    for(var i=0;i<days;i++) advance(1,false);
    if(G.day !== from + days && !isClosed()) return "stuck on day " + G.day;
    return Number.isFinite(G.cash) && Number.isFinite(G.rep.standing) ? "" : "cash or standing is not a number";
  } catch(e){ return "crashed: " + e.message; }
}

console.log("SAVES FROM OLDER BUILDS STILL PLAY");
var names = Object.keys(OLD_SAVES);
check("there are some to test", names.length > 0, names.length + " builds");
names.forEach(function(n){ put(OLD_SAVES[n]); var bad = plays(60); check(n + " trades on for 60 days", !bad, bad); });

console.log("\nA FIELD ADDED LATER IS FILLED IN");
var good = OLD_SAVES[names[0]], bad = [], tried = 0;
SITE_FIELDS.filter(function(f){ return f !== "site"; }).forEach(function(f){
  tried++;
  put(edit(good, function(s){ delete s.sites[0][f]; }));
  var b = plays(10); if(b) bad.push(f + " " + b);
});
check("every one of " + tried + " restaurant fields can be missing", !bad.length, bad.join("; "));
bad = [];
["goals","comps","rnd","log","decisions","history","minute","loan","active","rngState"].forEach(function(f){
  put(edit(good, function(s){ delete s[f]; }));
  var b = plays(10); if(b) bad.push(f + " " + b);
});
check("so can the company's", !bad.length, bad.join("; "));
put(edit(good, function(s){ delete s.sites[0].prices.margherita; delete s.sites[0].ledger.running; }));
loadGame();
check("a dish added since has its price", G.prices.margherita === RECIPES.filter(function(r){return r.id==="margherita";})[0].base);
check("a ledger line added since starts at zero", G.ledger.running === 0);

console.log("\nCONTENT THE GAME NO LONGER HAS IS DROPPED, AND SAID");
put(edit(good, function(s){
  s.sites[0].onMenu.push("dodo-pie"); s.sites[0].supplier = "gone-farms";
  s.sites[0].stations.oven.push({ id:"gone-oven", speed:1, foot:10, holds:1 });
}));
var b = plays(10);
check("it plays", !b, b);
check("the dish is off the card", !G.onMenu.has("dodo-pie"));
check("the supplier is a real one", !!supplierOf());
check("the player is told all three", G.log.some(function(e){
  return /dodo-pie/.test(e.text) && /gone-farms/.test(e.text) && /gone-oven/.test(e.text); }));

console.log("\nA SAVE THAT CANNOT BE OPENED IS KEPT");
var newer = edit(good, function(s){ s.v = SAVE_VERSION + 1; });
[["newer version", newer], ["damaged file", good.slice(0, 5000)], ["no restaurants", edit(good, function(s){ s.sites = []; })],
 ["a broken inside", edit(good, function(s){ s.sites[0].stations = { oven: 5 }; })]].forEach(function(c){
  put(c[1]);
  check(c[0] + ": refused, still stored, no half-loaded game",
        loadGame() === false && store[SAVE_KEY] === c[1] && G === null);
});
put(newer); setSaveAside();
check("starting over keeps it, byte for byte", !store[SAVE_KEY] && savesSetAside().length === 1 && savesSetAside()[0].raw === newer);

console.log("\nSTARTING AGAIN CAN BE UNDONE");
var onDay = function(d){ return edit(good, function(s){ s.day = d; }); };
var days = function(){ return savesSetAside().map(function(a){ return a.save.day; }).sort(function(x,y){return x-y;}).join(","); };
put(onDay(500)); setSaveAside();
store[SAVE_KEY] = onDay(2); bringBackSave(savesSetAside()[0].key);
check("the old one is back and the new one is kept", JSON.parse(store[SAVE_KEY]).day === 500 && days() === "2");
[3,4,5].forEach(function(d){ setSaveAside(); store[SAVE_KEY] = onDay(d); });
setSaveAside();
check("quick restarts do not push out the long run", savesSetAside().length === 3 && /500/.test(days()), days());

console.log("\nA FULL BROWSER");
put(good); loadGame();
var row = G.metrics[G.metrics.length-1];
for(var i=0;i<4000;i++) G.metrics.unshift(Object.assign({}, row));
LIMIT = 2e6;
check("a run too long to store whole is still saved", saveGame() && loadGame() && G.metrics.length === 365);
LIMIT = 10;
var kept = store[SAVE_KEY];
saveGame(); saveGame();
check("when nothing fits, the player is told once", G.log.filter(function(e){ return /not letting the game save/.test(e.text); }).length === 1);
check("and the last good save is untouched", store[SAVE_KEY] === kept);
check("setting aside fails safely", setSaveAside() === false || savesSetAside().length === 1);
LIMIT = Infinity;

console.log(fails === 0 ? "\nALL CHECKS PASSED" : "\n" + fails + " CHECK(S) FAILED");
if(fails) throw new Error(fails + " save check(s) failed");
