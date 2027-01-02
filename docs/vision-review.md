# Review of the creative vision, with the event audit

Claude's reply to [creative-vision.md](creative-vision.md), 2027-01-02. **Everything under "Recommended" is a proposal until Aaron decides.**
No pacing, event or ambition rule has changed yet. Numbers come from `python3 -B tools/attention.py [games] [days] [restaurants] [try]`; rerun it after any change to events.

## What was measured

A player who watches every night and answers everything. A "question" is any choice put in front of them unasked, including
optional ones, staff offers, story conversations and cards waiting to be opened. Not counted: the Advisor's list, project offers and tutorial steps.
Sandbox figures are 12 games. Careers and groups are 3 games each, so read those to the nearest ten percent.

| Days that ask nothing | Sandbox today | With the breather below | Careers today | Careers with it |
| --- | ---: | ---: | ---: | ---: |
| Days 1-14 | 17% | 49% | 0-7% | 17-24% |
| Days 15-30 | 27% | 52% | 8-12% | 27-33% |
| Days 31-60 | 21% | 51% | 12-17% | 49-56% |
| Days 61-180 | 53% | 70% | | |
| Days 181-365 | 55% | | | |
| Year two | 64% | | | |

Careers ask 2.1 to 2.6 questions a day in the first fortnight, and the busy stretch usually lasts the whole fortnight.

**By experience, sandbox, per week**

| | Days 1-14 asks / does not | Days 15-60 | Days 181-365 |
| --- | ---: | ---: | ---: |
| Operational problems | 3.0 / 0 | 2.4 / 0 | 1.7 / 0.1 |
| Decisions that need you | 0 / 0 | 0.6 / 0 | 0.2 / 0 |
| Optional chances | 4.6 / 0 | 3.0 / 0 | 1.4 / 0.1 |
| Celebrations | 0.8 / 4.1 | 0.5 / 4.1 | 0.4 / 3.1 |
| Things to see or read | 0 / 0.7 | 0 / 0.3 | 0 / 0.2 |

- Nothing is strictly mandatory: staff settle whatever is left alone. "Decisions that need you" are the ones where silence has a price.
- The clock is stopped on 16% of days in the first fortnight and about 5% after. Careers: 36-45%, then 15-19%.
- Most celebrations that ask nothing are **one line in the closing report** about a happy guest. Almost none happen in the room.

**As the company grows** (days 181-270, 3 games each)

| | One restaurant | One, with a manager | Four | Four, with managers |
| --- | ---: | ---: | ---: | ---: |
| Days that ask nothing | 47% | 73% | 69% | 87% |
| Days with a good moment that asks nothing | 37% | 52% | 15% | 24% |
| Decisions that need you, a week | 0.29 | 0.31 | 0.29 | 0.31 |

Running four is already calm. It is also emptier: fewer than half as many good moments, and **no more decisions of the owner's kind than with one**.
That is the largest gap between the game and "the player builds a restaurant empire". (The other three were given on day 181, so they are young.)

**When things first arrive** (8 games of 300 days): manager, median about day 249, and never in one of them. Famous guest, median about day 80.
Restaurant for sale, days 116 to 290, and never in two.

## Recommended

1. **The breather.** After a day with a question, tonight's chance events come up one time in ten; after a quiet day, three in four. Problems may repeat half as often.
   Promises, staff offers, debts and story beats always arrive. Money barely moves over 180 days: median worth $294,000 with it, $283,000 without; standing 63 and 62. Before it ships: a problem nobody was asked about must be named at closing.
   To try it: `tools/attention.py 12 180 1 '{rest:0.1,fresh:0.75,calm:2}'`.
2. **Career openings need a change of content, not of odds.** The talks themselves are the crowd. ChatGPT: spread the optional cards of days 1-14 over 30 days, or let several be overheard and not opened. Aim for a third of opening days quiet, half from day 15.
3. **A second-in-command by about day 60.** Any trusted cook or server can be left in charge for a night, and can be good or bad at it. Full manager later, as now. Second sites, travel and days off all depend on this, and nothing offers it before month five.
4. **Owner's decisions.** One group question at a time, in place of the site questions a manager absorbs: who is promoted to run the new place, which site gets this quarter's money, move a star or train one, keep or sell the original.
5. **Good moments from every restaurant**, in the room and in the closing note, including the ones you did not visit.

## Missing from the vision

- **Operational problems have no row in the rhythm table**, and they are the largest or second largest group. Count them inside "management dilemma, every 3-5 days".
- **Size.** `Restaurant3D.html` is 83 MB and GitHub refuses 100. Seven destinations with their own art do not fit. Travel needs reused rooms and people, or the art moved out of the one file.
- **Saves.** The browser allows about five million characters for all three saves. The scrapbook keeps words and ids, never pictures.
- **Selling a restaurant deletes its guests and staff today.** Memories have to belong to the company, with names copied in when they are written.
- **Two calendars.** Seasons use a 360-day year, birthdays and anniversaries 365, so a yearly dinner and a guest's anniversary drift apart. Settle on 360, with a step for old saves.
- **The Harvest Street Fair is judged on days 90 and 270**: the last day of spring and the last of fall. The spring one needs its own name.
- **Nobody has played since these systems went in.** These numbers say how often, never how it feels. `docs/playtesting.md` should come after the breather and the first memory, before the cook-off.

## Where I would do it differently

- **Cook-off on days 10-14: yes in a sandbox, no in a career.** Those are the busiest days in the careers. Hold it there until about days 32-40, as the first thing after the month ends.
- **Do not raise the odds of a famous guest.** They wait until half the neighborhood has heard of you. A 60-day sandbox usually ends before that. A small early preview is better: a guest who says who used to eat here.
- **Neighborhood Legend: make the designation universal and keep the ambition too.** A plaque any restaurant can earn costs nobody their save or their perk. Hometown Hero can wait until group decisions exist.
- **Starting background and ambition are already separate in the rules**: `setAmbition` takes any of the six in any career. What is missing is a screen that says so.

## Reuse, do not rebuild

| For | Already there |
| --- | --- |
| Memories | `guestMoment`, `staffMoment`, `FIRSTS`, `rememberLeaver`, `G.diary`, competition podium results |
| Traveling chef | The successor story already sends you away for ten days. `developDish`, hidden ingredients (`secretsOf`), supplier and grower terms |
| Seasons | `seasonOf`, `holiday-parties`, `warm-week`, `pullFor` for demand, `later` for a date that returns |
| Former staff as rivals | `personLeft` makes a good cook (60 days, skill 0.55) your rival, warmer or colder by how they left. Missing: servers, backers, and a second rival while one exists |
| Calendar | `G.threads` with `ahead()`, competition dates, tax day, street changes |
| Special nights | A `tale` or event with a `cue`; `project-*` for anything three weeks long |

## Travel and seasons: the smallest versions, planned now

**Bologna.** Needs a second-in-command. Three days away, paid up front, offered once somebody can be left in charge. Two choices there: what to practice, and one at the workshop table. Home to an honest account of the nights you missed,
a technique (dish development that exists) and a recipe card in the scrapbook. Declining costs nothing and it can be asked again. Needs new: you leaving the kitchen for days, and nights run by somebody's skill.

**Seasons.** Two halves that do not wait for each other. *Seen*: light, trees and the street change four times a year; no rules, can start now. *Played*: one winter dinner, which remembers last year's menu, who came and what it made. Needs memories.

## Work, in order

| | Claude | ChatGPT | Waits for |
| --- | --- | --- | --- |
| 1 | Breather; closing note for what was not asked | Spread the career cards; tutorial steps | nothing |
| 2 | Memories: company-wide, growing, saved; first one end to end | Scrapbook, the note, objects | nothing |
| 2 | Second-in-command | How it is offered, their voices | nothing |
| 2 | Season in the light and the street | Look of each season | nothing |
| 3 | Staging five moments; good moments that ask nothing | Lines, looks, sound | 2, memories |
| 3 | Owner's decisions | Words and screens | second-in-command |
| | **Aaron plays it** | | 3 |
| 4 | Cook-off, then the calendar | Contestants, judges, screens | memories |
| 4 | Bologna | Host, workshop, writing | second-in-command, memories |
| 5 | Winter dinner; after hours; former staff with backing | Words and atmosphere | the above |

Empire work is in every stage until the playtest, and travel and seasons start in stage 2. Files: ChatGPT owns `tutorial_steps.js`, `chapter_*.js`, `web/room/*.css`, the scrapbook screen and all wording. Claude owns the rest of `web/core/`,
saves, drawing, tests, and the built HTML files, which only Claude commits.
