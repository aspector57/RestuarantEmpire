# The rival — design

**Built** (`web/core/rival.js`, `tools/probe-rival.js`). The rival is one of four kinds (`RIVAL_TYPES`):
the old neighbor (friendship pays), the discounter (matching cuts drains them), the showman (hiring their
cooks hurts them), the perfectionist (spends more than they earn). Friends pass on private parties;
a closed rival's parties come to you; a buyout is a trading 32-seat restaurant, priced with two months of what its kind takes.

Two years, 4 seeds, cash plus the value of extra restaurants, in thousands:

| | befriend | ignore | fight | buy them out | open your own |
|---|---:|---:|---:|---:|---:|
| Suburban: neighbor | **96** | 87 | 84 | 12 | 95 |
| Suburban: showman | **91** | 81 | 83 | 57 | 79 |
| Suburban: perfectionist | 81 | 96 | 94 | 45 | **224** |
| Suburban: discounter | 69 | 70 | 87 | 30 | **122** |
| Nightlife: neighbor | 125 | 122 | 116 | 143 | **274** |
| Nightlife: showman | 118 | 136 | 117 | 103 | **251** |
| Nightlife: perfectionist | 128 | 87 | 103 | 127 | **322** |
| Nightlife: discounter | 104 | 125 | 110 | 92 | **189** |

Four seeds is thin: read gaps under about 15 as level. Expanding on a rich street beats everything, which is
the design. Buying out is worth it there and a mistake on your own suburban street.

One person who runs a restaurant near yours and stays for the whole game. It gives the middle game
something that happens every month, and replaces three anonymous things with one face: "somebody has
opened down the road", "an offer from somewhere else", and random names in competitions.

## Who they are

| Field | Meaning |
|---|---|
| Name, street | drawn once, from `COMP_RIVAL_NAMES` and your street |
| Concept | one of `CONCEPTS`; decides which of your guests they can take |
| Standing | 0-1, moves slowly, can fall |
| Money | a single health figure; they can struggle and close |
| Regard for you | -100 to 100, shown in words: hostile, wary, neutral, friendly, close |

They are not a second simulation: these figures move once a month. They draw from their own random
stream, so adding them does not reshuffle arrivals.

**They arrive** the first time you turn people away (today's trigger) or enter a competition,
whichever is first, and at day 180 regardless. They open smaller than you expect and grow on their
own luck, not in step with you. No catch-up.

## A move a month, announced before it lands

One move, at most one open at a time, with about ten days to answer. Doing nothing is always an
answer. Figures are starting values, unmeasured.

| Their move | When | You can | What changes |
|---|---|---|---|
| Opens near you | arrival | drop in (+regard) or ignore | their concept takes a share of matching guests |
| Cut-price fortnight | they are short of money | match, or hold | match: margin down. Hold: price-minded guests drift to them |
| Courts your best cook | hostile to neutral | match the wage, or let go | the existing staff offer, with their name; lost staff make them stronger |
| Enters your competition | standing near the tier's | enter, or skip | they are in the field with their real standing |
| Asks a favor: borrow a cook for a week | friendly or neutral | lend or refuse | lend for 14 days: you still pay them, your pass is slower, regard up |
| Offers to order together | friendly | join for 90 days, or not | ingredients 6% cheaper, but your cards drift alike and you split more guests |
| Bids for the pitch you are saving for | hostile, both can afford it | sign now at a premium, or let it go | they get the site, or you pay 25% more key money |
| In trouble | money low | lend, buy them out, or let them close | loan repaid with regard; buyout gives a second site cheaply with its staff |

A favor is returned: if your supplier fails or your cook quits and you are friendly, they cover once.

## What moves their regard

Only things that happened: opening on their street, hiring from them, beating them (more if
narrowly lost by them), price cuts aimed at them, favors done or refused, loans.

**Neither side wins outright.** Friendship costs capacity, lent money and the freedom to compete:
while friendly you cannot hire their staff or open next door without losing it. Hostility lets you do
both, and they do the same to you. Regard drifts back toward neutral, so either can be reversed.

## Fairness

- Every move names its cause: "they are cutting prices; they had a bad quarter".
- No move takes money or staff without a window to answer.
- No story gates anything. The rival never unlocks or forbids.
- Not in this version: them buying you out, dialogue, a second rival.

## Added while building

- **Money:** 0 to 1. A restaurant of yours on their street with a better name drains it; matching a
  cut and hiring their cook drain it too. Under a quarter they ask for help; at zero they close.
- **Your move:** offer their best cook a job (every 90 days). Regard -25, their standing and money drop.
- **A friend you help does better** (+standing), so lending is not free.

## Build order

1. The person, arrival, regard, competitions and the staff offer. Saved with the game.
2. Favor and cut-price fortnight.
3. Ordering together, the pitch bid, trouble and buyout.

**Test (`tools/probe-rival.js`):** play the same seeds as friend, fighter and ignorer. Profit,
wages or covers must differ by at least 10%, and none of the three may win on every seed and street.
If they play the same, cut it.

## For the room (ChatGPT)

Nothing needed at first. Later, the rival could be a guest who visits: an event like any other seated
party, flagged with their name.
