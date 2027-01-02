// Concatenate after the core scripts and fixture. This uses no page, storage or DOM shim.
function recordService(usePlan) {
  if (!SIM.load(fixture.save).ok) throw Error("Load failed");
  const quote = SIM.marketQuote({code:"2-2-1", offer:"ask", concept:"coffee-counter"});
  const deal = SIM.do("signProperty", quote, "demo");
  if (!deal.ok) throw Error(deal.why);
  // The starter template is an internal fixture helper, not a public SIM method.
  if (usePlan) {
    const floor = SIM.do("setFloorPlan", {plan:starterFloorPlan()});
    if (!floor.ok) throw Error(floor.why);
  }
  SIM.open();
  for (let i=0; i<180; i++) {
    const step = SIM.step(SIM.room().minute + 5);
    if (step.stopped) {
      const choice = step.stopped.choices.find(c=>c.affordable);
      const reply = SIM.answer(step.stopped.uid, choice.index);
      if (!reply.ok) throw Error(reply.why);
    }
    if (step.done) break;
    if (i===179) throw Error("Service stalled");
  }
  const ev = SIM.eventsAfter(0);
  ev.push(...SIM.close().events);
  const before = SIM.company();
  if (!SIM.load(JSON.parse(JSON.stringify(SIM.save()))).ok ||
      SIM.company().cash !== before.cash || SIM.company().restaurants.length !== 2)
    throw Error("Save round-trip failed");
  return {ev};
}
(typeof print === "function" ? print : console.log)(JSON.stringify(recordService(withFloor)));
