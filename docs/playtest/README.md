# Saves to play from

In the game: **Load game > Bring in a saved restaurant**, and choose one of these. There are three save places, so bring in up to three at a time and delete one you have finished with.

- `1-a-face-you-know.json`: Sunday's, day 15, seed 11. Play or skip the next day: somebody comes back for the first time.
- `2-the-usual.json`: Sunday's, day 60. Play or skip the next day: the same guest becomes a regular, and their page is finished.
- `3-a-night-off.json`: Corner Slice, day 62. Nadia Okafor is your second. Choose Leave Nadia in charge tonight, and read the report in the morning.
- `4-four-restaurants.json`: 4 restaurants, day 101. See what reaches you, and what the people in charge dealt with.

Made by `python3 tools/playtest-saves.py`; nobody has played these days by hand.

### Expansion test

[5-expansion.json](5-expansion.json) starts Sunday's with extra test capital and high awareness. Import it after rebuilding with the expansion branch. Between services, open **Properties → Expansion** or **Explore markets**. The existing four quick-opening buttons are separate and still open immediately.

1. Select Coffee and counter and Business District. Compare the same transit corner across all four cities. Scout Jersey City and pin the side street, corner and hall. Compare guests with monthly results. Change the concept and see whether the more expensive corner earns its rent.
2. Research a lease. Compare lower upfront with lower rent, try a double discount, then review or walk away. Less today adds a fixed sum to every month's rent, more today takes one off; the screen says after how many months the two are even. No fee for a lease quote.
3. In New York's Business District research the trading business. Buy the $300 inspection once, read the kitchen report, request a credit and review the acquisition. The credit changes the price. The equipment still needs attention.
4. Sign one deal, reopen the save and check cash, staffing, the Properties screen and the original restaurant. A completed listing should stay off market.
