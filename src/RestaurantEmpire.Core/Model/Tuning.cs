namespace RestaurantEmpire.Core.Model
{
    /// <summary>
    /// EVERY NUMBER THAT DECIDES HOW THE GAME FEELS, IN ONE PLACE.
    ///
    /// Why this exists, and it is not tidiness. These constants were scattered across the
    /// dozen classes that use them, and each one is duplicated again in the browser build's
    /// JavaScript. That is two copies with no mechanism keeping them equal, and the drift is
    /// not hypothetical — the port has diverged twice, once on equipment speeds and once on
    /// `Markup`, which was ported by NAME rather than by definition and made every guest balk
    /// at every price.
    ///
    /// Two independent sources landed on the same fix. The parallel implementation
    /// (`HSpector1/Restaurant`) keeps a single `Tuning` file shared by its simulator and its
    /// forecaster precisely so the two cannot disagree. And Aaron brought back a suggestion
    /// making the same point — put the balance knobs in one configuration file rather than
    /// scattering them through the code.
    ///
    /// **The guard is `TuningDriftTests`, not this file.** Centralising the C# side is only
    /// half of it; what actually catches drift is a test that reads `web/pass.html` and fails
    /// when the JavaScript disagrees with the numbers below. A constant that lives in one place
    /// but is copied by hand into another is still two constants.
    ///
    /// These stay `const` deliberately rather than loading from JSON. Architecture Rule 2 is
    /// about CONTENT — recipes, furniture, equipment, events — which must be addable by writing
    /// a data file. Tuning is not content: changing `PriceToleranceExponent` is a design
    /// decision that wants a commit and a measurement, not a config edit.
    /// </summary>
    public static class Tuning
    {
        // ---- What a guest weighs when they judge a meal. Sums to 1.0. ----
        public const decimal FoodQualityWeight = 0.42m;
        // SPLIT, because being looked after is not the same as the food arriving quickly.
        //
        // Aaron: "the restaurant is maybe kinda ranked on a few things, like Vibes, Service, Food".
        // Four of the five already drove everything — Vibes is the ambiance weight, and Value was
        // doing more work than he realised — but SERVICE had nowhere to land. The floor lived in
        // staff-skill multipliers and one morale grumble, so "slow" could only ever mean "the kitchen
        // is slow" and never "nobody came near our table". Two different problems, two different
        // bills: one sends you to buy an oven, the other to hire.
        //
        // Taken OUT of the speed weight, 0.33 -> 0.22 + 0.11, rather than added on top. Part of what
        // guests called slow was always the floor, so this splits an existing number instead of
        // inflating the total and silently rebalancing everything else against the room.
        //
        // Drinks deliberately stays out: grade it and you invent a loophole where selling no drinks
        // means being marked down on nothing.
        public const decimal ServiceSpeedWeight = 0.22m;
        public const decimal FloorServiceWeight = 0.11m;
        public const decimal ValueWeight = 0.17m;
        public const decimal AmbianceWeight = 0.08m;

        /// <summary>Below this, a meal read as poor value. A CHANCE now, not a wall.</summary>
        public const decimal WalkAwayValueThreshold = 0.40m;

        /// <summary>
        /// Value is (1/markup) raised to this. At 1.0 there was a wide dead zone where raising
        /// prices cost nothing at all; squaring it starts resistance about a third over the
        /// designed price instead of waiting for double.
        /// </summary>
        public const double PriceToleranceExponent = 2.0;

        /// <summary>Share of their patience a guest is happy to spend waiting.</summary>
        public const decimal ComfortableWaitShare = 0.40m;

        /// <summary>A kitchen quotes a wait slightly under the truth, as kitchens do.</summary>
        public const int QuotedWaitOptimism = 95;

        // ---- The pass ----

        /// <summary>
        /// A cook works a LINE, not a pan. Modelling one cook as one plate forced a headcount
        /// that bankrupted every restaurant in the sweep — 0/100 profitable. Single biggest
        /// balance error this project has made.
        /// </summary>
        public const int PlatesPerCook = 2;

        /// <summary>
        /// How long a table is held for a sitting, BY DAYPART — and 35 minutes was not a
        /// dinner, it was barely a coffee.
        ///
        /// Aaron, from the outside and with no code: "think about how many people you can
        /// actually serve with 16 seats over 5 hours... an oven wouldn't really change that."
        /// At the old numbers a seat turned nearly seven times in a five-hour service, so
        /// sixteen seats could seat over a hundred people a night. Nothing does that.
        ///
        /// People eat lunch quickly and linger over dinner, so this varies — which also gives
        /// the opening-hours decision a second dimension, since a lunch service turns its room
        /// close to twice as often as a dinner one.
        /// </summary>
        public const int DwellBreakfast = 40;
        public const int DwellLunch = 55;
        public const int DwellDinner = 90;
        public const int DwellLateNight = 70;

        public static int DwellFor(Daypart daypart)
        {
            switch (daypart)
            {
                case Daypart.Breakfast: return DwellBreakfast;
                case Daypart.Lunch: return DwellLunch;
                case Daypart.Dinner: return DwellDinner;
                default: return DwellLateNight;
            }
        }

        // ---- Menu breadth ----
        public const int FreeMenuSize = 4;
        public const decimal ComplexityPerExtraDish = 0.09m;
        public const decimal MaxComplexityLoad = 1.65m;

        // ---- Hiring: what the market charges, and how wrong a CV can be ----
        public const decimal CookFloorWage = 12m;
        public const decimal ServerFloorWage = 9m;
        public const decimal CookSkillPremium = 16m;
        public const decimal ServerSkillPremium = 9m;
        public const decimal ScoutingError = 0.22m;

        // ---- Reputation. Rates are PER MEAL, and a night is a hundred-plus meals. ----
        //
        // The first version was ten times too fast: a busy restaurant moved a third of the way to a
        // new standing in a single day, which is a status effect wearing a reputation's clothes. Set
        // these against meals, never against intuition about nights.
        //
        // BUT "A HUNDRED-PLUS MEALS" WAS NOT THE GAME ANYBODY PLAYS. A sixteen-seat neighbourhood
        // restaurant does thirty, so the real rate was a third of what that note assumed, and the
        // result was the hole Aaron reported from two separate runs: "standing went 50 to 51 in
        // thirty days." Measured from a cold open, 0.00008 reaches a standing of 55 on DAY 130 and
        // never reaches 70 inside a year. A number that cannot move is not a reputation, and it left
        // the whole game with nothing accruing -- no reason to spend the $21,000 in the bank.
        //
        // 2.5x, AND THAT IS AS FAR AS IT GOES WITHOUT A BETTER MODEL. Measured on the cold open: a
        // standing of 55 now arrives on day 50 instead of day 130, so the first star is reachable in
        // about two months rather than never. Standing still settles near 67 and never reaches 70,
        // because it converges on how good the meals actually ARE (satisfaction ~0.70 here) rather
        // than on the ceiling -- so the upper stars demand a better restaurant, not more patience,
        // which is the entire point of having them.
        //
        // THE LIMIT IS SET BY TWO TESTS, not by taste. 0.0005 broke both; 0.0003 still broke one.
        // CuttingCornersDoesNotCraterYouOvernight asserts a single bad day costs under 0.05 AND that
        // a month costs more than eight times a day -- which together require the decay to still be
        // roughly LINEAR across thirty days, and that is only true while the rate is small.
        //
        // Both tests are built on BUSY restaurants, and that is the real shape of the problem:
        // reputation moves per MEAL, so a hundred-and-fifty-cover room builds a name five times
        // faster in DAYS than a thirty-cover one. No single per-meal rate is right for both.
        //
        // The proper fix is to move standing once per NIGHT against the night's average satisfaction,
        // which makes it volume-independent -- quality decides your standing, volume decides your
        // AWARENESS, and word of mouth already handles the second. That is a model change across both
        // implementations and six tests that call RecordMeal in tight loops, so it is a separate piece
        // of work. This is the honest ceiling until then.
        //
        // The 2.5x ratio between bad and good is kept: a reputation comes down faster than it goes
        // up, and the interrupt that warns about it says so in as many words.
        public const decimal GoodNewsRate = 0.0002m;
        public const decimal BadNewsRate = 0.0005m;
        public const int MealsToBecomeKnown = 12000;
        public const decimal UnknownTrafficShare = 0.35m;

        // ---- Word of mouth: HOW you become known, not just how fast ----
        //
        // Awareness used to be a pure meal COUNTER, so a restaurant became famous on exactly
        // the same schedule whether it was any good or not. Measured over 400 days: a
        // well-run kitchen and one on budget stock with a single cook both hit 100% known
        // within two days of each other. Standing differentiated them (42 against 24);
        // awareness did not differentiate them at all.
        //
        // Restaurant Empire 2's manual states the rule this project should have had from the
        // start: "the more completely satisfied customers there are, the higher your customer
        // awareness", and "100% satisfied customers are your best source of advertising."
        //
        // So a meal now spreads word of mouth in proportion to how much it pleased. The floor
        // exists because being fed at all is worth SOMETHING — you were there, you told
        // someone. Reaching the delight mark scores a full 1.0, which means the old pace is
        // now the BEST case rather than everybody's case: a great restaurant becomes known
        // exactly as fast as before, and every worse one takes longer.
        //
        // This is a modelling fix, not a difficulty dial. It closes the same defect this
        // project keeps finding — a value that is computed, and then not read on the side of
        // the decision it exists to inform.
        /// <summary>
        /// What each further thing on a plate is worth against the one before it. The second
        /// good idea on a dish is worth less than the first, which is what stops "add
        /// everything" being the answer before the category ceiling is even reached.
        /// </summary>
        public const decimal ExtraDiminishing = 0.62m;

        // ---- What it is like to work here ----
        //
        // Both Restaurant Empire games tie morale to wages and hours, and let low morale both
        // slow people down AND generate complaints of its own. That second half is what makes
        // it a decision rather than a tax: an underpaid dining room is not merely cheaper, it
        // is visibly worse to sit in, and the player can see which it is because the complaint
        // says so.
        //
        // Paying the going rate lands at 1.0 and nothing above it buys more — deliberate, so
        // the lever is avoiding a bad wage rather than bidding for a bonus, and paying over
        // the odds never becomes a mechanical optimum. Underpay 20% and morale halves.
        public const decimal MoraleFloor = 0.15m;
        public const decimal MoraleDrift = 0.18m;
        public const int MoraleComfortableHours = 6;

        // ---- How full the room LOOKS ----
        //
        // Aaron's call, and it fixes a one-sided decision. Seats were a pure ratchet: too few
        // cost you covers, too many cost only the price of the chairs. Measured, profit peaked
        // at 30 seats on the nightlife pitch and fell to $164k at 100, and nothing ever said
        // why. *"Unless we can have customers say something like, this restaurant is so empty,
        // and it impacts their experience?"*
        //
        // Being quiet is forgiven up to a point — a new place is quiet because nobody has
        // heard of it, and punishing that would punish the opening. A full house gets a small
        // lift, far smaller than the penalty: this is a mistake to discover, not a bonus to
        // farm. Deliberately NOT warned about in advance, per Aaron: "discovering you
        // overbuilt should be part of the game."
        public const decimal RoomFeelsDead = 0.20m;
        public const decimal RoomFeelsThin = 0.45m;
        public const decimal RoomFeelsBuzzing = 0.70m;
        public const decimal RoomBuzzLift = 0.06m;

        // WHAT A CAVERNOUS ROOM SCORES, and this was 0.55m — exactly GrumbleThreshold.
        //
        // The complaint fires on `room < GrumbleThreshold` against `comfort * feel`, so with
        // decent chairs (comfort 1.0) a completely empty room landed ON the bar and never
        // cleared it. "This place is dead" could only be said when the FURNITURE was also below
        // par — a different complaint with a different fix — which left the emptiness penalty
        // depending on something unrelated to emptiness. Found from Aaron's 6,064-day run the
        // other way round: the complaint fired constantly on a restaurant turning away 140
        // covers a night, because it was being judged on occupancy at the arrival instant rather
        // than on how full the room ever gets. Fixing that aim exposed this knife-edge.
        public const decimal RoomFeelsDeadScore = 0.45m;

        // AND AN EMPTY-LOOKING RESTAURANT IS ONE PEOPLE WALK PAST. The room score alone only
        // disappoints the people already inside, and the room is the smallest satisfaction
        // weight on purpose, so overbuilding cost about $5k a month -- narration rather than a
        // consequence. Given two places you have not tried, you pick the busy one.
        //
        // SELF-REINFORCING, SO CAPPED HARD: quiet begetting quiet is a death spiral, and this
        // project has shipped one of those and had to take it out again. Looking dead costs
        // 15% of footfall and can never cost more, so a bad patch makes digging out slower and
        // never impossible. Measured in isolation on the nightlife pitch: a correctly-sized
        // room moves 0-1%, a hundred-seat room loses 10%, a hundred-and-forty-seat room 23%.
        // ---- The bills nobody puts in a restaurant game ----
        //
        // The cost side was missing most of a real P&L, and that -- not any single mechanic --
        // is why doing nothing paid. Measured on the testbed: food 27%, labour 30%, rent 19%,
        // leaving 27% of revenue as profit against a real restaurant's 3-6%. The gap was not
        // anywhere clever; it was the dozen ordinary bills, none of them interesting alone.
        //
        // NOT a difficulty dial. Every line is a real monthly cost sized against the trade's
        // own figures, and each scales with something the player controls, so growing badly
        // costs more than growing well. Together they come to 12-15% of revenue, which is what
        // the trade reports as "other operating costs".
        public const decimal CardFeeShare = 0.026m;
        public const decimal UtilitiesPerKitchenUnit = 46m;
        public const decimal SuppliesPerCover = 0.55m;
        public const decimal AdminBase = 420m;
        public const decimal AdminPerHead = 38m;
        public const decimal PayrollTaxShare = 0.11m;
        public const decimal UpkeepShare = 0.008m;

        // HOW MANY PLATES IN A HUNDRED HAVE TO BE CALLED SLOW before the advice says the kitchen
        // is SLOW rather than SMALL. Two different problems that looked identical from the
        // outside: the existing advice only fires when a station is the binding constraint, which
        // is a question about how many units you own. Aaron's day-6064 restaurant was binding on
        // the ROOM at 11 covers an hour against a pass rated 17 — and still had "the food took
        // too long" as its worst complaint on nearly every one of six hundred days, because his
        // second-hand oven turned a nine-minute pizza into a twelve-minute one. The advisor said
        // "nothing here is broken", which was true of its capacity model and false of his night.
        //
        // Measured at 0.16 on that save, sustained. One night is noise, so the advice reads a
        // fortnight.
        public const decimal SlowPassComplaintShare = 0.10m;

        // A REPUTATION HAS TO BE WORTH SOMETHING WHEN YOU ARE ALREADY FULL.
        //
        // Standing used to buy exactly one thing: how many people had heard of you. That is worth
        // nothing once more people want a table than you own seats, and Aaron's 6,064-day run
        // proved it the hard way. He moved to the cheapest stock in the game while still
        // advertising his ingredients, drove his standing from 78 to 14, watched walk-ins fall from
        // 183 a night to 86 — and MADE $71 A DAY MORE, because he could only seat 44 either way
        // and the whole punishment landed on people already being turned away at the door.
        // Wrecking your reputation was profitable. So was lying about your food.
        //
        // So a name now buys two things that still bite at a fixed number of covers:
        //   WHO comes  — CustomerArchetype.Fame is how much a crowd picks a restaurant for its
        //                name. An influencer is there because of it; a local is there because it
        //                is nearby. Swing scales that, Floor stops a bad name erasing a crowd.
        //   WHAT THEY PAY — a party's price sensitivity is DIVIDED by the price tolerance below,
        //                so a famous restaurant faces a more forgiving version of the same guest.
        //                This half is the one that carries the money: crowd mix alone moved
        //                revenue per cover by 2.5% and nothing else, because standing reached the
        //                decision to COME and never the decision of what to PAY.
        //
        // Neutral is the standing at which a name pulls nobody either way, so a middling
        // restaurant behaves as it did before any of this existed and the balance already measured
        // still holds. Measured after: reputation is worth 48% of profit at his prices, and the
        // cheap-and-dishonest route went from +$71/day to -$52/day.
        public const decimal NamePullNeutral = 0.50m;
        public const decimal NamePullSwing = 1.20m;
        public const decimal NamePullFloor = 0.15m;
        public const decimal NamePriceSwing = 0.30m;
        public const decimal NamePriceFloor = 0.60m;

        // THE ROOM COSTS MONEY TO KEEP. Aaron: "I bought as many seats as I could, didn't
        // hire, and we crushed it with one server." He was right, and the reason was that
        // seats and floor space cost you ONCE and nothing thereafter -- a 2,620 sq ft dining
        // room ran on the same bills as a 900 sq ft one, so spending every spare dollar on
        // tables was free. A big room is heated, lit, cleaned and maintained whether or not
        // anybody sits in it.
        public const decimal FloorCostPerSquareFoot = 0.42m;
        public const decimal SeatUpkeepPerMonth = 3.10m;

        public const decimal DoorAppealFloor = 0.85m;
        public const decimal DoorAppealCeiling = 1.05m;

        /// <summary>Below this, a component of the meal is worth complaining about.</summary>
        public const decimal GrumbleThreshold = 0.55m;

        public const decimal WordOfMouthFloor = 0.25m;
        public const decimal WordOfMouthFrom = 0.40m;
        public const decimal WordOfMouthDelight = 0.85m;
        public const decimal WorstTrafficMultiplier = 0.60m;
        public const decimal BestTrafficMultiplier = 1.40m;

        /// <summary>The three ceiling shares sum to exactly 1.0, so a perfect score is reachable.</summary>
        public const decimal CompetenceCeiling = 0.42m;
        public const decimal AmbitionFromIngredients = 0.50m;

        // ---- Forecasting ----

        /// <summary>
        /// Party sizes are 1/2/3/4/5-7 at 15/45/20/15/5 percent, which averages to this.
        /// </summary>
        public const decimal AveragePartySize = 2.55m;

        /// <summary>
        /// The share of a kitchen's theoretical throughput a real service gets. Guests arrive
        /// in clumps, so waits build long before utilization reaches 100%.
        ///
        /// WAS 0.75, AND THAT NUMBER WAS BUNDLING TWO THINGS. Clumping is one; the other was
        /// the pass cooking plates for tables that had already walked out, which burned the
        /// constraint and never reached anybody. Once abandoned plates come back off the
        /// board (KitchenPass.Abandon), that second loss is gone, and charging for it twice
        /// made the forecast under-predict every kitchen-bound night by 17-30%.
        ///
        /// Measured rather than picked: the pass now converts about 94% of its theoretical
        /// station ceiling. This is deliberately set BELOW that. Sweeping the constant, error
        /// keeps falling to about 0.95 and then goes flat — flat because past that the
        /// kitchen stops being the binding ceiling at all, so a value in there would be
        /// fitted to the test rather than to the model. 0.90 keeps a real clumping haircut,
        /// lands median forecast error at 11% (it was 12% before any of this work), and
        /// leaves the projection slightly conservative, which is the right direction to be
        /// wrong in for a number the player plans against.
        /// </summary>
        public const decimal PracticalCapacity = 0.90m;
    }
}
