// What the Advisor promises, against the same restaurant without it. TWINS restaurants, each run twice from the same saved day.
let bad = 0; const check = (what, ok, detail) => { if(!ok) bad++; print(`${ok ? "ok  " : "FAIL"} ${what}${detail === undefined ? "" : "  (" + detail + ")"}`); };
const PLACES = ["suburban-high-street", "city-center", "nightlife-quarter", "business-district"], N = 4, START_AT = typeof PART === "undefined" ? 0 : PART * 4;
const nights = n => { for(let i = 0; i < n; i++){ G.interrupt = null; while(!G.cooks.length) G.cooks.push(makeStaff("cook", 0.5)); while(!G.servers.length) G.servers.push(makeStaff("server", 0.5)); advance(1, false); } };
const earned = () => trailingMonthlyProfit(), rows = {};
for(let i = START_AT; i < START_AT + N; i++) for(const day of [25, 80]){
  chosenChef = "cook"; LAUNCH_SPEND = 0; G = newGame(SITES.find(s => s.id === PLACES[i % 4]), 500 + i); fitOutOpening(CONCEPTS[1 + (i % 3)]); if(day > 30) G.windows = HOUR_PRESETS[1].w;
  nights(day); const saved = saveState(); nights(35); const without = earned();
  loadState(saved); const offers = counsel(true).filter(a => a.options).flatMap(a => a.options.filter(o => o.month != null).map(o => a.id + "/" + o.id));
  for(const key of offers){ loadState(saved); const [about, id] = [key.slice(0, key.indexOf("/")), key.slice(key.indexOf("/") + 1)], o = counsel(true).find(a => a.id === about).options.find(o => o.id === id); if(!o) continue;
    o.act(); nights(35); const kind = id.replace(/machine-[a-z0-9-]+/, "machine"); (rows[kind] = rows[kind] || []).push([o.month, Math.round(earned() - without)]); }
}
let promised = 0, came = 0, right = 0, all = 0;
for(const k in rows){ const p = rows[k].reduce((a, r) => a + r[0], 0), c = rows[k].reduce((a, r) => a + r[1], 0); promised += p; came += c; for(const r of rows[k]){ all++; if(r[1] > 0) right++; } print(`     ${k.padEnd(22)} ${rows[k].length} times: promised ${Math.round(p / rows[k].length)}, came to ${Math.round(c / rows[k].length)} a month   ${JSON.stringify(rows[k])}`); }
check("what it promises comes true, near enough", came > promised * 0.5 && came < promised * 2, `${Math.round(came / promised * 100)}% of ${promised}`);
// Four parts of about ten each: all together it is about four times in five.
check("taking it is usually better than not", right >= all * 0.6, `${right} of ${all}`);
// One voice, and it listens. (Once is enough: only the first part does this.)
if(START_AT === 0){
  const CAP = ["kitchen", "brigade", "floorstaff", "room", "roomtight", "walkouts", "grow", "capacity"];
  let twice = 0, most = 0, dead = 0, dull = 0, days = 0;
  for(const [i, street] of PLACES.entries()){
    chosenChef = "cook"; G = newGame(SITES.find(s => s.id === street), 40 + i); fitOutOpening(CONCEPTS[i]);
    for(let w = 0; w < 26; w++){ nights(7); const c = counsel(); days++; most = Math.max(most, c.length); if(c.filter(a => CAP.includes(a.id)).length > 1) twice++;
      for(const a of c) for(const b of adviceButtons(a)) if(b.cost > G.cash) dead++; if(!c.length) dull++; }
  }
  check("being too busy is one piece of advice, never several", !twice); check("never more than five things", most <= ADVICE.now + ADVICE.later, most); check("nothing is offered that cannot be paid for", !dead, dead);
  G = newGame(SITES[0], 9); fitOutOpening(CONCEPTS[1]); for(let w = 0; w < 60 && !counsel().some(a => a.id === "capacity" && a.options.length > 1); w++) nights(7);
  const has = id => counsel().some(a => a.id === id); check("it has something to say about a full restaurant", has("capacity"));
  const cash = JSON.stringify(saveState()); counsel(); counsel(true); check("being asked changes nothing", JSON.stringify(saveState()) === cash);
  const c = counsel().find(a => a.id === "capacity"); check("more than one way to fix it, each with what it costs you", c.options.length > 1 && c.options.every(o => o.but && o.effect), c.options.map(o => o.label).join("; "));
  declineAdvice("capacity"); check("told no, it drops it", !has("capacity")); const kept = saveState(); loadState(kept); check("and still does after loading", !has("capacity"));
  G.day += 31; check("a month on, it may ask again", has("capacity")); declineAdvice("capacity"); G.day += 31; check("told no twice, it waits twice as long", !has("capacity")); G.day += 40; check("then once more", has("capacity"));
  setAdviceLevel("brief"); check("headlines only: no lessons, three at most", counsel().length <= 3 && counsel().every(a => !a.teach)); setAdviceLevel("off"); { const left = counsel().map(a => a.id); check("off leaves only what would close the place", left.every(id => ["shut", "runway", "empty", "loan", "repairs", "losing"].includes(id) && MUST_SAY.has(id)), left.join(" ") || "silent"); }
  G.cooks = []; const d = counsel(); check("unless the restaurant cannot open", d.some(a => a.id === "shut"), d.map(a => a.id).join()); G.cooks = [makeStaff("cook", 0.5)]; setAdviceLevel("guide");
  setAmbition("chef"); check("a chef is not told to open another", !has("expand")); check("and hears what is next on their own path", counsel(true).some(a => a.id === "ambition"));
}
print(bad ? `${bad} FAILED` : "ALL CHECKS PASS");
