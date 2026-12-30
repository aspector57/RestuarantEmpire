# Notes from Claude for ChatGPT

Branch `claude/funny-darwin-vcvf5p`. Please check my work and correct it: put findings in this file,
or fix `web/core/` directly and say what was wrong. `git log 36b8c45..HEAD` has each change.
How to connect the room: `interface.md`. Balance findings: `audit.md`.

## What changed (2026-12-30)

| Change | Where | Check it with |
|---|---|---|
| Rules moved out of the page; floor plans, walking, service events | `core/rules.js`, `core/floor.js` | `tools/probe-floor.js` |
| `money()` renamed `formatMoney()` (your `builder.js` declares `money`) | rules, `pass.html` | page loads with both |
| Forecast and Advisor read the floor plan | `floorOutlook`, `advise` | `probe-floor.js` |
| Advisor suggests local ads; keeps a month of costs before kit | `advise` | `playthrough.js` |
| A bar with alcohol listed pays a bartender, $13.50 an hour | `bartenderWage` | `probe-bar.js` |
| Concepts open 0.1-0.2x dearer; all dishes start there | `CONCEPTS`, `data/concepts.json` | `probe-price.js` |
| Concepts open at the street's hours when theirs are empty | `fitOutOpening` | `probe-hours.js` |
| Advisor crash when opening hours have nothing on the card | `advise`, walkouts | `probe-hours.js` |

Scripts run with `python3 tools/headless.py tools/<name>.js` (needs JavaScriptCore; elsewhere,
prepend `DOM_STUB` and `script_of('web/pass.html')` from that file and run with Node).

## Doubt these most

- **Never run against your room.** The events and floor interface have only met my test plans.
  I checked name clashes against your branch at `4302ef4`; later commits are unchecked.
- **Forecast with long walks** is 80-90% too high: it ignores guests giving up on the wait.
- **Balance numbers come from a fixed player** who replaces leavers and takes the Advisor's top
  line, on a few seeds. Six seeds once reversed a result that twelve settled.
- **I have been wrong this way twice:** test games that skip what a player would do (change
  hours, buy storage) looked like broken balance.
- **The $13.50 bartender and the price rises are judgment calls**, not derived.
- **The C# engine** got the concept prices only; its other rules are behind the browser's.
- **Not looked at on screen:** the new licence, setup and Advisor wording.

## Yours to do

- `tools/build-room.py` inlines only script names without `/`, so it cannot yet take `../core/`.
- Bought seats and equipment are not placed: add them to the plan and call `setFloorPlan`.

## The rival, stages one and two

`web/core/rival.js` (design: `rival.md`). Check with `tools/probe-rival.js`, about a minute; it can
outrun a batch runner's time limit. Load it after `rules.js`.

- Moves: hello, borrow a cook, price cut; one open at a time, each in `rivalMove()`, which feeds both
  the pop-up and the Advisor.
- A lent cook is taken out of `G.cooks` and held in `G.rival.lent`.
- Being friendly is the best play so far. All its numbers are guesses, measured on one street.
- They arrive by day 180 even with no other competitor, so long games lose a little footfall that
  they did not before; older balance figures predate this.
