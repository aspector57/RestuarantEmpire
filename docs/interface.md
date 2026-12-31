# Simulation ↔ room interface

Check `handoff.md` first: what Claude changed and where to doubt it.

The rules decide what happens. The room supplies a floor plan and draws events.

## Load and start

Load everything in `web/core/` in the order `web/pass.html` does (classic scripts, shared global scope):
`rules`, `books`, `rival`, `guests`, `shifts`, `events`, `people`, `career`, `projects`, `floor`.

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
if(step.decision) step.decision.acts[i].fn();   // { title, body, why, acts:[{label, fn}] }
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
| `action` | `action` |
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

## House events

`core/events.js` (load after `shifts.js`). A night raises up to two decisions.

- Events: `house_event {id, title, choices[], asked}` then `house_event_decided {id, choice, auto}`.
- `stepNight()` returns `decision` with `event:true`, `kind` (the id), `title`, `body`, `why`,
  `acts[{label, hint, fn}]`, `safe`, `routine`. Call `fn()` to answer. Stepping on without answering takes
  the standing order, else `safe`. The clock does not pass the minute until then.
- `setPolicy(id, choiceIndex | null)` sets a standing order for `routine` events.
- `G.lastNight {day, events[{id,title,choice,said,auto}], guests[], covers, lost}` is for an end-of-day view.
- `dayReport()` returns `{day, covers, takings, why, decisions[], moments[], tomorrow[]}`, all ready to show.
- Ids: opening-friends, off-menu, blogger, birthday-table, wrong-plate, recipe-idea, supplier-deal,
  short-delivery, cold-oven, booking, proposal, late-table, festival, raise, rival-launch, holiday-parties
  (winter), warm-week (summer), for-sale; from staff: feud, own-dish, no-show, manager, better-way; follow-ups friends-return,
  asked-again, post, bad-review, trial-result, booked, festival-day, raise-due.
- From loyal guests (data has `pid`): regular-catering, catering-day, regular-party, regular-friend.
- `guestBook()` entries also carry `persona, sort, job, diet, generosity, server, moments[{day, what}]`.

## Staff as people

`core/people.js`. `staffBook()` returns everyone at the current restaurant: `{id, name, role, you, skill, wage,
morale, trait, character, says, days, manager, restless, ownDish, bonds[{kind, id, name}]}`.

- `trait` is ambitious, steady, talented, mentor, hothead or loyal; `null` for you and for anybody here under
  14 days. `bonds[].kind` is `friends` or `feud`. Worth showing: who stands near whom, who does not look at whom.
- `setStyle(id)` sets how you run the room (`STYLES`: even, exacting, teaching, warm); `G.style` reads it.
- `letGo(person)` fires somebody. Use it rather than editing `G.cooks` / `G.servers`: friends react.
- `G.managerId` is the manager. With one, `routine` events are answered with their `safe` choice.
- A former cook can return as the rival: `G.rival.former`.

## Career and the group

`core/career.js`. Company-wide, so not tied to the active restaurant.

- `careerBook()` returns six paths: `{id, name, goal, now, money, unit, reached[titles], next{title, need, gives},
  share (0-1), finished}`. New steps also appear in `dayReport().moments`.
- `openSite(site, concept?)` opens a different kind of restaurant; check `canOpenSite(site, concept?)`.
- `takeOver(site, concept, price, name, standing)` adds a trading but unloved restaurant.
- Franchises: `franchiseBar()` (why not yet, or `null`), `startFranchising(pace)`, `setPace(id | "stop")`,
  `G.franchise {units[{id, town, quality, since}], closed, last}`. They have no room to draw.

## Projects

`core/projects.js`, load after `career.js`. One three-week aim for the whole company, belonging to one restaurant.

- `projectOffers()` -> `[{id, name, says, target, helps, habit}]`, empty while one is running. `startProject(id)`, `dropProject()`.
- `projectBook()` -> `null` or `{id, name, says, got, need, left, share, line, tonight, loud, helps, habit}` for the current restaurant.
- `habitBook()` -> `[{id, name, known, habit}]`, what past successes left behind. `dayReport().project` is tonight's line, or null.
- House events: `project-next` (up to two offers and "nothing"), `project-stakes`, `project-tempt`. They use the ordinary
  decision object. Read `safe` from it, not from the event definition: here it depends on how many offers there are.
- Site fields: `project`, `projectsTried`, `projectNews`, `habits`. Older saves load without them.

## Late hours

- A restaurant open past midnight has a day with a closed gap in it (for example 00:00-02:00, then 18:00-24:00).
  `stepNight` jumps over the gap, so `minute` can move by hours in one call. Clear the room when it does.

## Wear

- `unitCondition(unit)` runs 1 to 0.15; `unit.down` means broken and working at half pace. Good things to show:
  a worn or stopped oven. `wornOut()` is the worst machine and what could replace it.
- Room comfort now fades over three years, not six. New save field `wear: 2`; a save without it keeps the
  condition it had.

## Money

Load `core/books.js` after `rules.js`. `bankIt(kind, amount)` is the only thing that moves cash; kinds are in
`BOOK`. `reconcile().off` is always 0. Four figures, kept apart: `G.cash`; `incomeStatement().profit` (a month of
trading at the active restaurant, or null); `restaurantValue(i)` (fit-out plus goodwill); `groupWorth()`.
`moneyReport()` returns all of it as plain data.

## Rent and tax

- `rentNow()` is this month's rent: the lease, or `RENT_SHARE` of sales if that is more.
- `taxOwed()` is what would be due today, `taxDay()` the day it is collected, `G.tax.paid` the total so far.
- New save fields: company `tax: {base, paid}`, per restaurant `taxedTo`. Both may be missing in older saves.
