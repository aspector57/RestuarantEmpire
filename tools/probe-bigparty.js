/* A party taken mid-service has to actually eat: seats used, plates cooked, money paid.

       python3 tools/headless.py tools/probe-bigparty.js                                        */
let fails = 0;
const check = (label, ok, detail) => { if(!ok) fails++; print("  " + (ok ? "PASS  " : "FAIL  ") + label + "  " + (detail || "")); };
function take(choice){
  chosenChef = "cook"; chosenName = ""; chosenHouse = ""; LAUNCH_SPEND = 0;
  start(SITES.find(s => s.id === "suburban-high-street"));
  const S = beginService(); S.m = 19*60;
  const act = eventById("bigparty").choices(S, { free:4, size:10 }).find(a => a.label.startsWith(choice));
  onNight(S, () => act.run());
  return S;
}
const all = take("Squeeze"), some = take("Take four"), none = take("Turn them away");
check("all ten are seated", all.seatsBusy.length === 10, "seats " + all.seatsBusy.length);
check("all ten order", all.d.covers + all.d.walkouts === 10, all.d.covers + " paid, " + all.d.walkouts + " walked");
check("and pay", all.d.revenue > 0, "$" + Math.round(all.d.revenue));
check("as many as fit means four", some.seatsBusy.length === 4 && some.d.covers + some.d.walkouts === 4);
check("turned away means nobody", none.seatsBusy.length === 0 && none.d.covers === 0);
print(fails ? "\n" + fails + " FAILED" : "\nTHE PARTY IS REAL.");
