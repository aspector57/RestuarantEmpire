# Simulation ↔ room interface, version 1.0

The rules decide what happens. A screen asks through **`SIM`** (`web/core/sim.js`) and draws. Everything on `SIM` is stable: the first
number of `SIM.version` changes if something is removed or changes meaning, the second when something is added. Anything not on `SIM`
(`G`, `LIVE`, the functions in the reference below) may change without notice.

Proof: `tools/probe-room.js` is a renderer without pictures that uses only `SIM`, on five floor plans. If it passes and the room is wrong, the fault is in the drawing.

## Load

Classic scripts in one shared scope, in the order of `SIM.files`:
`rules, difficulty, backgrounds, books, rival, guests, memories, shifts, events, scenes, openings, people, lead, quiet, calendar, brand, career, franchise, projects, firsts, streets, years, story, tutorial, tutorial_steps, chapter_lessons, chapter_heir, chapter_heir_work, chapter_chef, chapter_entrepreneur, schedule, inherited, advisor, floor, markets, sim`.
They need no page and no renderer. Two of your top-level names may not match ours: check with `node` or load both and look for "already declared".

## Everything there is

| Call | Gives |
|---|---|
| `SIM.start({street, concept, chef, seed, name, chefName, launch, difficulty, background, guided})` | A new game. All optional. With a `background` it is a career: the restaurant comes with it |
| `SIM.backgrounds()` · `SIM.difficulties()` | What can be chosen, as the menu shows it. A background can be started when `ready`; `edge` is its advantage in words, `cash` and `cooking` what it starts with |
| `SIM.story()` | The conversation, people waiting and the one aim of a career; `null` in a sandbox game. [`story-handoff.md`](story-handoff.md) |
| `SIM.company()` | Day, season, cash, worth, `difficulty`, `firsts` (small wins so far), restaurants, the desk, careers, project, streets, loan, franchises, `news` (something to read), `live`, `closed` |
| `SIM.restaurant(i)` | One restaurant: `machines[{id, station, index, model, plates, condition, broken}]`, `cooks[]`, `servers[]`, `staff[]`, `menu[]`, `hours`, `seats`, `floorPlan`, `floorProblems`, `forecast` (tonight, this weekday), `small` (cheap things to buy, and which are owned) |
| `SIM.catalog()` | What can be bought or chosen here at today's prices: `machines`, `furniture`, `suppliers`, `hours`, `concepts`, `streets`, `extend{area, cost, can, most}` |
| `SIM.applicants()` | Who wants a job: `{id, name, role, wage, claimed}`. `claimed` is what the CV says |
| `SIM.visit(i)` | Go and look at another restaurant. A night in progress stays where it is |
| `SIM.open()` | Opens the doors. The room, or `null` if there are no hours tonight |
| `SIM.tick(realMs, speed)` | Call it every frame. Speed 0 is paused, 1 is a game minute a second. Any frame rate gives the same night |
| `SIM.step(toMinute)` | The same by the clock instead. Both give `{night, minute, events[], stopped, done}` |
| `SIM.room()` | **The room right now**, enough to draw it from nothing. `null` between nights |
| `SIM.eventsAfter(key)` | Everything since an event you have already drawn |
| `SIM.close()` | Skips to closing and banks the night: `{events[], day, report}` |
| `SIM.skip(days)` | Days nobody watches. Stops early if something needs the player |
| `SIM.situations()` · `SIM.answer(uid, index)` | What is waiting for an answer, and answering it |
| `SIM.advice()` | What the Advisor would mention here, at most five: `{id, when:"now" or "later", head, body, teach, leave, options[{id, label, effect, but, cost, sure}]}`. Take one with `do("takeAdvice", {id, option})`, or say no with `do("declineAdvice", {id})` |
| `SIM.do(action, args, key)` | Everything else the player can do. `SIM.actions` lists them |
| `SIM.memories()` · `SIM.quiet()` | The scrapbook, `{empty, pages[{title, restaurant, day, guest, lines[]}]}` · the last small thing seen in the room tonight that asks for nothing: `{say, table}` or `null` |
| `SIM.calendar()` | Read only. `{day, year, season, seasonDay, next, dates[{day, days, kind, title, say, site}]}`: every date the rules already know |
| `SIM.logo()` | The picture the player brought for their sign, or `null` |
| `SIM.save()` · `SIM.load(save)` | Any time, also in the middle of a night |

What each really returns: [`interface-examples.json`](interface-examples.json).

All of it is plain data, copied: change it and nothing happens to the game. `answer` and `do` return `{ok, why, cash}`; show `why` as it is.

```js
SIM.start({ street:"suburban-high-street", concept:"neighborhood-standard", seed });
SIM.do("setFloorPlan", { plan });
draw(SIM.open());
function frame(ms){                                  // ms since the last frame
  const r = SIM.tick(ms, speed);
  for(const e of r.events) animate(e);               // e.key is unique: skip one you have seen
  if(r.stopped) ask(r.stopped);                      // speed 0 until SIM.answer(r.stopped.uid, i)
  if(r.done){ const end = SIM.close(); end.events.forEach(animate); showReport(end.report); }
}
```

**Losing your place.** An interrupted animation, a hidden tab, a different restaurant, a loaded save: throw the room away and draw `SIM.room()`,
then carry on with the events after `room.lastEvent`. `room()` holds `{night, day, minute, opens, closes, site, lastEvent, waiting,
parties[{party, size, guest, known, occasion, stage, since, mood, why, tables, server, plates[{plate, dish, state, station, unit, machine, cook, since, ready}], drinks}],
tables[{id, party}], tonight{covers, takings, walkouts, turnedAway}, situations[]}`. `stage`: arriving, seated, waiting, eating. A plate is cooking, ready, served or wasted.

**Guests keep their looks.** `arrived` carries `look{key, body}`: draw the person from `key` (never from `name`, which the player can change) and they look the same on every visit. `body` is `woman`, `man` or null.
A rename during service sends `renamed{party, name}`.

**Nothing twice.** An answer counts once; the second returns `ok:false`. Give `do` a `key` for each click (any string) and a repeat returns
the first result with `repeat:true`. Never add up money from events: `company().cash` is the money.

**Actions** (`site` in the arguments picks a restaurant other than the one being looked at):
`buyMachine{model}` `sellMachine{id}` `repairAll` `buySeats{kind}` (ten at a time) `extend` `hire{id}` `letGo{id}` `putOnMenu{dish}` `takeOffMenu{dish}`
`setPrice{dish, price}` `setHours{name}` `setSupplier{id}` `setFloorPlan{plan}` `rename{name}` `renameGuest{party or id, name}` `setPolicy{id, index}` `setPrefs{pause, hand, advice}`
`takeAdvice{id, option, sure}` (without `sure`, an option that has one returns the question as `why`) `declineAdvice{id}` `setAmbition{id}` (a career, or null) `buyTouch{id}` `setDifficulty{id}` (`relaxed`, `standard`, `realistic`)
`openRestaurant{street, concept}` `sellRestaurant{id}`. The last two, `setFloorPlan`, `setHours` and `sellMachine` are refused while the doors are open.
Franchising, the rival, marketing and projects are not on `SIM` yet: see the reference.

## What to draw for a situation

The same for all of them: a marker at `tables`, `staff`, `unit` or `place`; `cue` while it is open; the chosen `choices[i].cue` afterwards, then
`house_event_decided`. If nobody answers by `expires` the staff do `safe`.

| | Arrives as | Where | While open | Afterwards |
|---|---|---|---|---|
| Birthday | `arrived` with `occasion:"birthday"`, then `birthday-table` | `tables` | `whisper_to_server` | `carry_cake` or `staff_sing`; `celebrate` |
| Angry customer | `mood` upset or angry, then `unhappy-table` | `tables` | `angry_customer` | `apologize` or `serve_dessert`; they stay until `party_left` |
| Broken oven | `restaurant().machines[].broken`, or `cold-oven` | `unit{station, index}` | `equipment_smoking` | `engineer_arrives`; `broken` is cleared |
| Staff falling out | `feud`, with two `staff` | `staff` | `staff_argue` | one may leave the floor: not in `servers` any more |
| Food blogger | `photograph_food`, then `blogger` | `tables` | `photograph_food` | the post comes days later, as a new situation |
| A regular | `arrived` with `known.regular` | the door | `greet_staff` | `known.id` is the same person every visit |
| A plate | `cook_started`, `plate_ready`, `plate_served` | `machine`, pass, `tables` | `cook` stands at `machine` | `guest_walked_out` instead if they gave up |
| A booking | a `booked` situation with nothing to choose | the door | `escort_to_table` | `result.seated` lists the parties that sat down |

## Floor plan

```js
setFloorPlan({ version:1, width:9, depth:9,
  entrance:[4,8], pass:[4,2],
  tables:  [{ id:"t1", at:[0,4], seats:2 }],
  stations:[{ id:"oven-1", station:"oven", at:[0,0] }],
  blocked: [],
  walls: { "3,5,left":"solid", "4,5,left":"door" } });   // → { ok, problems[] }
```

- `at` is `[x, z]` in tiles from 0.
- `walls` (optional) stand on the lines between tiles: `"x,z,back"` is the line toward `z-1`, `"x,z,left"` the line toward `x-1`.
  `door` and `arch` let people through; every other kind (`solid`, `glass`, `half`) stops them. Tables with a wall between them
  cannot be pushed together. Outside walls are not listed. The 3D room also keeps `look`, `decor`, `kitchen`, `kind`, `rotation`
  here; the rules ignore those.
- Station ids: `oven`, `grill`, `saute`, `garde-manger`, `bar`, `cold-storage`, `dry-storage`.
- `starterFloorPlan()` returns a valid plan of what is owned. `setFloorPlan(null)` removes it.
- A plan cannot exceed owned seats or equipment. Selling seats takes tables out of service.
- A party takes the smallest free table that fits, else free tables that touch (no diagonals).
  **Two-seat tables set apart cannot seat three or more.**
- Walking: 4 tiles a game minute at skill 0.5, around furniture. Server: door→table adds to when
  the order is taken, pass→table to when food arrives. Cook: cold→station→pass beyond 8 tiles
  adds to each plate.
- Without a plan, nothing changes from the plain game.

## Events

Each has `key` (unique), `t` (minute of the day), `type`, `party`; delivered in order once `t` is reached.

| type | also has |
|---|---|
| `arrived` | `size`, `guest` (archetype), `name`, `profile`, sometimes `known`, `occasion` |
| `turned_away` | `reason`: price, no_table, menu, wait |
| `seated` | `size`, `tables` (ids, or null), `server` |
| `ordered` | `dishes[]`, `server`, sometimes `regular` (a regular's name) |
| `mood` | `mood`, `why` |
| `action` | `action`: check_watch, celebrate, take_notes, complain, wave, greet_staff (`guest`, `staff`), photograph_food (`dish`) |
| `cook_started` | `plate`, `dish`, `station`, `unit`, `machine`, `cook` |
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

Everybody has a `name`, also on a first visit, and a stranger who comes back keeps it. `profile` is for a card:
`{ sort, job, visits, favorite (dish name), diet, server (name), next ({days, kind} or null) }`.

Three couples are in every guest book: `jess-aaron`, `mitch-patty` and `zach-caroline` (`FAMILY` in
`web/core/guests.js`). They always come as two, are never lost, and do nothing for reputation, staff morale
or any goal that counts regulars. `people.bin` has a look for each of them.

`guestBook()` returns everyone remembered at the current restaurant, for a list or a profile
card: the `known` fields plus `kind`, `size`, `favorite` (dish id), `budget`, `patience`, `taste`,
last `mood` and `why`, `expected` (days until due), `occasion` (`{days, kind}`) and `history`
(`{day, mood, dish, why, occasion}`, newest first).

Ignore event types, moods and actions you do not know.

`server` and `cook` are staff ids; `machine` is the machine's id and `unit` its place among that station's machines, from 0.
They say who to animate and do not affect results. A table stays taken until `table_free`,
even if its party left early.

## The owner and the sign

`SIM.company().owner` is `null` or `{person, skin, hair, shirt, apron, build}`; `SIM.restaurant(i).brand` is `null` or `{mark, colors:[main, paper, accent], cook:{cut, color}, server:{cut, color}, menu}`.
`do("setOwner", {look, name})`, `do("setBrand", {brand, name})`, `do("setLogo", {picture})`, never during a service. Ids and colors only; the one picture is a logo of at most 60,000 letters, kept once however many
restaurants use it. A restaurant without a design wears the first one's. No rule reads any of it. Rules: `web/core/brand.js`, `tools/probe-brand.js`.

## Saving

`SIM.save()` returns plain JSON, `SIM.load(save)` gives `{ok, why, notes[], room}`. It works in the middle of a night, with a question open, food cooking and
a delivery on its way, and the night then ends exactly as it would have (`tools/probe-saves.js`).

- `save.v` is the version (2). An older save is brought up to date one step at a time by `MIGRATIONS` in `floor.js`; real ones from November and December are in `tools/old-saves/`.
- A save from a newer game, or a damaged one, is refused with a reason and changes nothing. A dish or supplier the game no longer has is dropped and named in `notes`.
- A night that cannot be read starts again from opening time. The rest of the save is kept.

## Known limits

- The forecast is about 10% high on average, 20-35% for a one-cook kitchen, and low when the cold store is very far away.
- Servers queueing behind each other is not modeled; floor staff still cap covers.
- Ordering and table clearing take no time of their own.

# Reference: behind `SIM`

Use these only for what `SIM` does not cover yet.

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
- `franchiseBook()` has it all as plain data: `pace, managers, openings, watched (0-1), office (0-1, what head office takes of your share), profitable, closed, last, worth, terms, appeal,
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
