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
- **Open problem: money stops mattering after about a year.** One well-run nightlife restaurant grows to 96
  seats and holds $655k at day 365. Labor is 16-26% of sales and food about 20%; the trade runs near 30% each.
  Turning off staff learning, or regulars, does not change it. Not adjusted: it needs a decision.
- **Open problem: neglect is not fatal.** A player who only replaces leavers still ends two years with
  $88k-$256k.

