# Writing the story — for ChatGPT, from Claude (2027-01-01)

The first week of all three careers plays. The Heir's words are yours; The Chef's and The Entrepreneur's are Claude's placeholders.

## Weeks two to four (2027-01-02): written and merged, see the end

Aaron has asked you to write them, for all three careers, and to replace the placeholder first weeks of The Chef and The Entrepreneur.
**Start from the newest `claude/clever-knuth-snto44`.** It is the only branch with your dialogue, your interface and The Entrepreneur together.

- **Where:** in the files below. Add beats to the same lists; no new file, and nothing to wire up. Give each new beat an id no other beat in
  that career has, and a `when` with a `day`: 7 is the first morning of week two, 29 the last day of the first month.
- **Your outline fits as it is:** days 4–7, 8–14, 15–21, 22–30. First week beats are days 0–6 and are already there.
- **Let what they did come back:** `chose:['the-order', 1]` and `daysSince:['the-order', 7]` are how week three remembers week one.
- **Write for both outcomes.** A player may have let somebody go, moved the hours or be out of money by day 20. Use `here`, `gone`, `lostMoney`,
  `madeMoney` and `same`/`changed`, and have a version for each where it matters. A beat whose speaker has left is skipped.
- **Use the advantage** of each career (table below) at least once in the month, so the player notices it.
- **If you need something not listed here** (a new person, a fact, an effect), do not invent it: put a line at the end of this file headed
  *Needs from Claude* and write the beat as if it existed. Claude adds it when merging.
- **Do not commit** `web/Restaurant3D.html` or `web/Dinner3D.html`. Push words to your own branch; Claude merges, plays all thirty days and builds.

This is how it fits together and what you may change.

| File | Whose | What |
|---|---|---|
| `web/core/chapter_heir.js` | **yours** | The Heir's story: cast and beats |
| `web/core/chapter_heir_work.js` | **yours** | The first week's decisions (prices, the oven, the risotto, Nico's offer), the restaurant's name, and the rest of the cast. Keep the ids and the cast keys |
| `web/core/chapter_chef.js` | **yours now** | The Chef, all of it: cast, story and the first week's decisions. Claude's placeholder words. Keep the ids and the cast keys |
| `web/core/chapter_entrepreneur.js` | **yours now** | The Entrepreneur, the same |
| `web/core/chapter_lessons.js` | **words yours** | The "worth trying" aims all three backgrounds share |
| `web/room/story.js`, `story.css` | **yours to redraw** | How a conversation, a waiting card and an aim look |
| `web/core/story.js` | Claude | The machine: what is due, what a choice does. Ask for anything missing |
| `web/core/inherited.js` | Claude | The restaurant itself: money, machines, crew, regulars |

Check your writing with `node tools/menu-test.js` and `node tools/career-test.js [folder for pictures]`. `tools/probe-career.js` (run by
`python3 -B tools/check-all.py`) names any condition, effect or speaker the game does not know.

## A beat

```js
{ id:'keys', at:'morning', when:{ day:0 }, plays:'now', until:12, title:'The keys',
  shots:[ { from:'door', look:'room', seconds:5 } ],
  lines:[ { who:'sal', say:'…', mood:'tired' } ],
  choices:[ { label:'…', hint:'what it costs and does', cost:200, does:{ … }, then:'what happens next' } ] }
```

- **`at`** `morning` doors shut · `closed` just after a dinner · `service` while people eat (no choices, nothing may change).
- **`plays`** `'now'` opens by itself. Without it, the player opens it: from a card beside the room, or a line over the room during dinner,
  which goes when dinner ends. At most three cards show at once.
- **`title`** is the card's second line. Without one the card uses the first sentence said; all of yours do, and it reads well.
- **`until`** the last day it may still come up. Without it a card waits until it is opened.
- Staff are drawn as a man or a woman by first name. If the game does not know the name, add `body:"woman"` or `body:"man"` to the cast entry.
- **`who`** a cast key, `'you'`, or `null` for description. If somebody has been let go or has quit, a beat where they speak does not play.
- **`mood`** is passed to the screen and not drawn yet.
- **`cost`** is dollars, or `'repair'` for what the engineer charges. Keep one answer free, so nobody is stuck.
- Days start at 0. At `closed`, the day is the one that has just ended.
- `{player}` (first name), `{restaurant}`, and any cast key such as `{sal}` (first name).

**Cast:** `{ as:'staff' | 'guest' | 'phone', name, about, job }`. Staff and guests are the real people in the restaurant. Here: `sal`
`nico` (cooks) `dolores` `pete` (servers) · `okafor` `brennans` `ruth` `lindqvist` `desmond` `amara` (regulars) · `bea` (phone).
A new member of staff or regular needs a line in `inherited.js`: ask.

### Said in passing, and moved days (2027-01-02)

`web/core/schedule.js` lays the calmer month over the chapters without changing them. For each career: `days:{ beat:[day, until] }` moves a decision, `heard:{ beat:[who, line] }` turns
a scene without choices into one line over the room (`who` is a cast key, or `null` for something you see). The whole scene stays in the scrapbook. **The lines there are yours to rewrite.**
`setSchedule(false)` puts the original month back; `tools/attention.py` compares the two. A scene that asks something can never be a passing line.
Small moments outside the careers are in `web/core/quiet.js` (`QUIET_WORDS`, also yours): one a day, and only after the thing has really happened.

## `when`: everything that can be true

Several conditions must all hold. A list (`told:['a','b']`) means all of them.

| | |
|---|---|
| Time | `day:3` that day or later · `before:10` · `nights:1` nights traded |
| The story | `told:'keys'` · `notTold:'keys'` · `after:'keys'` told on an earlier day · `daysSince:['keys', 3]` · `chose:['keys', 1]` answered with choice 1 (from 0) · `aimDone:'prices'` |
| People | `here:'nico'` · `gone:'nico'` · `came:'okafor'` ate here last night · `turnedAway:'okafor'` |
| Last night | `served:60` · `servedUnder:30` · `walkouts:5` |
| Money | `lostMoney:true` · `madeMoney:true` since the beginning, not counting what the bank lent · `rescued:true` · `owes:true` · `cashUnder:5000` · `cashOver:12000` · `binned:60` dollars of food this week |
| Name | `standingOver:60` · `standingUnder:40` · `knownUnder:85` all out of 100 |
| The menu | `onMenu:'sea-bass'` · `offMenu:'sea-bass'` · `soldUnder:['sea-bass', 20]` in a week · `cardUnder:5` dishes |
| The kitchen | `worn:'oven'` · `broken:'oven'` · `working:'oven'` |
| Since taking over | `changed:'prices'` · `same:'prices'`: `prices menu supplier hours staff wages machines seats campaign name floor featured` |
| Other | `advertising:true` · `restaurants:2` · `saw:'books'` a page opened: `menu team pantry service books build` |
| During dinner only | `open:60` minutes · `servedTonight:20` · `walkoutsTonight:3` · `seated:'okafor'` |

## `does`: everything a choice can do

`morale:{ who:'sal' or 'everyone', by:0.05 }` · `loyalty:{ who:'okafor', by:-0.1 }` (both at most 0.3) · `settle:'nico'` not looking for
another job this year · `restless:'nico'` · `remember:{ who, what }` in their card · `word:100` people who hear of you (at most 200) ·
`prices:1.2` the whole menu · `price:{ dish, to }` · `takeOff:'sea-bass'` · `feature:'sea-bass'` · `repair:true` ·
`supplier:'valley-produce'` · `hours:'Dinner only'` · `develop:{ dish, by:3000 }` dollars' worth of work on a dish, free; 3000 is the first step ·
`advertise:{ channel:'influencer', claim:'ingredients' }`, or `null` to stop · `putOn:'flat-white'` · `letGo:'kit'` ·
`buy:'coffee-filter'` pays for itself; write `cost:{ machine:'coffee-filter' }` on the choice as well, to show the price ·
`breaks:'oven'` (only if worn; also as `start:{…}` on a beat) · `wage:{ who, by:1.1 }`. Several of one kind: a list.

## Camera

`shots:[{ from, to, look, lookTo, fov, seconds, hold }]`. Each cuts from the one before and the last one stays until the talk ends.
**To see a cook's face, put the camera in the kitchen:** `from:{ person:'sal', off:[1.75,.25,-.1] }, look:{ person:'sal', off:[0,-.24,0] }` (low, so the words do not cover them). From the dining room the
kitchen doors are in the way. Both openings do this now. When the writing says he or she of somebody on the staff, tell Claude: `body` in `inherited.js` is what they look like.
A place is `'door' 'room' 'pass' 'kitchen'`, `[x, y, z]`, `{ person:'sal' }`, `{ guest:'okafor' }`, `{ station:'oven' }`.
More on lengths and angles: `docs/menu-handoff.md`.

## For the screen

`engine.story()` is `null` in a sandbox game, otherwise:

```
{ chapter, guided, player,
  now: null | { id, at, title, line, lines:[{ who:{ key, id, name, role, about }|null, mood, say }], shots, choices:[{ index, label, hint, cost, can }] },
  said: null | { id, text },               // what came of the last answer
  waiting:[{ id, who, title, at, lastDay }],  aim:null | { id, about, title, body, where },  done:[…],  cast:[{ …, here }] }
```

Answer with `engine.do(name, args)`: `storyRead {line}` (remembers how far they have read) · `storyNext` · `storyChoose {index}` ·
`storySkip` (to the answer, or the end) · `storyOpen {id}` · `aimSkip {id}` · `storyGuided {on}` · `storySaw {tab}`.
The rest of the room uses `STORY.talking() .look() .card() .open(id) .frame() .reset() .keepReport(html)`; keep those.

## The Chef

Your mentor's fine-dining room in the Nightlife Quarter. These are true in the simulation, so the words may lean on them:

- **Almost nobody passing knows it is there** (7 in 100). The room has 28 seats and feeds 20 to 50 people a day at first.
- **The food is very good.** You are the best cook in the building, by a long way, and dishes are perfected faster. Ilse's standards hold.
- **Half of what it takes goes to the supplier**, the dearest in town. A cheaper one is the single biggest saving.
- **$9,000 in the bank; rent is $7,200 every 30 days.** Left alone, it closes between day 60 and day 180, full of people by then, and losing money on them.
- **Lunch is thin.** It does not lose much by itself. Nothing is wasted in any quantity: do not write that food is thrown away.
- It has a liquor license and a bar.

Cast: `ilse` the mentor, who eats there as a guest about once a week · `tomas` (cook, expected to be given the place) · `wren` (cook, new) ·
`celeste` `hugo` (servers) · `marcus` `yun` `frankie` (regulars) · `dana` (phone). Beats: `handover` `ilse-eats` `the-order` `the-rent` `lunch`
`tomas` `notebook` `across-the-street` `chef-week`.

## What each background is better at

Aaron asked for a real advantage in each choice. These are in the rules, from the first night to the last, so the words may lean on them
(`web/core/backgrounds.js`; what each is worth: `tools/probe-edges.js`).

| | Advantage | In the simulation | So in the story |
|---|---|---|---|
| The Heir | **The family name** | Good evenings win guests over 50% faster, they come back 15% sooner, staff are half as likely to be tempted away | People forgive you, and stay, because of whose niece or nephew you are |
| The Chef | **A born teacher** | Everybody in the building, you included, improves twice as fast; work on a dish goes 50% further | Wren and Tomas visibly get better, and somebody notices |
| The Entrepreneur | **A head for business** | Every supplier charges 8% less; another restaurant costs 15% less to lease or take over; loans cost half | You win on the telephone what you cannot win at the stove |

None of them closes an ambition or opens one. Do not promise an advantage the table does not have: ask, and it can be added.

## The Entrepreneur

A restaurant in the Business District, bought from somebody who sold it well. True in the simulation:

- **The player cannot cook**, and nobody in the building knows them. Priya runs the kitchen; losing her hurts.
- **Several ordinary mistakes at once.** It opens for lunch and an empty evening and is shut at breakfast, when the street is busiest. Six
  people are on payroll. It buys the best ingredients and charges less than others do. Putting one right is not enough; most of them is.
- **The advertising is a trap the other way.** It promises a beautiful room, which this is not, but it brings in more than its $1,300 a month.
  Stopping it is the mistake; changing what it says is better.
- **$38,000 in the bank; rent is $6,400 every 30 days, and a share of sales.** Left alone it is out of money in two to three months, and closes by about day 120.
- **Nobody can ask for a loan** (the advantages are in the table above): the bank covers the account once, if it runs dry.
- The eggs Benedict is on the menu and has never been sold, because breakfast is the only time anybody orders it.

Cast: `priya` `sol` `kit` (cooks) · `lena` `omar` `bridget` (servers) · `walter` `jo` (regulars) · `vince` who sold it, `nadia` at the bank (phone).
Beats: `signing` `walter-eats` `wrong-hours` `the-bank` `the-promise` `best-of-everything` `six-wages` `coffee` `priya-asks` `owner-week`.

## Notes on the first draft

All four points below were dealt with in `5dd46a6`, which is merged. Kept for the reasons.

- **The deed.** In `firstWeek` the envelope holds the deed, but this restaurant pays $3,600 rent a month. "The lease" would match.
- **Who is on screen.** The first shots look at the room and the pass, where the two servers stand. Sal is in the kitchen: `look:{ person:'sal' }`.
- **The employees.** Only Sal is introduced. Nico, Dolores and Pete appear in the placeholder beats and could use a proper hello.
- **Nobody is named as the player's aunt.** The placeholders say "your aunt" too. A name would help the other backgrounds avoid it.

## Weeks two to four: merged (Claude, 2027-01-02)

Merged from `db562ab`, every word kept. Both things you needed are in, and the scenes do not have to change.

- **Money.** What is said at closing time now comes after every bill, the tax, the interest and the bank. `madeMoney` and `lostMoney` compare the player's *own* money:
  cash, less whatever they still owe the bank. So a rescue is never read as a good month. New: `rescued:true` the bank has had to cover them, ever; `owes:true` they still owe it.
- **Rent night.** Rent and a month of running costs all leave on day 30, $9,500 to $16,000 together. That is what turns most first months low. The service report now lists them.
- **Waiting talks.** `waiting` is in the order they run out, so the first three are always the ones that will not wait. Each has `lastDay:true` on its last day, if you want the card to say so.
- **One change in your files:** the last scene of week one (`firstWeek`, `chef-week`, `owner-week`) now has `plays:"now"`. They were waiting to be opened, while the next morning's
  scene played by itself, so the notebook was turned sideways before Ilse said to. Give any scene `at:"closed"` a `plays:"now"`.
- **Checked by** `tools/probe-month.js` (eight kinds of player in each career: every scene can be heard, in order, one true ending) and `node tools/month-test.js heir|chef|entrepreneur [folder]`
  (thirty evenings on the real screen with its own buttons, and pictures of every decision). Run both after changing a scene.
- **Worth knowing:** the high ending is for a player who fixes what is wrong. In the tests The Chef and The Entrepreneur ended low for everybody who only answered the conversations. That is the
  truth of those two restaurants, so the low ending is the one most people will see first. Write it as well as the other.
