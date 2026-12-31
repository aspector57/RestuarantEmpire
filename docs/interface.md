# Simulation ↔ room interface

Check `handoff.md` first: what Claude changed and where to doubt it.

The rules decide what happens. The room supplies a floor plan and draws events.

## Load and start

Load everything in `web/core/` in the order `web/pass.html` does (classic scripts, shared global scope):
`rules`, `books`, `rival`, `guests`, `shifts`, `events`, `scenes`, `openings`, `people`, `career`, `franchise`, `projects`, `floor`.

```js
chosenChef = "cook"; LAUNCH_SPEND = 0;
G = newGame(SITES.find(s => s.id === "suburban-high-street"), seed);
fitOutOpening(CONCEPTS.find(c => c.id === "neighborhood-standard"));
page.changed = () => redraw();          // optional hooks: changed, autosave, goTo
```

## Floor plan

```js
setFloorPlan({ version:1, width:9, depth:9,
  entrance:[4,8], pass:[4,2],
  tables:  [{ id:"t1", at:[0,4], seats:2 }],
  stations:[{ id:"oven-1", station:"oven", at:[0,0] }],
  blocked: [] });                        // → { ok, problems[] }
```

- `at` is `[x, z]` in tiles from 0.
- Station ids: `oven`, `grill`, `saute`, `garde-manger`, `bar`, `cold-storage`, `dry-storage`.
- `starterFloorPlan()` returns a valid plan of what is owned. `setFloorPlan(null)` removes it.
- A plan cannot exceed owned seats or equipment. Selling seats takes tables out of service.
- A party takes the smallest free table that fits, else free tables that touch (no diagonals).
  **Two-seat tables set apart cannot seat three or more.**
- Walking: 4 tiles a game minute at skill 0.5, around furniture. Server: door→table adds to when
  the order is taken, pass→table to when food arrives. Cook: cold→station→pass beyond 8 tiles
  adds to each plate.
- Without a plan, nothing changes from the plain game.

## A night

```js
const night = openNight();               // null if closed
const step = stepNight(night.S.m + 1);   // { minute, events[], decision, done }
situations();                             // everything waiting for an answer: draw these, see "Situations"
if(step.decision) step.decision.acts[i].fn();   // rare: the clock has stopped for this one
const end = closeNight();                // { events[], day }  — banks the day
```

`closeNight()` at any point skips to closing. `advance(1, false)` runs a day unwatched.
The same seed, plan and choices give the same results however the night is watched.

## Events

Each has `t` (minute of the day), `type`, `party`; delivered in order once `t` is reached.

| type | also has |
|---|---|
| `arrived` | `size`, `guest` (archetype), sometimes `known`, `occasion` |
| `turned_away` | `reason`: price, no_table, menu, wait |
| `seated` | `size`, `tables` (ids, or null), `server` |
| `ordered` | `dishes[]`, `server`, sometimes `regular` (a regular's name) |
| `mood` | `mood`, `why` |
| `action` | `action`: check_watch, celebrate, take_notes, complain, wave, greet_staff (`guest`, `staff`), photograph_food (`dish`) |
| `cook_started` | `plate`, `dish`, `station`, `unit`, `cook` |
| `plate_ready` | `plate`, `dish`, `station`, `cook` |
| `plate_served` | `plate`, `dish`, `server` |
| `plate_remade`, `plate_comped` | `plate`, `dish` |
| `drink_served` | `dish`, `server` |
| `guest_walked_out` | `plate`, `dish`, `cooked` |
| `paid` | `amount` |
| `party_left` | |
| `table_free` | `tables` |

## Guests

Every party gets `mood` events, and some get `action` events. Events for one party can share a
minute; take them in list order.

| `mood` | when |
|---|---|
| `hopeful`, `festive`, `romantic`, `businesslike`, `watchful` | on arrival, by occasion |
| `impatient` | has waited 60% of their patience |
| `delighted`, `content`, `disappointed`, `upset` | how the meal went |
| `angry` | left without being fed |
| `disappointed` | turned away (`why` is the reason) |

`why` is a short sentence in the guest's words, or null (`"wait"` on `impatient`).

| `action` | when |
|---|---|
| `greet` | a known guest arrives |
| `check_watch` | with `impatient` |
| `celebrate` | a birthday or anniversary, served |
| `take_notes` | the food critic, served |
| `complain`, `wave` | leaving upset, or delighted |

`known` is `{ id, name, visits, loyalty (0–1), regular }`. `occasion` is `birthday`,
`anniversary`, `date_night`, `business_dinner` or `critic`. The player is not told who the critic
is before the review, so do not label them on screen.

`guestBook()` returns everyone remembered at the current restaurant, for a list or a profile
card: the `known` fields plus `kind`, `size`, `favorite` (dish id), `budget`, `patience`, `taste`,
last `mood` and `why`, `expected` (days until due), `occasion` (`{days, kind}`) and `history`
(`{day, mood, dish, why, occasion}`, newest first).

Ignore event types, moods and actions you do not know.

`server` and `cook` index `G.servers` / `G.cooks`; `unit` counts that station's units from 0.
They say who to animate and do not affect results. A table stays taken until `table_free`,
even if its party left early.

## Saving

`saveState()` returns a JSON-safe object, floor plan included; `loadState(obj)` restores it.
Save between nights, not during one.

## Known limits

- The forecast counts tables too small for a party and walking, but not walkouts they cause.
- Servers queueing behind each other is not modeled; floor staff still cap covers.
- Ordering and table clearing take no time of their own.

## For the room side

- `tools/build-room.py` inlines only script names without a `/`, so it needs to handle
  `../core/…` for `Dinner3D.html`.
- Check a new plan with `floorProblems(plan)`; build on `G`'s owned seats and equipment rather
  than a separate budget.
- Seats bought are not placed automatically: add them to the plan and call `setFloorPlan` again.

## Situations

`core/events.js`, then `core/scenes.js`, `core/openings.js` (all after `shifts.js`, before `people.js`).
Real examples of each kind: [`situation-examples.json`](situation-examples.json).

Something is only raised about a table, plate, person or machine that is there. Four categories:

| `category` | What it is | What the room does |
|---|---|---|
| ambient | `action` and `mood` events. No answer | Animate it, nothing on screen |
| info | A `house_event` with one outcome (a booking arrives, a review is out) | Animate it, one line in the feed |
| interactive | Stays open 10-25 minutes, then the staff settle it. **The clock keeps running** | A marker over the table or person; click to open |
| critical | `step.decision` is set and the clock waits | Show it at once |

- `situations()` returns everything open now, in the room and on the desk, at every restaurant, as plain data:
  `uid, id, category, priority (1-3), state, area, site, restaurant, title, body, why, party, tables[], guest{id,name}, server, staff[],
  unit{station,index}, dish, place, mood, cue, day, opened, expires, until, routine, safe, choices[], result`.
- `choices[]`: `index, label, hint, cost, affordable, cue`. Answer with `answerSituation(uid, index)`; it returns what
  happened as a sentence, or null if it is too late.
- `expires` is a minute of tonight. `until` is a day: it is on the desk, and may be answered between nights.
- `place`: table, door, phone, pass, kitchen, station, street, room, office. `cue` on the situation is what is happening;
  `cue` on a choice is what to play once it is chosen (carry_cake, apologize, engineer_arrives, escort_to_table...). Unknown cues: do nothing.
- Events: `house_event` carries the same fields plus `asked`; `house_event_decided {uid, id, state, choice, auto, result}`.
  `state`: resolved, waiting (moved to the desk) or cancelled (that person left). `result`: `{by: you | order | manager | nobody,
  choice, label, cue, said, cash, standing, word, seated: [party ids]}`. `server` is whoever has that table; `staff` is who it is about.
- `step.decision` is the same thing with `acts[{label, hint, fn}]`. Only critical ones, and the first question of a new game.
- `setPolicy(id, index | null)`: a standing order for a `routine` one. `prefs()` / `setPrefs({pause, hand})`: `pause` is critical,
  all or never; `hand` is `{guests, kitchen, supplies, staff, money}`, areas a manager settles alone.
- `G.threads` is the diary: `{uid, id, due, data, state, must, until}`. `G.diary` is how each entry ended. Do not edit either.
- `G.lastNight.events[{uid, id, title, choice, said, by}]` and `dayReport()` are for the end of the day.
- `RECENT_OPENINGS`: ids the last few new games opened with. Keep it between games (see `rememberOpening` in `pass.html`)
  and a player who starts again sees something new. `openingSeen()` gives this game's.
- `S.parties[]` is everybody seated tonight: `party, size, kind, who, server, tables, at, foodAt, until, plates[{dish, at, price}], bill, seen`.

## Staff as people

`core/people.js`. `staffBook()` returns everyone at the current restaurant: `{id, name, role, you, skill, wage,
morale, trait, character, says, days, manager, restless, ownDish, bonds[{kind, id, name}]}`.

- `trait` is ambitious, steady, talented, mentor, hothead or loyal; `null` for you and for anybody here under
  14 days. `bonds[].kind` is `friends` or `feud`. Worth showing: who stands near whom, who does not look at whom.
- `setStyle(id)` sets how you run the room (`STYLES`: even, exacting, teaching, warm); `G.style` reads it.
- `letGo(person)` fires somebody. Use it rather than editing `G.cooks` / `G.servers`: friends react.
- `G.managerId` is the manager. With one, `routine` events are answered with their `safe` choice.
- `staffBook()[].story` is up to ten things that happened to them here, oldest first: their first day, a raise, a feud.
- A former cook can return as the rival: `G.rival.former`.

## Career and the group

`core/career.js`. Company-wide, so not tied to the active restaurant.

- `careerBook()` returns six paths: `{id, name, goal, now, money, unit, reached[titles], next{title, need, gives},
  share (0-1), finished}`. New steps also appear in `dayReport().moments`.
- Legend is one restaurant done superbly: 25 faithful regulars, 20 visits each, standing 90. Its last step needs no second site.
- A competition opens by winning the one before it, or by stars. `compUnlocked(c)`.
- `openSite(site, concept?)` opens a different kind of restaurant; check `canOpenSite(site, concept?)`.
- `takeOver(site, concept, price, name, standing)` adds a trading but unloved restaurant.

## Franchises

`core/franchise.js`. Other people's restaurants, in other towns. **No room to draw**: they belong on a map or a desk.

- `franchiseBar()` is why not yet, or `null`. `startFranchising()` costs $50,000.
- `franchiseBook()` has it all as plain data: `pace, managers, openings, watched (0-1), profitable, closed, last, worth, terms, appeal,
  months[], units[], applicants[], towns[]`.
- `units[]`: `id, town, region, operator, yours, since, ends, open, months[], total{sales, profit, paidToYou}, profitable, quality,
  meetsStandard, reputation, mood, cash, owes, terms, concept, buyBack`. `quality` is as last seen, `null` if nobody has looked.
- `applicants[]`: `id, name, town, capital, strength, checked, asks, until, traits`. `traits` only once checked.
- `towns[]`: `name, region, people, income, rent, rivals, visitors, wages, likes, open, left`. Enough for a map.
- Actions: `signFranchise(id, giveWhatTheyAsk)`, `checkReferences(id)`, `turnAway(id)`, `inspectUnit(id)`, `buyBack(id)`,
  `setManagers(n)`, `setPace(id)`, `setTerm(name, index)`. A returned string is a refusal to show as it is.
- Trouble with one arrives as a `franchise-trouble` situation, on the desk, with `data.unitId`.

## Projects

`core/projects.js`, load after `career.js`. One three-week aim for the whole company, belonging to one restaurant.

- `projectOffers()` -> `[{id, name, says, target, helps, habit}]`, empty while one is running. `startProject(id)`, `dropProject()`.
- `projectBook()` -> `null` or `{id, name, says, got, need, left, share, line, tonight, loud, helps, habit}` for the current restaurant.
- `habitBook()` -> `[{id, name, known, habit}]`, what past successes left behind. `dayReport().project` is tonight's line, or null.
- House events: `project-next` (up to two offers and "nothing"), `project-stakes`, `project-tempt`. They use the ordinary
  decision object. Read `safe` from it, not from the event definition: here it depends on how many offers there are.
- Site fields: `project`, `projectsTried`, `projectNews`, `habits`. Older saves load without them.

## The years after the first

`core/streets.js` then `core/years.js`; load both after `projects.js` and before `floor.js`.

- `streetBook()` -> `[{site, where, id, name, yours, state, days, told, says}]`, newest first. `state` is `coming`, `changing`, `settled` or
  `over`; `days` counts down to it and goes negative after. `id` is one of `offices-leave, apartments, magazine, station, food-hall, hard-times,
  dug-up`: cranes, empty windows, a new station outside.
- `passing(hour, site)` is how many people walk by at that hour. Use it, not `site.traffic[hour]`, which no longer changes.
- `yearsBook()` -> `[{name, says}]`: what lasts (your building, a dish named after a regular, who runs it without you). `G.owned` on a site means the building is yours.
- **Long stories** arrive as ordinary situations: `place:"office"`, `until` a day, `choices[]`. Answer with `answerSituation(uid, i)`.
  `eventById(id).story` is true for them. What comes of one, months later, stops a skip as `G.interrupt` with `kind:"story"`,
  `{id, title, body, why}` and nothing to choose.
- The Ten, each year's ten best restaurants: `G.story.ten` is `[{day, place, site, list}]`: `place` is null if you were left off, above 10 if you missed it.
- Site fields: `pulls, owned, fixedShare, shareAdd, named, grower`. Saves gain `streets`, `story`. Older saves load.

## Late hours

- A restaurant open past midnight has a day with a closed gap in it (for example 00:00-02:00, then 18:00-24:00).
  `stepNight` jumps over the gap, so `minute` can move by hours in one call. Clear the room when it does.

## Wear

- `unitCondition(unit)` runs 1 to 0.15; `unit.down` means broken and working at half pace. Good things to show:
  a worn or stopped oven. `wornOut()` is the worst machine and what could replace it.
- Room comfort now fades over three years, not six. New save field `wear: 2`; a save without it keeps the
  condition it had.

## The Advisor's buttons

`advise()` returns suggestions, most urgent first: `{id, title, body, ...one of}` `buy, upgrade, seats, extend, repairAll, refurbish, needsWage + role,
reprice, cardAt, campaign, stopCampaign, hours, keep, repay, enter`, and new: `addDish` (`putOnCard(id)`), `restock` (`restockNow()`),
`acts[{label, fn, sure}]`. When `sure` is there, ask it before calling `fn`.

## Money

Load `core/books.js` after `rules.js`. `bankIt(kind, amount)` is the only thing that moves cash; kinds are in
`BOOK`. `reconcile().off` is always 0. Four figures, kept apart: `G.cash`; `incomeStatement().profit` (a month of
trading at the active restaurant, or null); `restaurantValue(i)` (fit-out plus goodwill); `groupWorth()`.
`moneyReport()` returns all of it as plain data.

## Rent and tax

- `rentNow()` is this month's rent: the lease, or `rentShare()` of sales if that is more (15% in the center, 13% business and nightlife, 10% suburban).
- `taxOwed()` is what would be due today, `taxDay()` the day it is collected, `G.tax.paid` the total so far.
- New save fields: company `tax: {base, paid}`, per restaurant `taxedTo`. Both may be missing in older saves.
