/*
 * A party taken mid-service has to actually eat: seats used, plates cooked, money paid.
 *
 *     python3 tools/headless.py tools/probe-bigparty.js
 */
var sub = SITES.filter(function(s){return s.id==="suburban-high-street";})[0];
var fails = 0;
function check(label, cond, detail){
  if(!cond) fails++;
  console.log("  " + (cond ? "PASS  " : "FAIL  ") + label + "  " + (detail||""));
}
function take(choice){
  chosenChef="cook"; chosenName=""; chosenHouse=""; LAUNCH_SPEND=0;
  start(sub);
  var S = beginService();
  S.m = 19*60;
  LIVE = { S:S, feed:[] };
  var pop = POPS.filter(function(p){return p.id==="bigparty";})[0].build(S, {}, { free:4, size:10 });
  var a = pop.acts.filter(function(x){return x.label.indexOf(choice)===0;})[0];
  a.fn();
  LIVE = null;
  return S;
}
var all = take("Squeeze"), some = take("Take as many"), none = take("Turn them away");
check("all ten are seated", all.seatsBusy.length === 10, "seats " + all.seatsBusy.length);
check("all ten order", all.d.covers + all.d.walkouts === 10, all.d.covers + " paid, " + all.d.walkouts + " walked");
check("and pay", all.d.revenue > 0, "$" + Math.round(all.d.revenue));
check("as many as fit means four", some.seatsBusy.length === 4 && some.d.covers + some.d.walkouts === 4);
check("turned away means nobody", none.seatsBusy.length === 0 && none.d.covers === 0);
console.log(fails ? "\n" + fails + " FAILED" : "\nTHE PARTY IS REAL.");
