// The people who work here: character, learning, bonds, managers, leaving and coming back as a rival.
let fails = 0;
function check(name, ok, got){ print(`  ${ok ? "PASS" : "FAIL"}  ${name}  ${got ?? ""}`); if(!ok) fails++; }
function open(seed, site){
  chosenChef = "cook"; LAUNCH_SPEND = 0; G = newGame(SITES[site ?? 2], seed); fitOutOpening(CONCEPTS[0]); G.cash = 60000;
}
const hire = (role, skill, trait) => { const p = makeStaff(role, skill); if(trait) p.trait = trait; (role === "cook" ? G.cooks : G.servers).push(p); return p; };
const run = n => { for(let i = 0; i < n; i++){ G.interrupt = null; for(const p of staffWithOffers()) p.offer = null; advance(1, false); } };

open(3);
const p = hire("cook", 0.4);
check("everyone but you has a character", traitOf(p) && !traitOf(G.cooks[0]), traitOf(p));
check("and it does not change", traitOf(p) === traitOf(JSON.parse(JSON.stringify(p))));
check("you have to get to know them", staffBook().find(x => x.id === p.id).character === null);
run(20);
check("and then you do", staffBook().find(x => x.id === p.id).character !== null);

const grew = (style, trait) => { open(5); G.style = style; const c = hire("cook", 0.4, trait); c.potential = 0.8; run(120); return c.skill - 0.4; };
const plain = grew("even", "steady"), taught = grew("teaching", "steady"), keen = grew("even", "ambitious");
check("people get better by cooking", plain > 0.05, plain.toFixed(3));
check("faster if you teach them", taught > plain * 1.4, taught.toFixed(3));
check("and faster if they want it", keen > plain * 1.3, keen.toFixed(3));

const spoilt = style => { let n = 0; for(let s = 1; s <= 5; s++){ open(s * 7); G.style = style; hire("cook", 0.35, "steady").potential = 0.35; run(60); n += G.metrics.reduce((a, m) => a + (m.remakes || 0), 0); } return n; };
const strict = spoilt("exacting"), slack = spoilt("warm");
check("an exacting kitchen spoils fewer plates", strict < slack, `${strict} against ${slack}`);
open(5); const w = hire("cook", 0.5, "steady");
const at = style => { G.style = style; return moraleTarget(w); };
check("and is a harder place to work", at("exacting") < at("even"), `${at("exacting").toFixed(2)} against ${at("even").toFixed(2)}`);

open(8); const a = hire("cook", 0.6, "steady"), b = hire("server", 0.6, "loyal");
const before = moraleTarget(a); G.bonds = [{ a:a.id, b:b.id, kind:"feud", since:0 }];
check("a feud wears on them", moraleTarget(a) < before);
G.bonds[0].kind = "friends"; b.morale = 0.9; letGo(a);
check("a friend leaving is felt", b.morale < 0.75 && b.restless && !G.bonds.length, b.morale.toFixed(2));

open(9); const m = hire("server", 0.6, "loyal"); G.managerId = m.id; setPrefs({ pause:"all" }); let asked = 0;
for(let d = 0; d < 40; d++){ if(!openNight()) break;
  while(LIVE.S.m < LIVE.endM){ const x = stepNight(LIVE.S.m + 10).decision; if(x && x.routine) asked++; } closeNight(); }
check("a manager takes the routine questions", asked === 0, asked);

open(10); const c = hire("cook", 0.7, "hothead"); c.since = G.day - 200; c.morale = 0.3;
G.cooks.pop(); lostToRival(c);
check("a good cook who leaves unhappy becomes your rival", G.rival && G.rival.name === c.name && G.rival.type === "undercutter" && G.rival.regard < 0);
check("and the news has their name", G.log.some(x => x.text.includes(c.name) && x.text.includes("used to cook for you")));

open(11); hire("cook", 0.5); run(50); G.style = "warm"; G.bonds = [{ a:G.cooks[1].id, b:G.servers[0].id, kind:"friends", since:1 }];
const saved = JSON.parse(JSON.stringify(saveState())), book = JSON.stringify(staffBook()); loadState(saved);
check("all of it survives a save", JSON.stringify(staffBook()) === book && G.style === "warm");
delete saved.sites[0].bonds; delete saved.sites[0].style; loadState(saved); run(5);
check("and older saves still run", Number.isFinite(G.cash) && G.style === "even");
print(fails ? `${fails} CHECKS FAILED` : "ALL CHECKS PASSED");
