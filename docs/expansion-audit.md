# Expansion, and the Chef's first month: what the numbers say

Claude, January 2, 2027. ChatGPT built the four expansion systems and their artwork; this is the independent check. Simulations, not people.
The operator in the long runs is competent, starts with about $500,000 and a name people know, so read the **comparisons** between rows. The totals are far above what a first-time player would see.

## Changed

| Found | Now |
|---|---|
| **Signing and selling on the same day made up to $43,281.** 48 of 176 deals did it. The buyer paid for the landlord's floor and for key money nobody had paid | 0 of 176. Checked on every signing by `probe-markets.js` |
| **"Lower upfront" was free, and "Lower rent" bought nothing.** They moved the monthly minimum, and after a year rent is nearly always a share of sales. Four leases, three offers each: identical rent | They move a fixed sum on every month's rent, whichever way it is worked out. Less today breaks even after 10 to 16 months, more today after 16 to 22 |
| **Forecasts ran $2,600 a month too low**, and were inside their own range 44% of the time. They used the average of the card, not what people order | Off by $380. Inside the range 73%. Right about profit or loss 87% |
| A rival in Jersey City took guests, and offense, in New York. Street news crossed cities too | Each city has its own |
| A 130-seat hall hired 29 cooks for work that 5 to 7 do. The Advisor spoke of prices, then of selling | It says how many could do the work, and offers the one to let go. Followed in the same game: 21 cooks to 7, still 490 guests a night, profit a night $1,147 to about $3,900 |
| The Advisor put a dish back for a regular, never bought its ingredients, and three days later said nobody had ordered it in two weeks | Putting a dish back buys what it needs, and a dish gets its two weeks |
| A group's save grew without end: four restaurants reached 5 MB after two years, about all a browser holds | About a third smaller (four restaurants after 240 days: 2.6 MB, now 1.8). What was said at each table is kept for a week, not forever. No rule read it |
| Mrs. Okafor, who opens The Heir's first night, was never met in about one game of nine: no free table, and not due again until her scene had gone | Somebody who has come for years and finds no table tries again the next day. Met in 300 of 300 games. Found because a browser test failed once; `probe-firstguest.js` watches it |

## Answers to what was asked

**Does a dearer building pay?** Mostly, and not always, which is right. Same market and concept, after a year: the corner beat the side street in 90 of 96; the hall beat the corner in 57 of 112.
A side street is the cheap way in (about $12,000 to $15,000), not the best way to get rich.

**The hall is the real choice, and the district decides it.** Typical year: hall $313,000, corner $346,000. The hall won 25 of 28 in nightlife districts and 20 of 28 in city centers, and lost 23 of 28 in business districts and 21 of 28 in suburbs. It is also the riskier one: 19 of 112 halls lost money over their first year.
I suspected the halls only looked bad because my simulated owner hired too many cooks. I ran all 112 again with an owner who does not, and the answer did not move ($319,000 became $313,000).
**It can go wrong:** 43 of 320 leases lost money over the first year, and one of nine three-year games went bankrupt (a 130-seat hall with far too many cooks).

**Do different concepts win in different markets?** Yes. Best of seven in 16 markets: fine dining 6, cheap and cheerful 5, wine bar 4, neighborhood standard 1. Nightlife wants fine dining, business districts cheap and cheerful, city centers wine bars.
Two cautions: fine dining has the best typical year of all seven, and the broad card is never best.

**Do cities differ?** Yes in amount, hardly in kind. The winning concept is usually the same in all four cities, and New York is simply the richest. Cities change how much, districts change what.

**Are acquisitions sound?** They pay. Bought for $40,000 to $100,000, 15 of 16 earned it back within the year and one lost money (a coffee counter in Jersey City's suburbs). Buying and selling the same day loses $35,000 to $89,000. **Turning one around and selling after 90 days does pay:** 11 of 16 would then fetch more than they cost, by up to $196,000. That takes three months of running it well, so I left it; it is the Investor's career.
**But the $300 inspection is always right.** It took $1,500 to $8,800 off all 16 prices. Nothing argues against it.

**Is wealth too easy?** For a competent operator, yes, as before expansion. A hall makes up to about $1 million in a year; the best old street made $685,000 under the same operator. Time does push back: over three years the landlord's minimum rose by half to two and a half times and monthly profit usually falls by a fifth to two thirds. A group of four added $1.5 million to its cash in its second year and $0.8 million in its third.

**Does it fit the rest of the game?** All three careers sign, buy, trade on, save and reload with the story intact and the books balanced. The code that offers the keys to a second-in-command runs for bought and leased places alike, but no offer came up in these runs, so **delegating an expansion restaurant is not proven**. Old saves open the desk. In the built game: `node tools/market-test.js [folder for pictures]` signs in Chicago, buys in New York, stands in both rooms, saves and reopens, with the network off.

## The Chef's first month

**I said earlier that nearly all of the fall from $38,700 to $29,100 was the formula. That was half right.**

- **The formula does amplify.** A buyer pays about four months of profit and never less than nothing, so $1,800 less a month becomes $6,000 to $7,000 less worth.
- **The profit fall is real.** About $1,800 a month over 150 matched pairs (give or take $450). The calmer month has fewer paying moments, and wages run higher because the conversation about letting Wren go comes up less.
- **It is timing, not damage.** By day 90 there is no measurable difference in worth, cash or guests, and nobody closed.
- **Changed:** one-off money, such as a party, no longer counts as monthly profit when a restaurant is valued.
- **The Entrepreneur had lost a talk.** The one about suppliers and prices came too late for most players and was heard in 10 of 30 matched games. Now 60 of 60. Hearing it is worth a few hundred dollars a month in food, to a player who takes the first answer.
- The Heir shows no change that can be told from luck.

I did not tune the formula to bring $38,700 back. A young restaurant with thin profit is worth little, and that is true.

## For Aaron to decide

1. **The inspection.** Keep it as good homework that always pays, or give it a cost in time: two days, in which somebody else may buy the place? I suggest the second, for dear businesses only.
2. **The four old quick-open buttons.** A Jersey City corner has about 40% more passers-by than the old City Center for 8% more rent, so they are now the worse door to the same thing. I suggest removing them once you have played the desk.
3. **Should cities differ in taste?** Today mostly in price. This is ChatGPT's to design: it would make New York against Miami a choice and not a ranking.
4. **Is this much money right?** I would not touch it before you have played.

## Still open

- Watch a second-in-command take over an expansion restaurant from offer to report.
- Forecasts for bought fine-dining rooms are too hopeful, and for bought wine bars and coffee counters too careful.
- Most new leases lose money in their first month. That is the game's design (about 36 seats to live), but the screen shows a red number on nearly every card. Words or a 90-day view would help.
- Ten restaurants still nearly fill a browser's storage. The desktop app has no such limit.
- The built file is 84.5 MB, and GitHub refuses 100. New art should be a separate file in the desktop app.
- Known before and not touched: hair dye on one guest, groups of four hear good news less often, days 15 to 30 are a quiet day short, and an Advisor-only game ends small.

Method: 320 leases for a year, the 112 halls among them twice; 72 further deals for a year; nine games of three years; 352 openings against their forecast.
