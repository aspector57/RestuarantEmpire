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

## Checking

`python3 -B tools/check-all.py` runs every probe (node, about ten minutes); `dotnet test` for the
engine and the drift guard. Run both before saying a change is done.

## Yours to do

- `tools/build-room.py` inlines only script names without `/`, so it cannot yet take `../core/`.
- Bought seats and equipment are not placed: add them to the plan and call `setFloorPlan`.

## The rival, all three stages

`web/core/rival.js` (design and results: `rival.md`). Check with `tools/probe-rival.js`, several
minutes, past a batch runner's time limit. Load it after `rules.js`.

- Moves: hello, borrow a cook, price cut, shared ordering, pitch bid, money trouble; one open at a
  time, each in `rivalMove()`, which feeds both the pop-up and the Advisor. `hireFromRival()` is the
  player's own move, in the rival card.
- Read a pitch's key money through `siteKey(site)`, not `site.key`: a lost bid raises it.
- `rivalOpen()` is false once they close or are bought out; `closed` can be day 0, so test `!= null`.
- A lent cook is out of `G.cooks`, in `G.rival.lent`, and still on the wage bill.
- All numbers are guesses. Worth doubting: the buyout puts a second site on your own street, which
  splits your own guests; and fighting does not pay in cash within two years.
- They arrive by day 180 even with no other competitor, so long games lose a little footfall that
  they did not before; older balance figures predate this.

## Regulars

`web/core/regulars.js`, check with `tools/probe-regulars.js`. Up to four per restaurant come for one
dish; if it goes, gets 20% dearer or gets worse twice running, they leave and standing drops.
`advance()` calls `regularsDay()`, so watched and skipped nights match. Load after `rules.js`.

- On a watched night the `ordered` event carries `regular` (their name), if you want to show them.
- Effects are small and unmeasured; whether they change what a player does is untested.

## Branches

A new restaurant now opens with your prices, supplier and cookable dishes, hours that suit its
street, and a paid head cook (it used to get a second unpaid "you" at list prices). Measured over
two years, 4 seeds: left at 12 seats it loses money on every street; built to 36 seats and two cooks
it roughly doubles cash on the nightlife strip and in the city, and still loses on your own street.
Older multi-restaurant figures are out of date.

## Fixed since

- Three concepts opened with a dish their kit could not cook (`tools/probe-kit.js`).
- Staff had no id, so the rival's covering cook leaving removed every cook. Fixed.
