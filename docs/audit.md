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
prices: 1.0x $6k, 1.4x $13k, 1.8x bankrupt.

## Weak spots, most important first

1. **The default opening is under-priced.** The dishes' listed prices earn about half of 1.4x,
   and nothing early on makes that obvious.
2. **Ovens are a purchase, not a choice.** More and better always pays until the queue is gone.
3. **Overstaffing is the main way to lose money.** Extra cooks are pure cost; 6 cooks loses $29k.
4. **A mature restaurant is hard to hurt.** Doubling prices raises its profit. It goes bust from
   firing all but one server, or claiming quality it lacks.
5. **The middle months are quiet.** Once set up, the player mostly waits for awareness to grow.
   Competitions are the only regular event worth stopping for.

## Done since: the bar needs a bartender

Licensed, with a bar and alcohol listed, now costs a mid-level server's wage every open hour.
`tools/probe-bar.js` (180 days, six seeds) has it adding $113–177 a day on the nightlife strip,
$92–128 in grown city and suburban restaurants, and about nothing or a loss in the business
district and on a small suburban opening.

## Proposed order

1. Make list prices closer to what the street pays, so pricing is a choice from day one.
2. Running costs per oven that make a second one a judgment.
3. Something to decide monthly in the middle game (the proposed persistent rival,
   `docs/narrative.md`).

1 and 2 change balance across every concept, so they are proposals rather than done.
