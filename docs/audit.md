# Economy and progression audit, 2026-12-30

Measured on `web/core` with `tools/levers.js`, `probe-canyoulose.js`, `playthrough.js` and direct
sweeps of a suburban opening. Figures are from that one street and one concept.

## Fixed in this pass

Eight fresh seeds, 240 days, following the Advisor's top suggestion:

| | before | after |
|---|---:|---:|
| median cash | $14,491 | $49,935 |
| median covers a day | 33 | 107 |
| games still in debt | 5 of 8 | 0 of 8 |

- The Advisor never mentioned marketing, the only lever for an unknown restaurant. It now
  suggests local advertising when seats are empty, and stopping once it adds little.
- It offered faster kit whenever cash covered the price. It now keeps a month's wages and rent.
- It said "grow" with no move when the kitchen was not actually full.

## Real decisions (best setting is in the middle)

Servers, seats, menu size, supplier (each at its own best price), price. One year at different
prices: 1.0x $6k, 1.4x $13k, 1.8x bankrupt (before the change below).

## Weak spots, most important first

1. **Fine dining and the wine bar struggle in the business district.** Evening concepts on a
   lunch street: about -$80 and -$120 a day in year one.
2. ~~Ovens are a purchase, not a choice.~~ Rechecked with `tools/levers.js` charging for them:
   two ovens beat one or three, and a dearer oven does not pay back within 120 days.
3. **Overstaffing is the main way to lose money.** Extra cooks are pure cost; 6 cooks loses $29k.
4. **A mature restaurant is hard to hurt** by sourcing or by idle kit. Doubling prices no longer
   pays (rechecked: $310 a day falls to $42); the old finding came from a test restaurant priced at
   list. It goes bust from firing all but one server.
5. **The middle months are quiet.** Once set up, the player mostly waits for awareness to grow.
   Competitions are the only regular event worth stopping for.

## Done since: the bar needs a bartender

Licensed, with a bar and alcohol listed, now costs a mid-level server's wage every open hour.
`tools/probe-bar.js` (180 days, six seeds) has it adding $113–177 a day on the nightlife strip,
$92–128 in grown city and suburban restaurants, and about nothing or a loss in the business
district and on a small suburban opening.

## Done since: concepts open at higher prices

The best price was 1.2-1.6x list for most concepts and streets (`tools/probe-price.js`), so each
concept now opens 0.2x higher (coffee 0.1x), and dishes added later match. List prices themselves
are unchanged: guests judge a price against them, so raising them would only move the target.
Advised games on the neighborhood card, 12 seeds: suburban $49k to $62k, city $4k to $9k,
nightlife $164k to $205k. Cheap ingredients above about 1.2x now stall a restaurant; the Advisor
says so.

## Done since: the business district

It was the hours, not the street. Concepts opened for dinner, when it is empty (about one guest a
day), and the earlier "loses at every price" finding came from test games that never changed them.
A concept now opens with the street's own hours when its usual ones are empty there; five of the
seven make $73-197 a day. Also fixed: opening hours with nothing on the card crashed the Advisor.

## Since then

The rival (`rival.md`) and regulars (`regulars.js`) give the middle months something to answer.
Whether that is enough needs a person to play it.

## Proposed order

1. ~~Running costs per oven.~~ Not needed; see 2 above.
2. Something to decide monthly in the middle game (the proposed persistent rival,
   `docs/narrative.md`).

## Five kinds of player, two years (`tools/probe-journey.js`, 1 seed per street)

- **Decisions:** first question 24-72 minutes into the first night; 0.7-1.0 a night over 90 days, 16-27
  different kinds. Repeats inside a week are rare except when running five restaurants (23 in 90 days).
- **Regulars:** 8-17 by day 90 for a decent restaurant, none for a cheap one, 35-40 by the end of year one.
- **Styles differ:** the craftsman ends with the best name and less money, the empire with the most money, the
  cheap operator slowest. Two of 20 runs went bust (cheap in the suburbs; a craftsman with four restaurants).
- **Neglect is not fatal.** A player who only replaces leavers still ends two years with $66k-$175k.

## Done since: money after the first year

An established restaurant kept 30-54% of its sales, so money stopped mattering. Three costs now grow
with success, and none touches a quiet restaurant (`tools/probe-money.js`):

- **Rent** is the lease or 10% of the last 30 days' sales, whichever is more.
- **Tax** is 25% of what the company clears, every 90 days. Losses carry forward and money put into a
  building comes off it, so spending competes with saving. Old saves start from the day they load.
- **Extra hands** (washing up, door, prep) cost $2 a cover past 60 a night.

Well-run single restaurants, one seed per street, before the Advisor fix below:

| | kept before tax, was | now | cash after two years, was | now |
|---|---:|---:|---:|---:|
| City | 47% | 42% | $873k | $583k |
| Business | 46% | 27% | $965k | $380k |
| Suburban | 30% | 25% | $403k | $258k |
| Nightlife | 46% | 35% | $1,564k | $827k |

Cash at days 30 and 90 is within a few thousand of what it was. **It is tighter, not tight:** a very good
restaurant is still rich by year two, because food runs about 20% of sales where the trade pays 30%.

- **Charging too little was sinking the craftsman.** On premium food at 1.3x list they were bust or broke on
  three streets; at 1.6x they do well on three of four. The Advisor already said so; it now has a button.
- **Buying a failing restaurant now says what it leaves you**, in weeks of bills.

## Done since: the Advisor went quiet on a full restaurant

It judged a kitchen by its average hour. An all-day city restaurant averaged 60% busy while turning away
235 people a night, so it sat on 16 seats for two years. People leaving now counts as evidence
(`kitchenIsTheLimit`, `tools/probe-growth.js`); the same game grows to 66 seats and about 560 covers a night,
and ends two years on $1.2M, so the city is now the richest street again.

## Done since: the question that nagged for two years

"This dish will not see the night out" was asked up to 29 times a quarter, about every third night, and 46 of
49 warnings were wrong. It stretched the first 45 minutes over the whole night, and a breakfast dish over the
whole day. It now weighs tonight against the dish's usual sales and counts only the hours it is served: 9 warnings
in the same games, 5 of which came true. Celebrities, critics, big parties and influencers now turn up at most every
three weeks across the whole company, not per restaurant.

Two-year games, each quarter: 17-27 different decisions, 0.3-0.8 a night, repeats inside a week down from as
many as 34 to 0-5, longest wait between decisions 5-13 days. Past day 90 it is quieter than the opening; not yet
known whether that feels calm or empty, which only playing will settle.

## Done since: neglect, and money with nowhere to go

- **Machines** could not break for four years and chairs took six to fade, so the maintenance setting meant
  nothing in a normal game. First breakdowns now come after about 15 months on "patch it", 20 on ordinary
  servicing, 30 on planned maintenance, which also fixes breakdowns before service. The Advisor warns first and
  offers a replacement (`tools/probe-wear.js`). It is a mild cost: a player who ignores everything ends two years
  with 0-7% less cash, because a 16-seat room seldom needs its oven at full pace.
- **The Advisor never mentioned a second restaurant** until the last square foot was used, so a player who followed
  it sat on up to $1M with one site. It now also speaks when the money is idle, and no longer offers a street that
  would refuse you. It says staying one good restaurant is a fair answer.

## Projects, for the quiet middle months (2026-12-31)

From day 40 the crew ask what to work on next: one aim, three weeks, measured against your own last three weeks.
Partway through, the paper offers to print it (more to win, more to lose) and one temptation comes up. Each kind
leaves a lasting habit the first time. Test: `tools/probe-projects.js`.

- **It takes doing something.** Over 12 settled games, carrying on as before finished 6 of 33; acting on the hint, 31 of 33.
- **15 months, four streets, three seeds each:** a player who takes them has one running on 31-41% of nights and wins
  about half. Questions rise only a little (about 0.5 to 0.55 a night), which was the intent: something to aim at, not more pop-ups.
- **Money:** mostly level or somewhat ahead of a player who refuses. Nightlife results vary too much by seed to read.
- **A trap found on the way:** a test player who never undid its price cuts and advertising went broke in the city.
  The result line now says when either is still on.
- **Doubt:** the aims repeat after five months, so year two will feel familiar. Nobody has played it yet.

## Refinement sprint (2026-12-31)

Everything here comes from simulated players. None of it says whether the game is fun.

### Ways to beat it: a year each, 8 matched seeds (`tools/exploits.js`)

| Player | Closed | Worth gained (median) |
|---|---:|---:|
| Whatever the Advisor says | 0 | $181,000 |
| Sensible, otherwise hands off | 0 | $77,000 |
| Manager and standing orders | 0 | $76,000 |
| Befriend the rival | 0 | $69,000 |
| Cheapest hands, never a raise | 0 | $68,000 (one lost $21,000) |
| Nothing at all | 1 | $51,000 |
| Always the best ingredients | 0 | $12,000 (name 97) |
| Buy and resell equipment | 4 | -$27,000 |
| Pay double | 0 | -$49,000 |
| Cheapest ingredients | 7 | -$44,000 |
| Prices x1.8 / x0.7 | 8 / 8 | -$58,000 / -$53,000 |
| Far too many staff | 8 | -$122,000 |
| Borrow and grow | 8 | -$74,000 |
| Sell up and start again | 8 | -$117,000 |
| Buy failing places with $200,000 | 0 | -$148,000 in year one |
| Open everywhere with $200,000 | 8 | -$260,000 |

No resale, restart, takeover or borrowing trick pays.

### Living through it: 30 games of two years (`tools/enjoyment.py`)

Median, with the lowest and highest game.

| | Day 30 | Day 90 | Year 1 | Year 2 |
|---|---:|---:|---:|---:|
| Questions asked so far | 23 (19-26) | 64 (55-72) | 237 (182-536) | 1,104 (457-1,497) |
| Times skipping was stopped | 1 (1-3) | 6 (3-8) | 21 (14-44) | 88 (32-125) |
| Kinds of event met | 15 | 21 | 28 | 31 |
| Longest wait for something new, days | 8 | 12 | 40 (24-86) | 85 (41-150) |
| Restaurants | 1 | 1 | 3 (1-7) | 6 (2-6) |
| Worth | $16,000 | $52,000 | $482,000 ($79,000-$766,000) | $1.16M ($226,000-$1.77M) |

First question: day 1. First upgrade: day 34 (6-180). First month in profit: day 60 (30-120).
Second restaurant: day 330 (150-540). None closed.

Ten years, 6 games: worth $5.7M ($2.1M-$6.2M). Only 2 new things happen after year five, and the longest wait for one is 1,360 days (419-2,049).
Skipping stopped about 70 times a year with six restaurants. It is nearly half that since (for-sale calls once for the company, one
lesson about prices for the whole company), measured on one game.

### The six careers, five years, one or two seeds each (`tools/careers.js`)

| Player | Worth | Finished |
|---|---:|---|
| One place, for the food | $1.2M-$3.0M | Legend (month 12-17), Chef (month 24) |
| One place, for the street | $0.6M-$1.9M | Legend 4 of 5 |
| Five kinds of restaurant | $0.9M-$1.3M | Restaurateur (month 27, one of two seeds) |
| Rescuer | $1.2M, or closed | Investor (month 28-57) |
| Franchise | $28M | Franchise King (month 58) |
| One place, hands off | $55,000-$224,000 | nothing |

Franchising was $84M in the same five years. Two causes: a downtown room's sales were assumed to repeat in every small town, and
a chain of a hundred had no head office. Now sales past $120,000 a month count for a quarter, and a fifth of royalties pays for the office.
$100M takes about nine years of franchising with a $150,000-a-month flagship, six with $240,000, and 25 with $75,000.

### Judgment calls

- Rent in the center is 15% of sales, 13% in business and nightlife, 10% suburban. A center restaurant clears about $60,000 a month, was $74,000-79,000.
- Tips are not modeled. (Overtime is, since the integration sprint.)
- **A raise**: refusing used to be free money. The ask is now 5%, once in 150 days a person; agreeing keeps them from looking elsewhere for nine
  months, refusing makes them three times as likely to go. Always agreeing costs about $5,000 a year against always refusing (16 seeds),
  with test players who replace leavers for nothing. A real one has to find somebody.
- Doing nothing still works for a year in seven of eight games. Kept: a first restaurant should forgive a slow learner.

### Weak spots now

1. ~~New things dry up in year two.~~ Mostly fixed, see "Years two to five" below. Year five is still thinner than year two.
2. **Careful play is never in danger.** Nobody taking the Advisor's advice closed in 30 games. Danger comes only from overreaching.
3. **A wine bar by the nightlife quarter** earns about $80,000 a month, well ahead of anything else.
4. **Franchising still dwarfs every other path in money.** It should win, but perhaps not by ten times.
5. Careers rest on one or two seeds each. Treat months as rough.

### Candidates to simplify

- **Eight kinds of Advisor message about capacity** (kitchen, brigade, slowpass, room, roomtight, floorstaff, walkouts, grow) could be one ("what limits you tonight"), with the reason underneath.
- **Ignoring and befriending the rival come out even.** Either make friendship worth something or drop a step from it.
- **The C# engine's rules**, apart from the drift tests: nothing plays them any more.

Nothing substantial was removed this sprint. The short-delivery "buy from the market" answer went because it never won
in 30 matched seeds (`git show 4f87658`).

## Years two to five (2026-12-31)

Streets that change and one long story at a time (`streets.js`, `years.js`). Same six players for five years, before and after
(`tools/enjoyment.py 6 5`, medians):

| | Year 2 | Year 3 | Year 4 | Year 5 |
|---|---:|---:|---:|---:|
| New things met, before | 20 | 4 | 3 | 2 |
| New things met, after | 39 | 24 | 21 | 10 |
| Longest wait for something new, before | 94 days | 142 | 176 | 315 |
| Longest wait for something new, after | 54 | 61 | 66 | 124 |

Questions asked over five years fell from 4,005 to 1,810: a big group no longer hears the same small questions from every restaurant.
Taking out the stories brings the drought back (227 days in year five, four games); taking out the streets does not (73). The stories do the work.

What a changed street does to one steady 40-seat restaurant (a month, one seed; "best" is the best of seven cards and five sets of hours):

| Street | Before | After, nothing done | After, best answer |
|---|---:|---:|---:|
| Offices leave | $22,900 | $16,900 | $20,200, another card, open all day |
| Hard times | $10,900 | $8,700 | shorter hours beat all day for the first time |
| Station opens | $10,200 | $9,700 | worth $7,600 more to a place that suits it, nothing to one that does not |
| The rest | | within $2,300 | the same answer as before: weaker than hoped |


Not measured: whether the stories are any good. Only a person can say. After about year six they run out.

## Integration sprint (2026-12-31)

**Why sensible play earned so much less than the Advisor.** Three gaps, none of them in the Advisor's favor on purpose:

1. The "sensible" player in the tests never grew: 26 seats and two cooks for a year while people were turned away. A player who knows
   the trade (tables when full, hours that suit the street, a better oven, a second place once the first stands) does as well as the Advisor.
2. **Opening hours were free money.** Two cooks and two servers could work 15 or 24 hours a day at full strength. All day earned up to nine
   times what dinner did. Now nobody has more than nine good hours, and the best hours differ by street.
3. **A good name could charge 2.3 times the usual price** for middling food, and stay liked. Now a dear plate has to be a good one.

Profit a month after four months, two cooks and two servers, before and after the nine hours:

| | Dinner | Lunch + dinner | Breakfast + lunch | All day | Round the clock |
|---|---|---|---|---|---|
| Suburb | 2,900 | 6,900 | -6,900 | 25,700 → 13,500 | 19,100 → -28,300 |
| City center | 9,000 | 22,300 | 13,200 | 43,700 → 29,500 | 44,500 → -15,100 |
| Nightlife | 12,400 | 18,800 | -8,100 | 30,000 → 17,700 | 36,700 → -20,300 |
| Business | -6,500 | 3,800 | 17,100 | 27,800 → 10,500 | 29,500 → -31,100 |

Price and ingredients, 26 seats with a full room, profit a month and the name it settles at:

| | Usual price | 1.4 times | Double |
|---|---|---|---|
| Good ingredients | 2,100 (0.73) | 11,200 (0.69) | 9,100 (0.47) |
| The best ingredients | | | 19,800 (0.87) |

What a year is worth (cash, kit and goodwill gained; median of eight games):

| | Before | After |
|---|---|---|
| Follows the Advisor every day | 181,000 | 380,000 |
| Knows the trade, never opens the Advisor | not measured | 363,000, and one in four goes under |
| Sensible, hands off | 77,000 | 73,000 |
| Befriends the rival | 69,000 | 65,000 |
| Does nothing | 51,000 | 54,000 |
| Double prices on ordinary food | | ruin, 8 of 8 |

The Advisor earns more than it did because its options are now tried before they are offered. Its promises were checked against the same
restaurant without the change: over 35 days they came to about 100% of what was promised, and about four in five were better than doing nothing.
**Still too generous:** a well-run place of 96 seats clears about $30,000 a month within half a year.

**Forecast**, expected guests over served (25 nights): with long walks 3.2 and 4.5 before, 0.9 and 0.4 after; ordinary rooms 1.3 to 1.6 before,
1.1 after. A one-cook opening with no floor plan is still about a third too hopeful.

## The first months, difficulty, projects and the bank (2026-12-31)

**How soon things happen.** Before is the sprint brief; after is six games of a new, attentive player over 200 days (`tools/pacing.js`), Standard.

| | Before | After | Target |
|---|---|---|---|
| First question | day 1 | day 1 | first minutes |
| First small improvement | none existed | day 2 (one game day 8) | days 1-3 |
| First project | about day 20 | day 8 | |
| First real upgrade | day 34 | day 1 to 57, middle 17 | days 7-14 |
| First profitable month | day 60 | day 30 in five of six | days 30-60 |
| A second restaurant that can be paid for with two months' costs to spare | day 330 | day 89 to 168 in five of six | days 90-180 |
| Small wins in the first month | none | 5 to 7 | |

The sixth game was a poor fit for its street (offices) and was still scraping by at day 200. That is allowed to happen.

**In real time.** Worked out, not played: a dinner is five game hours, so 100 seconds at 3 times, 50 at 6, 25 at 12. Add about half a
minute a night to read and decide at first, less later. `docs/playtesting.md` is how to find out if it is true.

| Played for | Watches most nights | Watches the important ones (weekends, openings) | Strategic, mostly skips |
|---|---|---|---|
| 5 minutes | Night 2: first question, first small thing bought | Night 2 | Week 1 |
| 15 minutes | Day 7, first good night | Day 7 | Day 30, first month's books |
| 30 minutes | Day 13, first project under way | Day 40: first habit, first regulars | Day 100 |
| 1 hour | Day 26 | Day 85 | Day 200: second restaurant |
| 3 hours | Day 110 | Day 260: second restaurant | Year 2, a group |
| 5 to 10 hours | Day 200 to 420: second restaurant | Years 1 to 2.5: first long stories | Years 3 to 5, a career well on |
| 20 hours | Year 2.5 | Year 5: most careers finished | Year 10 |
| 50 hours and more | Year 6: long stories run out | past the written stories | past the written stories |

Tedious in the first version and changed: watching at 1 times (it now starts at 3 and remembers), three weeks before anything to aim for, and
projects nobody could hand over. **Weakest stretch:** somebody who watches every night waits until about hour five for a second restaurant.
They should be nudged toward 6 times after the first month, not given money.

**Difficulty.** One year, matched seeds, gain in worth, and how many went under:

| | Relaxed | Standard | Realistic |
|---|---|---|---|
| Does nothing | 73,000 (0 of 4) | 58,000 (0 of 4) | 24,000 (2 of 4) |
| Doubles the staff on day one and never looks again | 89,000 (0 of 4) | 77,000 (0 of 4) | **-19,000 (4 of 4)** |
| Hires only when guests are being lost | 115,000 (0 of 8) | 95,000 (0 of 8) | 57,000 (2 of 8) |
| Knows the trade | 474,000 (0 of 4) | 393,000 (1 of 4) | 214,000 (1 of 4) |
| Follows the Advisor | 350,000 (0 of 4) | 360,000 (0 of 4) | 294,000 (0 of 4) |

Realistic punishes paying for hands before there are guests, and says so. **Weakness:** Standard forgives almost everything, and the Advisor
is still the safest way to play on every level. On Relaxed and Standard somebody who knows the trade beats it; on Realistic they do not yet.

**The economy, by restaurant and street.** Built up to about 60 seats, well staffed, known, at 1.35 times the usual price, lunch and dinner
(coffee and offices: breakfast and lunch). Profit a month, and margin:

| | City center | Business | Suburb | Nightlife |
|---|---|---|---|---|
| Fine dining | 53,000 (27%) | 26,000 (22%) | 46,000 (29%) | 51,000 (27%) |
| Neighborhood standard | 36,000 (20%) | 29,000 (20%) | 20,000 (17%) | 33,000 (20%) |
| Pizzeria | 24,000 (17%) | 21,000 (19%) | 14,000 (14%) | 19,000 (16%) |
| Broad card (36 seats) | 5,000 | 2,000 | 1,000 | 7,000 |
| Wine bar (34 seats) | 7,000 (6%) | -8,000 | 4,000 | 10,000 (9%) |
| Coffee and counter | 0 | 15,000 (12%) | -13,000 | -12,000 |
| Cheap and cheerful | 3,000 | 7,000 | -4,000 | -3,000 |

- The nightlife wine bar that cleared $80,000 a month now clears about $10,000 at 34 seats.
- Food is 13 to 25% of sales against 28 to 35 in the trade. Wages, rent, extra hands and running costs make up for it: margins are 14 to 29%
  where the trade sees 3 to 15. **Still generous at the top, deliberately not tightened again** until people have played.
- Coffee and cheap food lose on three streets of four. At 1.35 times the usual price that is partly the test: they are meant to be cheap.

**The bank** lent four months of whatever you were losing, so the worse a place did the more it was given: $444,000 to one losing $99,000
a month. It now lends against half of what your restaurants are worth, and never less than $30,000.

**Projects** past the first few: dead nights, bringing somebody on, and one standard everywhere, offered only to a place that has finished others.
A manager can be given projects altogether (Service tab), and then asks nothing.

**A failing restaurant** has one real fault. The offer shows a sign of it, an evening there names it, and each is put right with ordinary tools.

**Rushing.** Borrowing on day one to open everywhere goes under 4 times in 4 on every difficulty.

## The six careers, five years each (2026-12-31)

Four matched games each, following the Advisor and one ambition (three for the last row). Months at which the career's five steps were reached:

| Ambition, and how it was played | Its own five steps | Worth after five years |
|---|---|---|
| Chef: one restaurant, the best food | 3, 6, 8, 10, then the World's Table at 12 to 24. 4 of 4 | $1.5 to 2.4 million |
| Neighborhood Legend: one restaurant, run warmly | first at 9 or 10, done at 15 to 25. 4 of 4 | $2.0 to 2.7 million |
| Restaurateur: five kinds | done at 17 to 26 in three, four kinds in the fourth | $1.8 to 3.2 million |
| Investor: buying failing places | first rescue at 20 to 36; done at 43 in one, two or three rescues in the others | $2.5 to 5.7 million |
| Franchise King | 10 to 12, 24 to 29, 39 to 44, 46 to 52, done at 51 to 57. 4 of 4 | $13 to 21 million |
| Entrepreneur: a group and a franchise | four of five steps by 54 to 59; $100 million not reached | $16 to 20 million |

Nobody closed. Left alone for five years, one restaurant is worth $27,000 to $256,000 and finishes nothing (0 of 10).

- **Changed:** Legend could not be finished by somebody playing for the street (0 of 10) and was finished by somebody chasing food in 14 to 22
  months, because it asked for a standing only the best ingredients give. It now asks for 25 regulars of thirty visits and a standing of 75.
  Running a place warmly brings known guests back sooner; before, it did nothing for guests.
- **Changed:** making Investor your plan brings failing restaurants up twice as often.
- **Each now leaves something for good at its third step, and has a step after the last** (except Legend).
- **Changed: franchising paid 10 to 25 times anything else; now 3 to 5 times the next best.** Same seven games before and after: $27 to 62 million
  became $13 to 21 million, with the Franchise King's steps in the same months. A chain sold for nine years of its income, and now sells for up to
  four and a half. Growth tops out sooner. Head office takes 20% of your share, rising to 30% at 120 restaurants. A huge flagship travels less well
  (sales past $90,000 a month count a quarter). A chain nobody visits is run worse, so managers pay for themselves.
- **Open: $100 million is now a very long game.** About 22 years of franchising from one very busy restaurant (`probe-career.js`), against
  five steps in under five years for every other career. Either the goal or its last step is the wrong size.
- **Open: owning eight restaurants as well as a franchise adds nothing** over owning two or three ($16 to 20 million against $13 to 21).
- **Open: Legend comes to everybody.** Any good restaurant kept for two years finishes it, whatever the player was after.
- **Open: Chef gives four titles in ten months, then waits a year for the fifth.** The first four are too close together.
- **Open: one good restaurant has long quiet stretches.** Half of its days are more than six months after the last career step.
  Stories and projects fill them; whether that is enough is a question for people.

**How this sprint was tested.** 77 probes, 0 failed (one full run), then only wording and page layout changed, with the affected probes run
again. `dotnet test`: 300 passed, 14 skipped, before the last changes, none of which touch C# or a shared constant. No play to ten years, and only five-year games for careers.
