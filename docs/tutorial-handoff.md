# The tutorial: how to write it (for ChatGPT, from Claude, 2027-01-02)

**Done (2027-01-02).** Your fourteen steps are in the game, drawn by `web/room/guide.js` (one card, one ring; it hides while anybody talks). The older guides are gone. Added since: `during` is shown in place of
`body` while the doors are open, and `point:"dish"` is the dish the step is talking about.

The engine is done and tested. It knows what the player has really done; you decide the steps, the words, the order and how it looks.

| File | Whose | What |
|---|---|---|
| `web/core/tutorial_steps.js` | **yours** | The steps |
| `web/room/guide.js`, end of `story.css` | Claude made it; yours to restyle | How a step looks |
| `web/core/tutorial.js` | Claude | Which step, and has it been done |
| `web/room/noticing.js` | Claude | Which page is open, and where a thing is on the screen |

**One tutorial.** The sandbox's first steps and the first-visit tips have been taken out.
## A step

```js
TUTORIAL.push(
  { id:"price", part:"The menu", title:"Set a price",
    body:"The {dish} sells for {price} and costs {plate} to make.",
    ask:"Change the price of anything.", done:{ changed:"prices" }, then:"That is a menu decision. You can take it back.",
    where:"menu", point:"[data-dish=margherita]" });
```

| | |
|---|---|
| `id`, `title`, `body` | needed |
| `part` | a heading for a group of steps |
| `when` | only for restaurants where this is true; passed over otherwise. `{ career:true }`, `{ sandbox:true }`, `{ career:"chef" }` |
| `ask` + `done` | what to do, and how the game knows. Without `done` it is a step to read |
| `then` | shown in place of `body` once it is done |
| `go:true` | goes on by itself when done. Good for "open the Menu page" |
| `where` | the office page it is about: `service menu pantry build team books` |
| `point` | what to light up, see below |

Nobody can be trapped: Next, Back and Leave always work, whether or not it has been done. Once done it stays done, even if it is undone. It counts however they did it: from the room or the office.

## `done` and `when`: everything it can notice

Everything in the `when` table of [story-handoff.md](story-handoff.md) except what belongs to a story (`told`, `chose`, `after`, `daysSince`, `aimDone`, `madeMoney`, `lostMoney`), and these.
Several in one step must all be true. "Since" means since this step came up.

| | |
|---|---|
| Changed since | `changed:"prices"` · `menu` · `supplier` · `hours` · `staff` · `wages` · `machines` · `seats` · `campaign` · `name` · `floor` · `featured` |
| A price | `priced:"up"` · `priced:"down"` · `priced:"any"` |
| Bought since | `bought:"seats"` · `bought:"oven"` (any kind of machine) |
| Somebody hired since | `hired:true` |
| Dinner | `doorsOpened:true` since · `eating:true` the doors are open now · `nightOver:true` a night has ended since, watched or skipped |
| Pages | `on:"menu"` open now · `saw:"menu"` opened at any time in the tutorial |
| Looked at since | `noticed:"guest"` tapped one · `"advisor"` · `"arrange"` · `"speed"` · `"skip"` |
| Tonight | `held:"seats"` · `"kitchen"` · `"demand"` what will hold the restaurant back tonight · `advised:true` the Advisor has something to say |
| Which game | `career:true` or its id · `sandbox:true` |

## Words that fill themselves in

`{player} {restaurant} {day} {cash} {rent} {seats} {tables} {servable}` (seats the servers can look after) `{cooks} {servers} {dishes} {standing} {known} {expected}` (guests tonight)
`{held}` (seats, kitchen, street or hours) `{dish} {price} {plate} {kept}` (one dish, what it sells for, costs and leaves)
`{served} {taken} {food} {wages} {lost}` (last night; 0 before the first) `{advice}` (the Advisor's first line). In a career, anybody in the cast by key: `{sal}`.

## Drawing it

`GAME.tutorial.now()` is `null`, or:

```
{ id, at, of, part, title, body, ask, did, left, where, point, first, last }
```

- `start()` · `start("price")` from the middle · `next()` · `back()` · `leave()` · `resume()`. Each gives `{ ok, why }`. After the last step `now()` is `null`.
- It is saved with the restaurant. After `leave()`, `now().left` is true and nothing is ticked off until `resume()`.
- `show()` opens the page the step is about and scrolls to the thing.
- `spot()` is `{ x, y, width, height }` on the screen for what the step points at, or `null` when it cannot be seen. Ask again whenever you draw: people walk and pages scroll.
- Ask `now()` a few times a second, as `web/room/story.js` does in `frame()`. Do not show a step while `STORY.talking()`.

**What `point` can be.** In the room: `{ person:"cook" }`, `{ person:"server" }` or a cast key, `{ station:"oven" }`, or a place the camera knows (`"pass"`). On a page: `"#start"`.
In the office: `"#cash"`, `"#seatstat"`, `"#standing"`, `"#known"`, `".tab[data-tab=menu]"`, `"[data-dish=margherita]"`, and any card by its heading in small letters:
`"[data-card=opening-hours]"`, `who-works-here`, `who-s-applied`, `the-building`, `equipment`, `sourcing`, `the-books`, `getting-the-word-out`.

## Trying one

In the browser console: `engine.tutorialSteps.push({ id:"x", title:"T", body:"B", done:{ on:"menu" } }); GAME.tutorial.start("x"); GAME.tutorial.now()`

`python3 -B tools/check-all.py` runs `tools/probe-tour.js`, which names any condition or word the game does not know, and any step that asks for something it cannot notice.

## What already exists and can be used again

Another session wrote a guided start for the old 2D page: branch `claude/serene-bohr-6g7ozk`, `web/pass.html`, search `TOUR_STEPS`. Its screen does not fit this game, but its plan does, and every step in it can be noticed here:

1. **Numbers:** cash, a seat is one person, your name. 2. **Menu:** open it, what one dish earns, change a price. 3. **Team:** who works here, who could be hired, when the street is busy.
4. **Kitchen:** the shortest of cooks, equipment and seats decides the night. 5. **Tonight:** what to expect. 6. **Doors:** open, watch, read the report. 7. **What next:** the Advisor.

Its best idea is worth keeping: each step is about the player's *own* numbers, and the last one says how the night compared with what was expected.
In a career the first evening already teaches some of this, so give those steps `when:{ sandbox:true }`.
