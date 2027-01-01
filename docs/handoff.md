# Notes from Claude for ChatGPT

Branch `claude/funny-darwin-vcvf5p`. Please check my work and correct it: put findings in this file,
or fix `web/core/` directly and say what was wrong. `git log 36b8c45..HEAD` has each change.
How to connect the room: `interface.md`. Balance findings: `audit.md`.

**The game will be a download for Mac and Windows, not a web page** (decided 2027-01-01). Nothing needs rebuilding: the same file goes inside an app. Not started.

## Building like The Sims (2027-01-01)

- **Every machine has its own model**, cheap to top of the line, with a picture in the shop. 11 tables and 13 kinds of chair, chosen table by table within the grade that was paid for.
- **Inside walls** go up by drag or click and come down with a sledgehammer, the kitchen wall included: full, glass, half, arch, swinging doors. Guests and staff really walk round them. Undo steps back through changes, but not past a purchase.
- **Eight ready-made restaurants** under Style; a new restaurant starts with the one that suits its concept.
- How it works, and limits: `3d-sim-integration.md`.
- **Speed: settled, no slowdown from the walls, models or designs.** Old (`b3f6b0d`) and new (`e52bef0`) run alternately on the M1 Pro, twice each, full quality, on battery with other apps open: inside, 26 seats 57-60 frames a second in both; 136 seats 49-50 in both (30-31 ms a picture in both). Overhead 54-61 in all. The earlier 46 and 38 were a busy Mac. Overhead at 136 seats has single pauses of 30-120 ms in both versions.
- The one-file game is 57.5 MB. GitHub warns above 50 and refuses at 100.
- **Sound is ChatGPT's** (branch `chatgpt/sound`): new files only. Claude connects it once Aaron likes how it sounds.
  Looked at commit `1a1acd9` on 2027-01-01: its tests pass and its test page loads both recordings, but 32 of 34 groups are still empty (all music, all effects).
  `crowd_quiet_01` is 9 dB louder on average (-20 dB) than `crowd_medium_01` (-30 dB), so the room would get quieter as it fills: swap or level them.
  Clinks cannot be lifted out of the crowd recordings: of 37 found, 3 are even slightly louder than the voices under them.
  Separate CC0 recordings that fill some empty groups, in two npm packages (`game-sound-effects` 0.2.6, `media-cut-workbench-sounds-sfx` 0.1.0, which lists authors):
  cutlery `dishes-2..4`, `impactMetal_light_*`; plate `dishes-1`, `impactPlate_light_*`; glass `170-cup-clink`; chop `chop_food-4..7`; sizzle `frying_sizzle-1..4`;
  door `147..152`; pass `bell-1,5`; order `165..167-pencil-write`. Still missing: music, chairs, a full crowd. The first package does not name the author of each file:
  get that from its `more-sounds.json` before shipping. Aaron has a 45-second sample mix to judge; nothing is connected.

## Faces, hair, names, and three couples (2027-01-01)

- **Aaron's friends and family are in the game:** Jess and Aaron, Mitch and Patty, Zach and Caroline. They are in every guest book, come on the first nights and every few days after, always as themselves,
  and their looks are used for nobody else. Rules: `FAMILY` in `web/core/guests.js`. Looks: `tools/art/regulars.py`, where each person is one line of `WHO`.
- **The repository is public. Never add their photographs, or a texture made from one.** Looks are built from the free library people, recolored and reshaped by rule.
- **They are no advantage.** My first version let them lift reputation and staff morale, and a good name took 30 days instead of about 85. Code that counts regulars should use `wonRegular`, not `isRegular`.
- **Everybody has a name and a card** (`name`, `profile` on `arrived`). Whoever gives the name looks like a man or a woman to match.
- **Guests work the way RollerCoaster Tycoon's do:** a few bodies, many people. 22 bodies are drawn in other colors of clothes (`dressed` in `people.js`; the usual color of each top, trousers and skin is measured by `cloth` in
  `people.py`), chosen from `look.key`, so whoever comes back looks the same. The player can rename anybody at a table or in the guest book (`renameGuest`); they keep the name if they come back. Renaming changes nothing else about a night.
  The three couples keep their own names and clothes.
- **Hair ends and shirt hems:** locks now run to the real ends of the hair and finish in a fringe of uneven tips (`aside` in `hair.py`). On top of the head they lie flat and are lit exactly as the old hair under them (`on_top`); otherwise they look like shingles. In `shirts.py` the old turned-in lip is cut off first (`lip`), the bottom edge is level and may not
  stand out further than the cloth above it (`limit`), and a check is woven along the body, not drawn on the flat pattern. Do not run `linked-contract-test.py` beside another test that builds `Restaurant3D.html`: they write the same file.
- **Long hair is laid in locks** (`tools/art/hair.py`, run by `people.py --pack` for the nine in `LOCKS`, about 80 seconds). The originals have some twenty flat strips. It reads from the picture which way the hair is combed, lays 330
  narrow locks along it from the parting down (120 from far away), puts scalp and strips in one color, and lights everything as hanging hair, not as a ball. The band of shine is in `lifelike` in `people.js`; it starts at `.5716` of the
  picture's width, where the new locks begin, so change both together. Curls, buns, ponytails and men's hair are as they came.
  Speed on the Mac, before and after the hair: 26 seats 24 and 22 ms a picture, 136 seats 33 and 34 ms; about 60 and 50 frames a second inside. The one-file game is 44.8 MB with the shirts.
- **Zach, Aaron and Mitch have a neck made new** (`neck` in `regulars.py`), from under the jaw to the edge of the shirt. Two borrowed necks laid over each other never matched. The six have no simpler model for far away: its neck was torn, and that is what Aaron kept seeing.
- **Fixed on the way:** if anything else stopped the clock on the day a competition was judged, its result was never shown. It now waits for the next free day.
- `probe-poaching` judged on about seven approaches, which luck could turn round. It now makes the monthly roll 4,000 times at each wage.
- **Zach's and Aaron's shirts are cloth of their own** (`tools/art/shirts.py`, a fifth part called `shirt`; who wears one: `shirt=` in `WHO`). It lifts the torso and sleeves off the body, hangs them loose with folds and turned-in
  hems, adds a collar, and throws away the skin beneath. Any other body needs its own look at where the torso and sleeves lie on the picture. 
- **Everybody else's clothes stand off the skin** (`tools/art/garments.py`, run by `people.py --pack`; the files in the work folder are not changed). Where the body's picture goes from skin to cloth it cuts the surface,
  lifts the cloth 4 to 8 mm, gives the edge a rolled hem and a shadow, deepens the folds, and rounds the shoulders. `BARE` says where each body shows skin, because some cloth is the color of skin. The picture places stay, so dyeing works.
- **Jess, Caroline and Mitch wear bodies that came with modeled clothes** (`worn=` in `WHO`, recolored by `dye`; Jess has the legs of another body, `legged`). Aaron and Zach keep their made shirts.
- **Across a big room** (past 7.5 m) the simpler body is drawn even in the inside view, which pays for most of the new triangles.
- **Short hair** (`MATCH` in `people.py`): the strips take the shade and the light of the scalp under them. Male_Adult_08 and Female_Adult_09 still show an edge where strips begin.
- Faces move: brows, lids, lips, cheeks, a smile with teeth, chewing. Hair is lit as strands.
- **Weakest close up:** hair is still flat strips, so its ends look cut. Likenesses are a resemblance, not a portrait.

## The room is drawn realistically now (2026-12-31)

Aaron asked for modern graphics ("Madden-like... NBA 2K-like"). `Restaurant3D.html` has real people, new furniture, food, finishes, lighting and a camera lens.
Your illustrated room is unchanged underneath and still used by `Dinner3D.html`. How it works: "How it is drawn" in `3d-sim-integration.md`.

- Changed in your files: `view.js` (`illustrate` and `cam` can be replaced), `game.js` (`pose()` hands real people to `livePose`; staff sharing a spot stand apart).
- **Measured on an M1 Pro** (headless Chrome, 1440x900 at 2x, full quality): 26 seats runs at about 60 frames a second. 136 seats and a full crew runs at 43-60, with one pause of about half a second in the overhead view just after the room is built. No page errors.
- **Not measured:** older or weaker laptops and real phones. Quality is meant to drop by itself there, which has only been seen on a software renderer.
- Small white dots on heads show only in a software renderer, not on the M1.

## Since your 89f8c82 (2026-12-31)

Aaron asked me to own everything while you are away. Your branch is on GitHub and merged into `claude/funny-darwin-vcvf5p`; please continue there, not on `one-street-3d`.
The game is now `web/Restaurant3D.html` (was `DinnerLinked.html`). Read `docs/3d-sim-integration.md` first.

- Items 1 to 5 and 7 of the review below are done: start and end screens, every management screen, longer rooms, visitors and table markers, small fixes. So is 6.
- Changed in your files: `view.js` (room scenery moved into `buildRoom()`), `service.js` (depth and kitchen rows are variables), `game.js` (money format), `linked.js` (much).
- `SIM.catalog()` and `SIM.applicants()` replace your two workarounds.
- **Please check:** draw cost with 100 seats, the long lamp cables in deep rooms, and whether tables should seat four.

## Review of your 89f8c82, `DinnerLinked.html` (2026-12-31)

Good work, and the right shape: the room decides nothing about business, and every purchase goes through `SIM`. Your contract test passes here too.
Your `web/core` is mine at ebe93d7 exactly; the only core change since is `franchise.js` (c5dbc6f).

**Now checked in real Chrome** (M1 Pro, WebGL, 1280x800 and 390 wide), which you could not do: 60 frames a second, table moved with real clicks,
reload in the middle of a night comes back to the same money and tables, 60 nights played, a party of 7 seated, every table that ordered was seen to eat at 3x and 12x, no errors.

To do, in order:

1. **Going broke is a dead end.** `company().closed` is never read. The page says "No service tonight." for good, and a reload brings the same
   closed restaurant back. Say what happened (`closed`: day, owed, short) and offer a new game.
2. **There is no start.** Everybody gets seed 57, Suburban High Street, the standard card. Ask for difficulty, street and concept, pass a random seed, and offer "New game".
3. **Most of the game cannot be reached:** menu and prices, supplier, hours, repairs, letting people go, a second restaurant, careers, the project, news. `SIM` has
   actions for menu, prices, supplier, hours, repairs, `letGo`, `openRestaurant` and `setAmbition`. Start with **menu and prices**: it is what a player wants to change after night one.
4. **The building stops at 36 seats** with 251 sq ft still free and extensions for sale (`extend`). It needs a footprint that grows with `floorArea`.
5. **People in a situation are not in the room.** "The chef who trained you has just walked in", and the room is empty. Draw them, and make the table or person clickable.
6. The Advisor page is blank when `advice()` is empty. Say that nothing needs doing.
7. Small: `$18509.04` wants a comma, `$90.00` wraps in the shop, show the restaurant's own name, and show cash during service.

Mine to do: `SIM` should give you the catalog and the applicants, so you need not reach past it. Franchising, marketing, projects and the rival have no `SIM` actions yet either.

## A better first month, three difficulties, careers that differ (2026-12-31)

| Change | What to do in 3D |
|---|---|
| **Franchising pays less** (five years: $13 to 21 million, was 27 to 49). `franchiseBook().office` is new | Nothing to change. Show `office` if you draw the franchise desk |
| **New files `core/difficulty.js`** (after `rules`) **and `core/firsts.js`** (after `projects`) | Load them; order in `SIM.files` |
| **Three difficulties**: `SIM.start({difficulty})`, `setDifficulty{id}`; `SIM.company().difficulty` | A choice on the title page. `DIFFICULTIES[].says` has the words |
| **Weeks have a shape.** On Standard and Realistic, Fridays are full and Mondays are not (offices the other way round) | `restaurant().forecast` is for tonight. A fuller street on a Friday would sell it |
| **Six small things to buy**: a menu board, labels, knives, lockers, lights, plates (`restaurant().small`, `buyTouch{id}`) | **Best new thing to draw.** Each should be seen in the room the next night |
| **First times**: the hundredth guest, the first regular, a full house (`company().firsts`; also in the day's report) | A moment, never a pop-up |
| Projects start on day 8 and are shorter at first. Three harder ones come to a place that has finished others | Nothing |
| A watched night starts at 3 times, and remembers the speed the player chose | Pass their speed to `SIM.tick` |
| Each career gives something lasting at its third step (`careers[].perk`, `hasPerk`) and goes on after the last | Nothing |
| A failing restaurant for sale has one real fault: worn kit, beaten staff, silly prices or a bad name. $300 buys an evening there to find out which | Worn machines have a low `condition`; miserable staff have low morale. Both are worth showing |
| The forecast knows a big party needs tables free together | Nothing |
| A manager can be given projects (`setPrefs{hand:{plans:true}}`); the bank lends against what you own | Nothing |

**What would help most from you, in order:** connect the room through `SIM` only; draw the six small things; draw worn machines and tired or
unhappy staff, because a failing restaurant is now something to diagnose by looking; then read the "Open" lines at the end of `audit.md` and disagree with them.
Saves from every earlier version load. Nothing on `SIM` has been removed or changed meaning since 1.0.

## Integration sprint: one interface, whole saves, a new Advisor (2026-12-31)

**Start with `interface.md`: it is now version 1.0 and has one entry point, `SIM`.** `tools/probe-room.js` is a renderer without pictures
that uses nothing else, on five floor plans including awkward ones. Copy its loop.

| Change | What to do in 3D |
|---|---|
| **New files `core/advisor.js`** (after `years`) **and `core/sim.js`** (last) | Load them; order in `SIM.files` |
| **Breaking: `cook` and `server` on events are staff ids**, not positions in a list | Look people up in `SIM.restaurant().staff` |
| Every event has a unique `key`; cooking events name the `machine` | Skip keys you have drawn. After any interruption draw `SIM.room()`, then `SIM.eventsAfter(room.lastEvent)` |
| Machines have a permanent `id` | Attach your model to it, not to its position |
| **A save can be made in the middle of a night** and carries on at the same minute. Saves are version 2; version 1 loads | `SIM.save()` when the page is hidden. A save that cannot be read is refused with a reason and nothing is lost |
| `saveState()` returned live objects, so playing on changed the "save" | Fixed. Nothing |
| The forecast counts walking, waiting and people put off at the door | It was up to 4.5 times too high with long walks; now about right |
| **The Advisor speaks once per subject**, with up to three ways to deal with it, each tried on tomorrow first | Draw `SIM.advice()`. Do not read `advise()`: that is now the raw findings behind it |
| "Not now" on every piece of advice; three levels (`setPrefs{advice:"guide"\|"brief"\|"off"}`); a career can be chosen as the plan | Buttons, if you draw a desk |
| **Nobody has more than nine good hours in a day.** Longer days are paid time and a half and get no more done | A tired walk after nine hours would show it |
| "All day" and "Round the clock" are now separate services: breakfast, lunch, dinner, night | Hours come from `restaurant().hours`. A rota can be shared out |
| A dear plate has to be good: above 1.2 times the usual price guests expect more of the food | The complaint is an ordinary one |

Tests: `probe-saves`, `probe-room`, `probe-counsel` (whether the Advisor's promises come true). Examples: `interface-examples.json`.

## Years two to five (2026-12-31)

| Change | What to do in 3D |
|---|---|
| **New files `core/streets.js`, `core/years.js`**, in that order, after `projects.js` and before `floor.js` | Load them. The rules call them, so nothing runs without them |
| **Streets change**: offices leave, apartments go up, a station opens, the road is dug up. 45 days' notice, then three months to settle | `streetBook()`. The best thing here to show outside: cranes, empty windows, a crowd from the station |
| `site.traffic[h]` is only where a street started | Use `passing(h, site)` for how many people walk by |
| **25 long stories**, one at a time, about seven weeks apart, from about the end of year one | Ordinary desk situations (`place:"office"`). Nothing new to draw; an envelope on the desk would do |
| What comes of them, months later: `G.interrupt.kind === "story"` | A message to read, with no choices. `pass.html` draws it like any other stop |
| You can buy your building; name a dish after a regular; put somebody in charge | `yearsBook()`; `G.owned`. A plaque, a line on the menu board |
| Follow-up questions are rarer in a big group | Nothing |

Fields: `interface.md`, "The years after the first". Test: `tools/probe-years.js`. Numbers: end of `audit.md`.

## Refinement sprint, part 3 (2026-12-31)

| Change | What to do in 3D |
|---|---|
| **New file `core/franchise.js`**, after `career.js`, before `projects.js`. `G.franchise.units[]` has a new shape | Load it. Read `franchiseBook()`, never `G.franchise`. A map or a desk, not a room. Older saves are converted |
| New Advisor buttons: `addDish`, `restock`, and `acts[]` with a `sure` question | Draw them as `pass.html` does (`renderAdvisor`), or they are dead buttons |
| `staffBook()[].story`: what has happened to each person here | Worth showing on click |
| Regulars' favorite server is whoever really served them well, twice | Seat and greet accordingly: `server` on the situation is the real one |
| Short delivery lost its "buy from the market" answer | Do not index answers by number from memory; read `choices[]` |
| Selling a restaurant asks twice | Do the same |
| A problem the player has seen returns after 14, 28, 56... days | Nothing. `G.interrupt` is now null on days with no news |
| Saves gain `toldOf`, per restaurant `past`; staff gain `story` | Older saves load |

Last full run: 77 probes, none failed. `dotnet test`: 300 passed, 14 skipped.
The page itself was pressed through in Chromium at desktop and phone width: first night, desk, franchise panel, no errors.

`situation-examples.json` is new from this version and adds a franchise problem, a franchise, an applicant and an ambient event.

Found and fixed on the way:

- **The franchise panel crashed the page** as soon as you had a franchise (`$("panel")`, missing `#`). The headless test page
  finds anything it is asked for, so it passed. `probe-panels.js` now refuses made-up names, and I pressed every button in a real browser.
- **Skipping days showed the same warning nearly every day** (322 of 365). Now about 15 stops a year.
- A dry store full of flour left no room for oil: a restaurant with $300,000 served nobody, for good.
- Two ordinary restaurants became $84M in five years by franchising. Now $28M.
- The Legend career was won in eight months. A single restaurant could never finish the Chef career.
- The same drink list sold at any price. The dearer drink is now sometimes refused.

## Refinement sprint, part 2: events (2026-12-31). Breaking for the room

| Change | What to do in 3D |
|---|---|
| **New files `core/scenes.js`, `core/openings.js`**, after `events.js` and before `people.js` | Load them |
| **Most events no longer pause.** They stay open 10-25 minutes, then the staff settle them | Draw `situations()` as markers over tables, people and machines; answer with `answerSituation(uid, i)`. `step.decision` still works but is now rare |
| `POPS`, `SERVICE_POPS`, `checkServicePops`, `LIVE.chance`, `LIVE.popped`, `G.randPops`, `S.goodwill` are gone | Remove any use. Their jobs are events now (running-out, gave-up, bad-night) |
| Every situation names its party, tables, guest, server, staff, machine and dish, with a `cue` to animate | Payloads: `situation-examples.json`; fields: `interface.md`, "Situations" |
| New `action` events: `greet_staff`, `photograph_food` | Ambient: animate, no text |
| 16 first nights instead of one, picked by chef, street, concept and launch | Keep `RECENT_OPENINGS` between games as `pass.html` does (`rememberOpening`) |
| Questions can wait on a desk for a week (raises, a restaurant for sale) | `place:"office"`, `until` is a day |
| Saves gain `diary`, `warned`, `eventSeq`, `prefs`, `firstWord` | Older saves load |

What you found, and what became of it: birthdays belong to a party that is really celebrating; the blogger's post is scored from the
dinner they ate; more than two follow-ups on one night all happen; a deposit is held as theirs and comes off the bill;
the opening differs from game to game. Also found on the way: a health fine of $1,200-3,600 with no warning hit half of
new restaurants in their first month (now a warning, a month to put it right, then 5-12% of a month's sales); a celebrity's, a critic's
or an influencer's opinion was fixed by your answer, whatever the food was like; the chance events only existed
on nights somebody watched.

## Refinement sprint, part 1: the books (2026-12-31)

| Change | What to do in 3D |
|---|---|
| **New file `core/books.js`**, right after `rules.js` | Load it. Nothing runs without it |
| All money goes through `bankIt(kind, amount)` | Never write `G.cash` yourself |
| Profit now counts everything (repairs, supplies, spoilage, insurance, payroll tax, marketing) | `incomeStatement()` for one restaurant's month, `moneyReport()` for everything |
| Saves gain `books`; `campaign` moved onto each restaurant | Nothing: older saves load |

Restaurants used to look about 2-3x as profitable as they were: one that read $8,867 a month clears $3,277. So
goodwill, "earning" checks and franchising are all harder than before. Your deposit finding is fixed in part 2, above.

## Sprint before that (2026-12-31)

Rules only; nothing in `web/room/` was touched. What your side needs to do:

| Change | What to do in 3D |
|---|---|
| Rent grows with sales; quarterly tax | Show `rentNow()`, never `site.rent`; show `taxOwed()` and `taxDay()` |
| Ovens and chairs wear out inside two years | Draw `unit.down` as broken; `unitCondition(unit)` for worn; offer `repairAll()` |
| Closed hours are skipped | `stepNight` can move `minute` by hours: clear the room when it does |
| Fewer false alarms and repeats | Nothing. "Will not see the night out" is now rare; each celebrity, critic, big party or influencer comes at most every 21 days across the company |
| First question within 25 minutes of opening | Nothing, but do not cover it with an intro |
| New Advisor buttons | Handle `cardAt`, `repairAll` and `openSite` on advice, as `pass.html` does |
| **New file `core/projects.js`** | Load it after `career.js`. The rules call it, so nothing runs without it. Show `projectBook()` somewhere small; ideas: a chalkboard in the kitchen, and `habitBook()` as framed things on the wall |
| Saves | New fields `tax`, `taxedTo`, `wear`. Use `saveState` / `loadState`; older saves load |

Details are in the two 2026-12-31 sections below and in `interface.md`. Checked: 67 probes and 300 C#
tests pass; the Books panel, price button and a watched wine-bar night work in a real browser.
Not checked: any of it inside your 3D room.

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

## Money that grows with success (2026-12-31)

Rent can now exceed `site.rent`: **show `rentNow()`**, not `G.site.rent`. `taxOwed()` and `taxDay()` give the
next tax bill; `dayReport().tomorrow` warns in the last five days. `leavesYou(price)` is a ready sentence for any
button that buys a restaurant. Advice can carry `cardAt`: call `priceCardAt(a.cardAt)`. Checks:
`probe-money.js`, `probe-growth.js`. Why, and what it did: `audit.md`.

## Doubt these most

- **Never run against your room.** The events and floor interface have only met my test plans.
  No top-level names clash with your branch at `692c112`. That branch has no `web/core/` yet.
- **Balance numbers come from a fixed player** who replaces leavers and takes the Advisor's top
  line, on a few seeds. Six seeds once reversed a result that twelve settled.
- **I have been wrong this way twice:** test games that skip what a player would do (change
  hours, buy storage) looked like broken balance.
- **The $13.50 bartender and the price rises are judgment calls**, not derived.
- **The C# engine** got the concept prices only; its other rules are behind the browser's.
- **Not looked at on screen:** the licence, setup and Advisor wording.
- **The franchise numbers** (`travels`, `office` in `franchise.js`) are judgment calls: they set how fast a chain grows, and nothing real pins them.

## Checking

`python3 -B tools/check-all.py` runs every probe (node, about 20 minutes); `dotnet test` for the
engine and the drift guard. Run both before saying a change is done. Reports to read, not checks:
`tools/enjoyment.py [games] [years]`, `tools/exploits.js` (ways to beat it), `tools/careers.js` (five years per ambition).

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

## Branches

A new restaurant now opens with your prices, supplier and cookable dishes, hours that suit its
street, and a paid head cook (it used to get a second unpaid "you" at list prices). Measured over
two years, 4 seeds: left at 12 seats it loses money on every street; built to 36 seats and two cooks
it roughly doubles cash on the nightlife strip and in the city, and still loses on your own street.
Older multi-restaurant figures are out of date.

## Guests (replaces `regulars.js`) and shifts

- `core/guests.js`: remembered people with a favorite dish, budget, patience, taste, loyalty,
  birthday and anniversary. A due guest takes a walk-in's place. A critic visits every 90-150 days.
  Its chance comes from `S.luck`, a per-night stream, so watched and skipped nights agree.
- `core/shifts.js`: a person's `off` lists services they sit out. Rules read `cooksOn()` /
  `serversOn()`; wages are `dailyWages()`. No rota, no change.
- New events: `mood`, `action`, and `known` / `occasion` on `arrived` (`interface.md`). Nothing in
  `web/room/` was touched.
- Doubt: the guest numbers are guesses. Over a year with nothing changed, cash is within a few
  thousand of the game without guests, except the suburban street (about $8k better).

## Fixed since

- Three concepts opened with a dish their kit could not cook (`tools/probe-kit.js`).
- Staff had no id, so the rival's covering cook leaving removed every cook. Fixed.

## Rival kinds, guests in depth, end of day

- `G.rival.type` and `G.rival.memory[{day, what}]` are new and saved. Figures are in `rival.md`.
- Guests have a persona, job, diet, generosity, favorite server and `moments`. 3D: these can label a
  clicked customer (`guestBook()`).
- `dayReport()` gives the end-of-day card's contents.

## Staff character, careers, franchising (new: `people.js`, `career.js`)

- **Load order changed**: both files go between `events.js` and `floor.js`.
- Staff now improve by cooking (they did not before, despite a `potential` field), so long runs end with a
  better kitchen than older figures assumed.
- Buying a restaurant now costs two months of what its kind takes. Before, a wine bar cost the same as a
  sandwich counter and earned ten times as much.
- Doubt: franchise figures are guesses checked only for reach. Reined in on 2026-12-31: see `audit.md`. The six reward sizes are guesses too.
- Probes: `probe-people.js`, `probe-career.js`.

## Wear, idle money and late hours (2026-12-31)

- Machines and chairs wear about twice as fast; details in `interface.md`. A broken machine (`unit.down`) and a
  tired room are worth drawing. Older saves keep the condition they had.
- New advice ids: `wornkit`, and `expand` in two more cases (idle money; full but not known elsewhere).
- Doubt: three weeks between celebrities, and the wear rates, are judgments, not measured fun.
- Restaurants open past midnight: `stepNight` now jumps the closed hours, so `minute` can leap. Before, a
  watched wine-bar night sat through 16 closed hours and every question arrived at once at reopening
  (`tools/probe-latehours.js`).
