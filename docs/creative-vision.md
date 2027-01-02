# Restaurant Empire | Creative vision and development plan

**Engine evaluation.** Keep expansion and restaurant management playable while testing a single Godot dining room against the existing client. Preserve saved businesses and identical service rules. Judge the room by whether the player can follow a server, notice a problem and see the guests react. See [the replay study and decision criteria](godot-room-study.md). No engine change has been approved.

**The player builds a restaurant empire.** Start with a room full of problems and people worth knowing. Learn what makes that place work, decide who can run it without you, then decide what to build, buy or rescue next. Years later, the player should remember the server who became a partner as clearly as the day the group earned its first million.

This is a living design brief for Aaron, Claude and ChatGPT. It records the conversation through January 2, 2027. The latest review uses `ae83547`. Earlier design notes reference `05768b5`. Check the latest branch before implementing. **Direction** records the product priorities. **Proposals** are designs to test. **Open** items still need a decision. A roadmap entry does not establish that a feature ships or authorize a change to existing careers.

**Standing instruction from Aaron.** Update this document whenever we develop a new creative direction, settle a design question or revise a proposal. Keep the rationale, owner and next test alongside the change. If a proposal is superseded, mark what replaced it. Use the latest integrated copy when available.

**January 1 update.** [Empire progression and a living competitive world](#empire-progression-and-a-living-competitive-world) expands the plan from one room to 50+ locations. Start by testing the second restaurant and its effect on the first. This is design work. Implementation remains open.

**Expansion update.** [Business expansion](#business-expansion--from-a-vacant-storefront-to-opening-night) covers scouting, concept design, negotiation, takeovers, opening night and geographic growth. Prototype one decision from shortlist to the first weekly report. This expands the design without changing the game rules.

**Aaron’s expansion feedback.** Market research, varied properties within each neighborhood, negotiating deals, acquiring struggling restaurants, designing original concepts, geographic expansion and evolving neighborhoods are approved creative directions. Specific mechanics and tuning remain proposals. [Market research and building choice](#market-research-and-building-choice) adds the requirement to compare different properties within a neighborhood and understand the payoff from higher rent.

**Next session:** Start with [the permanent handoff](session-handoff.md) for the six workstreams, [overnight build brief](session-handoff.md#overnight-brief-for-claude), test plan and [creator concepts](session-handoff.md#creator-visual-references). Update both documents as work lands. The visual targets use forest green, ivory and gold beside a large preview. They are proposals for review and stay outside the runtime.

## Expansion priority · January 2, 2027

Aaron wants work on city selection, real estate research, lease negotiation and acquisitions **before** personal playtesting. No need to wait for the cook-off or Bologna to start these four. The first source implementation lives on `chatgpt/expansion-markets` off Claude’s overnight build. See [the playable scenario](playtest/README.md#expansion-test) and [market rules](../web/core/markets.js). The generated 3D build still requires integration.

**What landed in source.** Properties → Expansion adds four city profiles, four district templates in each, three lease options and one existing business per district. Use the seven existing concepts, compare three pinned plans, see demand, capacity, monthly costs and sensitivity to volume, counter on rent or key money, inspect a business and request an evidence-based price credit. The seller’s defect follows the acquisition. Contract terms, inspections and closed addresses survive saves. The screen offers a separate review before spending, with an explicit exception for the optional $300 inspection.

**Design choices for testing.** Jersey City is the assumed home market for existing restaurants. New York, Chicago and Miami are the first alternatives. Street names and all prices and traffic profiles are fictional balancing inputs. A small shop costs 42% of the district minimum before the city multiplier, with rent on sales still applicable. Browsing is free and inspections here are immediate. The existing Investor story keeps its two-day visit. An opening forecast repeats a representative day, holding staffing constant. It excludes surprise repairs, financing, taxes and growth. The range tests ±20% volume subject to capacity. Costs and attendance are estimates, not historical records.

**Expansion presentation.** `chatgpt/expansion-visuals` includes the market implementation. Browse four illustrated skylines like a franchise expansion draft. Compare the same transit corner across cities before scouting individual spaces. Use projected guests, rent and capacity to explain why a bigger room might earn its keep. Pin properties for comparison and review the negotiated terms before signing. The four views share one image bundled for offline play. Keep the city outside the window and in the scouting screen. No driving or free-roaming city is planned.

**Next iterations.** Test actual results against forecasts, especially coffee and acquisitions. Show dated local research, market-specific brand familiarity, seller histories and explicit keep/rebrand choices. The inventory is fixed. No turnover, independent city calendars or competing bids on these listings yet. District-level changes and named rival logic still use the old street templates. Separate cities no longer share the same player-owned foot traffic pool. Keep older saves, the legacy quick-open path and the Investor rescue rules intact.

## January 2 handoff

**Reply from Claude:** [vision-review.md](vision-review.md) has the event audit, what is missing, what to reuse and a proposed order. It waits for Aaron's decisions.

**Creative response.** [First month, first memory and a wider world](first-month.md) contains the proposed pacing windows by beat ID, first scrapbook entry, room and away lines, four seasonal treatments and Bologna workshop. The [single tutorial](../web/core/tutorial_steps.js) now has step data. Claude integrates the presentation and removes duplicate guides. The roadmap below remains subject to Aaron’s decision. No generated game files are included here.

**New direction from Aaron.** Start new games with [Create Your Owner](#create-your-owner), then carry that identity into the restaurant. The restaurant creator and its customization options are approved, including the ability to revive an earlier brand for an anniversary.

## Start here, Claude

1. Confirm the current integration branch and reconcile this brief with the latest pacing audit, tutorial handoff and work in progress. Flag conflicts and existing features we can reuse.
2. Keep expansion and delegation on the active schedule throughout. Identify the next consequential decision a player faces after stabilizing one site, then test whether running five still feels manageable.
3. Agree on what a saved memory contains and how the interface reads it. Start with one early event that can be earned even during a losing week. Stage existing moments before increasing the number of requests.
4. Begin travel and seasonal design now, in parallel. Identify the smallest playable version of each, what existing systems cover, and what requires new work.
5. Return a proposed division of files, dependencies, pacing findings and decisions for Aaron. Keep the Neighborhood Legend rules intact pending that discussion.

## Product direction

### Create Your Owner

**Aaron’s direction, January 2, 2027.** Start a new career or sandbox with a sports-game-style character creator. Put a finished, editable adult owner on screen immediately. Let the player pick a preset and continue in seconds or design their own character before choosing a background and restaurant. Returning players load straight into their save.

**Proposed opening screen.** The owner stands at the pass in a warmly lit, empty restaurant. Place an editable name and a row of preset portraits alongside the model. **Use this owner** accepts the current look. **Customize** opens a small set of visual choices. Rotate the model, switch between a face close-up and a full-length view, and check the character in dining-room lighting. Keep the current selection when moving back a step. No character stats to allocate here.

| Category | Starting options to test |
| --- | --- |
| Character | Male and female owner options with several complete looks for each |
| Face | Four distinct faces per starting model, selectable by portrait |
| Skin tone | Eight swatches spanning light to deep, previewed on face, neck and hands together |
| Build | Three visual weight and body build choices, shown as silhouettes without numerical scores |
| Hair | Short, long, tied back, curly, close-cropped and shaved choices, colors and optional facial hair |
| Outfit | Chef coat, rolled sleeves and apron, casual tee, or a tailored jacket. Pick colors and optionally add the restaurant logo once it exists. |

**Independence matters.** Select face, skin tone, build and clothes separately. Changing an outfit keeps the face. Changing skin tone keeps the hair and features. Lock favorite choices before randomizing the rest. Every look can take any career or ambition. Appearance has no effect on cooking, leadership, starting money, customer reactions or hiring. Staff members keep their own identities. Career decisions determine who runs the kitchen.

**Make it feel like my save.** Use the same person in the save slot, owner profile, opening-day keepsake, relevant service scenes, competition podium and press coverage. Do not place the owner in two rooms on the same night. A player can change clothes or hair later. Retain the original appearance IDs for milestone portraits when available. For older saves, offer an optional profile edit without resetting progress.

**Asset and test plan.** The current room already handles male and female characters and material recoloring. Verify combinations on the current rigs before promising independent face or body swaps. The quantities above are design targets. Start with reusable meshes, tint options and compatible garments, measuring file growth against the 83 MB build. Save appearance IDs and colors, without portrait images. Test seams, sleeves, aprons, hair and hands while turning, reaching and walking. Reopen a save, change clothes, switch locations and check the same owner remains recognizable.

### How players see the city

**Aaron’s direction.** Use real cities with fictional restaurants, owners and competitors. The restaurant is the main playable space. From inside, players can see a small stretch of street and a few neighboring storefronts. There is no open-world exploration, outdoor player movement or driving. City choices and launch locations remain open.

Make that small view worth watching. A “For Lease” sign across the street can come down, renovation work can begin and a former chef’s name can appear above the door. Morning commuters, a line at a rival’s counter, rain against the glass and holiday lights communicate local conditions while the player watches service.

Manage the wider city through listings and reports, with an optional map view for comparing districts, rivals and properties. Select an owned location to switch directly to its room. A scouting visit can open a fixed property view or inspection report. Culinary travel can cut straight to a hosted experience. No route planning or travel controls are needed.

**Design check.** Can a player notice a nearby change, research a distant site, sign a lease and switch restaurants without controlling a character outdoors or needing the map?

### Principles

- **Grow the business throughout the game.** Keep pricing, menu economics, staffing, suppliers, cash, financing, reputation, service capacity and construction consequential. Expansion should change what the player does.
- **Make a shift worth watching.** A player who touches nothing for a minute should still see relationships and a functioning restaurant.
- **Give players something to anticipate.** Let them see a date, prepare for it and decide whether it fits their plans.
- **Remember their choices.** People, places and keepsakes should reflect the actual save. Give struggling owners stories worth telling too.
- **Let success open new experiences.** A trusted manager makes a trip possible. A successful trip can inspire the next restaurant.
- **Leave room to breathe.** Some of the best moments ask for no response and award no bonus.

### The empire at every scale

| Stage | Decisions the game should support | What to test |
| --- | --- | --- |
| First room | Fix the bottleneck, develop a signature dish, change hours, hire or train, customize the space | Can players explain why last night went well or badly and choose their next investment? |
| Second location | Promote a manager, choose a concept and market, open from scratch or take over a struggling site | Is there a real tradeoff between strengthening the flagship and expanding? |
| Restaurant group | Delegate routine choices, compare locations, share talent, acquire and rehabilitate sites, own real estate, develop brands and franchises | Does the owner make group decisions without answering the same request at every site? |
| Established empire | Compete with other groups, expand internationally, develop successors, sell or retain the original restaurant | Do the people and business built over years affect the final decisions? |

These are experience goals. Audit existing multi-site, rival, property, franchise, build and takeover systems before adding mechanics. Keep the original room emotionally valuable even when selling it makes financial sense.

## Empire progression and a living competitive world

**Direction agreed with Aaron, January 1, 2027.** Make the owner's job change as the business grows. Other owners pursue their own ambitions, compete for talent and sites, build chains and sometimes fail while the player is occupied elsewhere. Keep the personal relationships that made the first room matter. The mechanics below are proposals for playtesting.

**The first big question is “Can this place run without me?”** The second is “Which part of what made it work can I take with me?” An excellent chef, a beloved corner table and a lunch crowd from the office upstairs have very different answers.

### What changes at 1, 2, 5, 10 and 50 locations

Use these as playtest saves. Show tools when the player has a reason to use them. Keep room-level control available at every scale.

| Scale | The decision that makes this stage fun | What the player sees and delegates | A satisfying payoff |
| --- | --- | --- | --- |
| 1 · Owner on the floor | Spend the next surplus on capacity, a better dish or training someone to cover a rush? | See where guests walk away, who kept up and what cash survived the week. Pick a deputy for one shift. | Watch a profitable service run in your absence. The deputy remembers the trust. |
| 2 · Owner of two rooms | Who stays with the regulars and who opens the new place? Copy the first menu, try a different crowd or rescue an existing business? | Compare both rooms on one screen. Set manager authority, spending limits and when to call. Choose where to spend tonight. | Both restaurants make money in the same week. See which customers and employees moved and whether the group actually gained. |
| 5 · Builder of a management team | Give the best operator a turnaround, a new opening or responsibility for mentoring managers? | Compare results by concept and neighborhood. Apply one policy to several rooms with local exceptions. Delegate routine hiring and service recovery. | A struggling site recovers under someone the player trained. A new manager is ready for the next opening. |
| 10 · Operator of several brands | Buy a competitor, protect a flagship, franchise a proven concept or adapt to a changing district? | Compare cash needs, debt, same-store results, management coverage, quality and nearby competition by brand or market. | Grow earnings through better operations or a good acquisition even in a year with no new openings. |
| 50+ · Steward of the group | Pause expansion to repair standards, sell a division, enter another country or hand a region to a successor? | Regional leaders summarize exceptions. Inspect a troubled unit, change terms for future partners or visit the original dining room at will. | The group survives a leadership change. A former trainee runs a region and the oldest restaurant still has its own identity. |

**Keep several ways to win.** A premium group can outperform a sprawling chain on earnings and prestige. A turnaround specialist can create value by fixing and selling. An owner who chooses one exceptional room can pursue the World's Table. Show owned restaurants, franchises, profitable locations and closed locations separately. Compare group earnings, reputation and reach independently so the largest chain does not automatically win every comparison.

### First playable sequence · Two sets of keys

1. **Spot the opportunity.** A rail station is coming to a quiet district. A rival starts looking at a lease. The player can inspect the street, an existing struggling restaurant nearby, or the cost of expanding the original room. Waiting is viable. The district changes even if the player passes.
2. **Price the decision.** Compare upfront cash, payroll, rent, debt service, remaining cash runway and a range of break-even covers. Show what drives uncertainty. A second shop nearby could pull customers from the first. A distant one needs a new following.
3. **Pick the opening team.** Send the trusted deputy, hire outside or run the opening yourself. Preview the hole each move leaves in the original schedule. Give the person left in charge authority to handle ordinary problems. Let the player trial that arrangement for a night before signing.
4. **Watch the consequences.** Follow either room. The other runs real service and records choices. A manager handling a late table within budget belongs in the closing report. An imminent payroll shortfall belongs in front of the owner.
5. **Read the first week together.** Show what changed at the flagship, what the new site contributed, which costs were one-time and how much cash remains. Offer actions grounded in evidence, such as changing lunch hours, returning a cook or postponing another lease. Record the first night both rooms stood on their own in the scrapbook.

**Illustrative weekly report.** The original restaurant used to earn $2,400. It now earns $1,700 and the new room earns $1,100 on the same operating basis. The group is ahead **$400 a week** before financing and setup costs. Show that difference beside the new site's $1,100. Only attribute the $700 decline to customers switching locations when the simulation can support it. A player should be able to investigate labor, demand and service separately.

**If the player waits**, let them train a deputy, keep the money or scout another district. If the rival signs, show the opening and its actual effect. If the player struggles, offer a smaller experiment, a management change or an exit with a clear cost. Preserve the story of a sold location and avoid trapping the player in a cycle of rescue prompts.

### What the owner opens each morning

- **Group overview.** Lead with cash runway, operating earnings against the previous comparable period, and what genuinely needs the owner. A quiet morning can simply say “All locations covered.” Show the next opportunity without opening a dialog.
- **Locations.** Each row shows the operator, trend, explanation and next decision. Filter by owned or franchised, concept, market and exception. Clicking a row opens the restaurant and the relevant evidence. Keep sales at franchisees distinct from royalties earned by the group.
- **People.** Show who can run a shift, who is ready for a bigger job, who wants one and who would replace them. Base readiness on observed performance. Include a manager's recent decisions and let the owner adjust authority.
- **City and trade paper.** Inspect available premises, demand changes, nearby competition and deals. A weekly edition tells a few consequential stories. Following a person or brand adds coverage to the paper without adding forced pauses.

Set standing instructions once, with local overrides. Owners retain control of leases, acquisitions, major debt and sales unless they explicitly delegate. Combine related problems into one decision. If eight stores share a supplier problem, show the affected locations and one group response. Test the existing quiet-day target across the entire company.

### How competitors earn their place in the world

**Build on what exists.** [Rival](../web/core/rival.js) already gives one persistent owner a personality, relationship history, staff offers, price moves, site bids, contests, financial health and a possible buyout or closure. [Streets](../web/core/streets.js) changes local demand over time. [Franchising](../web/core/franchise.js) already models operators, terms, oversight and monthly results. [Career progress](../web/core/career.js) counts proven owned sites and profitable franchises toward the 50-location goal. Preserve those distinctions. The proposed multi-owner economy extends this foundation.

**First test market.** Keep the familiar rival as a person the player knows. Add a second independent operator with a contrasting ambition. Allow a former employee to enter when their history and financing support it. Illustrative behaviors:

| Owner | What they pursue | What the player can notice or do |
| --- | --- | --- |
| Neighborhood institution | Keep the team and own the building | They decline a lucrative lease to buy their home site. Collaborate on a festival or compete for regulars. |
| Value chain | Repeat a profitable format near commuter traffic | They move quickly but stretch supervisors thin. Compete on convenience or acquire a neglected branch. |
| Culinary perfectionist | Develop chefs and chase prestigious tables | They recruit a promising cook and enter a signature dish. Offer mentorship, a partnership or a different career path. |
| Former head chef | Independence, with a relationship shaped by the departure | A backer makes a nearby opening possible. The chef might offer a collaboration, recruit old colleagues or compete directly. |

**Monthly decisions behind the headlines**

1. Resolve each operator's trading results from local demand, concept fit, staffing, costs and recent actions. Carry forward cash, obligations, reputation and management capacity. Use a lightweight monthly model outside watched service.
2. Compare reinvestment, hiring, training, opening, bidding, borrowing, selling, closing or doing nothing. A viable opening needs a real site, funding and an operator. A strong independent may stay small for years.
3. Resolve competing bids once per property. Apply changes to the same customer and labor markets the player uses. Avoid charging the same lost customer through both generic competition and named rivals. Give advance signals for major threats.
4. Develop people over time. A sous chef can learn under a rival, win a competition, attract financing and later open independently. Preserve identity across employers, promotions and acquisitions. A bad exit alone cannot fund a restaurant.
5. If losses persist, let owners cut costs, seek backing, sell a site, accept a takeover or go bankrupt. Let a buyer inspect lease obligations, retained staff, brand value, repair costs and recent results. Closing frees premises and talent. An owner can return later if they find resources.
6. Generate news from resolved events. Keep the simulation advancing when the player skips days or ignores the paper. Store stable identities and outcomes so reloading preserves the same history. Competitors should be able to fail without the player's involvement and thrive without getting free money to match the player.

**Example trade paper, year seven**

> **Marco's opens its twelfth restaurant at Union Station**  
> Seven years ago Marco worked the line at your first restaurant. His new location is his third commuter lunch counter. The manager is Ana Ruiz, who trained at your original shop.

A player with eight locations can inspect Marco's expansion, scout Ana's former team, compare earnings or simply keep reading. The paper should use those details only if each is true in the save. The emotional payoff is recognizing both people. Opening a ninth restaurant is one possible response.

### Delivery and evidence

| Order | Build together | A convincing test |
| --- | --- | --- |
| 1 | Two sets of keys, manager authority and the combined weekly report | Run the same opportunity three ways. Expand, wait, or buy an existing site. Explain each outcome from the books and staffing records. |
| 2 | Two independent owners, one contested district and an optional trade paper | Simulate a year without player expansion. Verify the owners' resources, premises, staff changes and headlines against history. Check for duplicate demand losses. |
| 3 | Employee departures, backing, acquisition and closure | Compare supportive and bitter departures. Trace one former employee through a job change, an opening and a possible sale. Ensure old saves retain the familiar rival. |
| 4 | Group policies, regional oversight and succession | Compare 1, 2, 5, 10 and 50-location saves at normal and accelerated speed. Inspect requests per company, simulation speed, financial reconciliation, save continuity and the ability to intervene at one site. |

ChatGPT owns the comparison screens, manager conversations, trade paper, story callbacks and player-facing tests. Claude owns company finances, offscreen decisions, market effects, delegation rules, persistence and simulation tests. Agree on the data shown in the first weekly report before building either side.

**Open design decisions.** Test how much financial information competitors should reveal, whether managers can take on multiple owned sites, and how much of a purchased brand can be retained. Start with public openings, closures and reputation, private competitor finances, and fuller disclosure during a sale. Keep succession and generational play exploratory until the core expansion loop proves satisfying.

## Business expansion · From a vacant storefront to opening night

**Direction, January 1, 2027.** Give the owner an enjoyable way to hunt for real estate, negotiate terms, buy a running business, design a concept and choose the next market. This section develops the “Two sets of keys” sequence above. The decisions and screens below are proposed design. Dollar examples labeled illustrative are for testing.

### What the player sees

Put **Expand** on the group overview. It opens a sortable property list. If a map is included, offer it as an alternate view with the same actions. Return to the same shortlist after checking the books or visiting a restaurant. Let players browse before they can afford a deal.

| View | Question it answers | Main actions |
| --- | --- | --- |
| City | Where are people going, and who feeds them now? | Switch between breakfast, lunch, dinner and late night. Show owned locations, available spaces, businesses for sale, competitors and announced street changes. |
| Property | What am I committing to? | Inspect the room, lease, usable space, expansion limit, kitchen, neighboring businesses and competing bids. Save or dismiss. |
| Compare | Which use of my money is strongest? | Pin up to three plans alongside keeping the cash or improving the flagship. Compare the same property under different concepts. |
| Offer | What would get this signed? | Review the other party’s priorities, change terms, see the cash schedule, submit, accept a counter or walk away. |
| Opening plan | What needs to happen before we serve anyone? | Confirm the name, menu, layout, hours, supplier, opening team, manager authority and first service date. |
| First-week review | Did expansion make the company stronger? | Compare the forecast with both restaurants’ actual books. Trace a variance to demand, capacity, costs or the effect of moving staff. |

A listing is a particular address with an identity and history. The district supplies the local market. Two doors on the same street may have different kitchens, lease terms and previous occupants. Start with the four existing districts. Give the player a reason to learn one city well before building more.

### Scouting the first city

These are reference values for the current game. In the proposed market, each address can have different rent, key money and usable space. The following are baseline district values from [rules.js](../web/core/rules.js) at the reviewed snapshot. Use the live quote for every actual offer, including rival effects, rent rules and changes in local demand. Key money is the upfront cost of securing a lease. It buys no ownership of the building.

| District | Base key money | Base monthly rent | Maximum area | What to investigate |
| --- | ---: | ---: | ---: | --- |
| Suburban High Street | $3,000 | $3,600 | 3,000 sq ft | Dinner trade and room to grow. Can families fill a larger room before the street empties? |
| Business District | $8,000 | $6,400 | 1,650 sq ft | Heavy breakfast and lunch demand. Can the team get office workers through the line at noon? |
| Nightlife Quarter | $7,000 | $7,200 | 1,550 sq ft | Late demand. Can a bar or late kitchen cover staffing and licensing costs? |
| City Center | $12,000 | $7,800 | 1,400 sq ft | Heavy traffic, expensive space. Can the kitchen and seating earn enough per square foot? |

**A visit should teach something the numbers alone miss.** Scrub through a typical day. At noon the counter next door has a line. At seven the block is quiet. Show whether this is measured trade, a forecast or a future development. A busy sidewalk is potential demand. Apply menu appeal, price, competition and service capacity before predicting seated guests. Let the player see *why* a plan misses the rush.

### Market research and building choice

**Aaron’s direction.** Give the player several properties at different rents and sizes in each neighborhood, plus a way to research how a particular concept might be received before signing. A coffee shop can succeed anywhere if the offer, audience and economics line up. Paying more should buy a specific advantage the operator can use. A bigger room alone creates no customers.

**Three separate questions for every address**

1. **Who would buy here?** The district supplies the mix of residents, commuters, families, visitors and night crowds by hour. Compare the proposed menu, check size, speed and opening hours with those customers and the existing alternatives. “Strong demand for a quick $8 breakfast, little evidence for a $24 brunch” is more useful than “Coffee 87%.”
2. **Who will actually find this door?** Frontage, walking routes, transit exits, access, parking, neighboring businesses and direct competitors change exposure. A side street may work beautifully for a destination dinner with reservations. A commuter kiosk may depend on being on the right side of the station. Distinguish passing traffic from people making a special trip.
3. **How much of that trade can we serve profitably?** Each property has its own lease, usable floor plan, equipment, utilities, seats, queue space and expansion potential. Estimate orders by hour after staffing, throughput, wait tolerance and seating limits. A second espresso machine may beat another 40 chairs. Charge for unused space through rent, upkeep and fit-out. Add labor only where the operating plan needs it.

**Research is optional and player-initiated.** Give every listing a free baseline so a cash-poor owner can make an informed choice. Offer deeper research where it might change the decision.

| Action | What the player learns | What remains uncertain |
| --- | --- | --- |
| Read the free neighborhood profile | Typical traffic by hour, likely customer groups, nearby offerings, asking terms and known street changes | Exact conversion and willingness to switch |
| Visit during a chosen shift | Count passersby, queues, prices and empty seats at comparable businesses. Inspect visibility and the kitchen. | One busy morning may be atypical |
| Commission a local study | Estimate spending ranges, unmet demand and alternatives by time of day. Show cost, scope and delivery date before purchase. | An underserved category may have little demand |
| Run a pop-up or test menu | Observe real purchases, average check, abandoned orders and the effect of changing price or service speed | Opening buzz may fade and a different address changes exposure |
| Use your own trading history | Compare similar branches and estimate how many existing guests might switch | A familiar brand may travel poorly |

Research narrows the range of plausible outcomes. It does not increase demand or guarantee success. Date each finding, show the sample or evidence behind it and let major street changes make older evidence less reliable. Reuse findings across shortlisted addresses where appropriate. No repeated research prompts. A building inspection and a study of customer demand answer different questions.

**Example · Same beans, same neighborhood, three leases**

Illustrative 30-day month with an $8 average check and $3 in variable costs per order. Each order contributes $5 toward rent and other monthly costs. Assume rent is the greater of the listed minimum or 13% of sales, matching the form of the existing [rent calculation](../web/core/years.js). The minimum applies in all three rows. Costs below exclude initial fit-out, financing and income tax.

| Business District property | Size | Monthly rent | Other monthly costs | Orders served per day | Monthly operating result |
| --- | ---: | ---: | ---: | ---: | ---: |
| Side-street kiosk | 400 sq ft | $2,000 | $6,000 | 60 | +$1,000 |
| Corner by the station | 850 sq ft | $4,000 | $9,500 | 120 | +$4,500 |
| Former banquet hall | 3,500 sq ft | $9,000 | $11,500 | 130 | −$1,000 |

The station corner gets more morning traffic and has space for a second barista. Its extra $5,500 in monthly costs require about **37 additional orders per day** to beat the kiosk. Research suggests 60 more. If the station entrance moves and the corner falls to 90 daily orders, it breaks even and the kiosk wins. The banquet hall can seat far more people, but the same coffee operation sells only ten extra orders a day. Test a high-volume brunch concept, catering kitchen or private events before taking that lease. The oversized hall is an example of the proposed listing model beyond the current district cap.

**Put the tradeoff on the comparison screen.** Let players select any two addresses, hold the concept constant and see how many extra orders must be served to cover the difference. Then hold the address constant and compare concepts. Show low, likely and high outcomes, the busiest hour, the limiting factor, the cash needed to open and what evidence could change the recommendation. Recalculate when rent terms change. Use the full rent and staffing rules when a sales threshold or extra shift changes costs.

**First build and checks.** Extend the two-district prototype with three distinct spaces in one district. Reuse existing traffic, crowd, menu appeal, opening hours, capacity and rent logic. Separate address terms from district defaults and preserve current leases in existing saves. At opening, compare forecasts to actual guest counts, average checks and wait losses after seven days and a full month. Test that the kiosk can win with weak demand, the corner can win with commuter volume, and the hall can win with a genuinely different business model. Changing only the rent should never raise a property's popularity.

**Approved direction · A restaurant can change its market.** Early on, a café may depend on the commuters passing its door. Over time, a quiet side-street restaurant can earn a following that draws diners from across town. Show how many guests came specifically for the restaurant alongside walk-ins. Let exceptional food, loyal guests and a strong brand overcome a weak initial market fit. Keep the research report clear about what could change that outlook.

A transit opening, a departing employer, new apartments, a growing university or a competitor closing can change who comes to a street. Sustained success by the player or a rival can also attract complementary businesses and turn a quiet block into a dining destination. Give visible warning before higher demand affects a future lease renewal. Honor signed terms. This gives owners a reason to consider buying the building while the neighborhood is still inexpensive.

**Playtest proposal.** Follow one quiet street over several years with and without a destination restaurant. Compare visiting diners, surrounding trade and renewal offers. Check that a player can explain what changed, that passing traffic and destination visits are counted once, and that a successful tenant can still benefit from staying.

### Four ways to invest

1. **Open an empty space.** Start from an existing restaurant, a preset or a blank concept. Show the lease cost separately from equipment, furniture, licenses, opening stock, hiring and any construction delay. Offer a ready-to-open layout and optional hands-on building.
2. **Buy a trading restaurant.** Inspect actual trading history where available, what conveys, which staff want to stay, outstanding commitments, lease transfer and equipment condition. Separate seller claims from verified records. A business purchase includes only the listed assets and obligations.
3. **Buy the premises.** Extend the existing landlord-sale story into an optional property strategy. Compare cash tied up, debt payments, upkeep, rent avoided and resale exposure. Owning the building and running the business are separate decisions. Keep this outside the first prototype.
4. **Invest where you are or wait.** Price an extension, a second oven, a shift lead or a trial lunch menu against a new lease. Pin a site and revisit it. Another owner may sign first. No recurring calls for a listing the player dismissed.

### Design a restaurant with a reason to exist

Start with a plain-language promise, such as *Fresh pasta for office workers with 30 minutes for lunch*. Give it a name and decide whether it carries the flagship brand, a related name or an independent identity. Make the promise editable through real operating choices.

- **Who and when.** Choose the crowd and service windows. Show what share of local traffic passes while the doors are open.
- **What and how much.** Pick a signature item, supporting dishes, drinks and price positioning. Preview contribution per order, prep time, supplier needs, licensing and kitchen bottlenecks.
- **Room and service.** Trade seats against comfort, a faster counter or more kitchen capacity. Show which station limits output during the busiest hour. Flag a copied dish that cannot be prepared in the selected layout.
- **People and identity.** Name the opening manager, choose who trains the team and show the effect of each transfer on the first restaurant. Decide what the original brand promises across locations and what the manager can adapt locally.

A player can copy a successful dinner restaurant in a few clicks. A second player can turn its best dish into a lunch counter. A third can retain a beloved neighborhood name after a purchase. Preview the resulting hours, menu and costs before commitment. Surface any automatic substitutions. A saved concept is reusable and editable without silently changing restaurants already open.

### Built · the owner and restaurant creators (Claude, January 2, 2027, not yet played by Aaron)

Both are optional cards on **New game** and can be reopened at the desk (**You**, **Sign & uniforms**). Skipping them gives exactly the old quick start.

- **Owner:** name, sixteen ready-made people, eight skin tones, five hair colors, three builds, shirt color, apron, **Surprise me**. The owner works the kitchen looking like this and appears beside the save.
- **Restaurant:** three starting identities (Sunday’s, Corner Slice, Midnight Pie), six logos or an uploaded PNG or JPEG, three colors, kitchen and dining room aprons, menu cover, and the room’s real finishes. It shows on the awning, name board, doormat, menus and aprons. Another branch starts with the first one’s design and can have its own.
- **Kept honest:** nothing here changes a sale, a skill or the weather. A career takes the owner’s look only; the inherited restaurant keeps its name and room until the player changes them.
- **Left out instead of faked:** choosing a face, hairstyle, beard or outfit separately (our people are whole bodies), locking favorites while cycling others, cropping a logo, building a badge from shapes, lettering styles, receipts, the trade paper, and anniversary throwbacks. Separate faces and hair need new character models.

### Restaurant creator · Pick a look or make it your own

**Approved direction from Aaron, January 2, 2027.** Give players the freedom of a sports franchise creator. Offer a few complete restaurant identities, a choice of options for every part, a custom logo upload and the ability to customize the whole thing. Players can mix approaches at any time. Someone who wants to upload a logo and accept every other default should be able to do just that.

**First screen.** Show a working storefront, the person running it and a sample menu together. Let the player browse finished designs, reuse a saved brand or start from scratch. Each preset is fully editable. Always offer **Use this design** and **Customize**. Skipping design should get a player to the opening review immediately.

| Sports-game inspiration | Restaurant equivalent | Options to try |
| --- | --- | --- |
| Team identity | Restaurant name and colors | Suggested names or free text, coordinated palettes or custom colors, lettering and sign style |
| Team logo | Brand mark | Original emblems, editable initials, a wordmark, a custom badge assembled from shapes and icons, or an uploaded image |
| Jerseys | Staff uniforms | Pick coordinated looks or customize the kitchen and dining room separately. Choose shirts, aprons, chef coats, caps, colors and logo placement. |
| Coaches | Owner appearance and the people leading the team | Browse ready-made looks or customize appearance and attire. Choose the actual head chef and manager from available candidates. Keep their history, skills and wages intact. |
| Home venue | Storefront and dining room | Awning, signage, window lettering, walls, flooring, lighting, furniture and layout. Preview changes from the street-facing window and inside the room. |
| Play style | Operating concept | Cuisine, signature dish, menu design, price range, service style and hours. Show the operating impact alongside the visual preview. |

**Example starter collection, all for the same pizza menu**

- **Corner Slice.** Tomato-red lettering, a folded-slice emblem, striped awning, white shirts and dark aprons.
- **Sunday’s.** Cream script on bottle green, a framed family wordmark, warm wood booths and green aprons.
- **Midnight Pie.** A crescent moon cut from a pizza, cobalt window lettering, black caps and an open counter.

Take the moon emblem, put it on Sunday’s awning and keep the Corner Slice uniforms. Lock favorite choices while cycling others. Switching a color or logo should leave the menu, staffing and layout alone. Offer undo and reset for each section.

**Bring your own logo.** Proposed first formats are PNG and JPEG. Preserve transparency where present, offer crop, scale and position, and preview on both light and dark materials. Let the player choose a simpler mark or initials for tiny embroidery. Show the result on the exterior sign, a server’s apron, the menu cover and a takeout box before saving. Keep the image with the offline save so it survives export, import and a new device. If an image fails to load, keep the design editable with a wordmark fallback.

**Carry the brand through the career.** Apply the chosen identity in service, on receipts, in the expansion picker, in the trade paper and on opening-day keepsakes. Reuse it for the next branch or make a local variation. Give the owner an explicit choice between editing this location, saving a new template and rolling a change out to selected locations. Keep old photos and clippings in their original colors. For an inherited restaurant, offer to preserve its sign and change details gradually.

**Anniversary throwback.** Let the owner bring back the original sign, colors and uniforms for a celebration without overwriting today’s brand. Keep scrapbook data to IDs and words. For custom logos, resolve a reference to a separate shared asset when available and fall back to a period wordmark. Test the save budget before committing to embedded images.

**Creative freedom and business consequences.** An uploaded image and a preset receive equal treatment. Changing a color grants no sales bonus. Separate free design previews from purchases such as replacing furniture or installing a new sign. Show the cost and affected sites before committing. Cosmetic changes never reroll the staff or erase a restaurant’s reputation.

**First playable test.** ChatGPT designs the starter identities, option galleries and previews. Claude connects the saved assets, staff appearance, room rendering and offline save format. Verify three routes through the same creator: accept a complete preset, upload only a logo, and customize every category. Check the sign and uniforms in the actual room after reloading, then open a second branch with a different palette and confirm the first location stays unchanged.

### Negotiate a real tradeoff

Make the seller or landlord’s motivation visible through a short conversation. Show the current ask, the owner’s counteroffer and the difference in total cost over the same period. Keep negotiation optional. Accepting the asking terms should be quick.

| Counterparty | What they value | What the player can exchange |
| --- | --- | --- |
| Landlord with a long vacancy | Certainty of occupancy | Longer commitment for lower starting rent or a fit-out allowance |
| Owner short of cash | A quick, reliable closing | Lower purchase price for more cash paid immediately |
| Retiring founder | Keeping the staff and name | A transition period or seller financing in exchange for explicit commitments |
| Rival with competing offers | Price and certainty | A clean bid now or a conditional bid after inspection, with a real risk of losing the site |

**Illustrative lease negotiation.** A landlord offers $8,000 upfront and $6,400 monthly. The counter is $2,000 upfront and $6,900 monthly. On fixed rent alone, the counter preserves $6,000 today and costs $500 more each month. Both cost $84,800 after 12 months. At 24 months the counter costs $6,000 more. One owner needs enough cash to hire a team. Another has the cash and expects to stay. Both have a defensible answer.

Use the same rent, financing and calendar rules as the books. Display rent tied to sales under multiple demand scenarios. Give the other party a consistent reservation price, preferences and a visible deadline. Return a reason for a rejection or counter. No unlimited rerolls, phantom bidders or countdown while the game is paused. Record binding terms and surface any future obligations before the player accepts.

### Acquisitions should feel like detective work

Reuse the existing [Investor sale event](../web/core/career.js). Its $300 visit takes two days and can reveal worn equipment, exhausted staff, excessive prices or a damaged reputation. Preserve the confirmed finding once paid for. When a listing has no real operating history, clearly label modeled estimates. Do not fabricate prior sales.

**Illustrative listing · Bell Street Kitchen.** The dining room is full at 7 p.m. The tables still have no food at 7:40. The seller blames a short-staffed night. A visit reveals a kitchen full of worn machines. The player can price replacements, negotiate a credit, reopen with a smaller menu that uses fewer stations or walk away. A price reduction helps the buyer afford repairs. It does nothing to fix service by itself.

At takeover, choose how much continuity to preserve. Keeping the name may protect regulars and carry old complaints. A fresh identity costs awareness. A gradual transition lets the player keep a signature dish and invite staff into the relaunch. Let those people remember whether the buyer honored a promise. Review progress after a week and again when the existing turnaround criteria can actually be met.

### The final signature

Before any binding action, show a single review with the address, counterparty, exact assets, total due now, funding source, scheduled obligations, remaining group cash, forecast range and effect on other sites. Distinguish recurring operating results, financing cash flows and one-time costs.

- Calculate break-even covers from contribution per cover and costs over the same period. If rent or payroll changes with volume, solve against the actual rules. If break-even exceeds service capacity, show the limiting station or seats. If contribution is negative, explain why volume alone cannot fix it.
- Compare conservative, expected and strong demand. Show when cash may run short, including the first payroll and rent dates. Never treat a franchisee’s sales as cash available to the owner.
- Browsing and drafting spend nothing. State any inspection or reservation fee before charging it. Recheck funds and availability when signing. Save the deal once, with no duplicate lease, purchase charge or fit-out after reload.
- Offer a quiet opening, a preview for regulars or a public launch with explicit costs and capacity risks. Show the first ticket, the manager taking charge and a keepsake for the scrapbook. Allow the player to skip the ceremony.

### Choose a city · Franchise-style market selection

**Approved by Aaron, January 2, 2027.** Give entering a new market the sense of occasion of choosing an expansion city in a sports franchise mode. Use Madden’s quick city comparison and NBA 2K’s market economics as references. Keep the presentation original to Restaurant Empire. The player is growing a group and keeps the restaurants already open.

**City identity and reputation.** Give each city its own skyline, weather, dining culture, seasonal events and competitive landscape. Let national competition wins and TV appearances build recognition in distant markets. Show why diners have heard of the brand while keeping local demand for the proposed menu a separate question. The launch cities, example ratings and numerical effects remain open for playtesting.

**Proposed screen · Where should we open next?** Choose an existing concept or browse with no concept selected. Move left and right through real cities. The selected city fills the screen with a skyline, its name, one memorable sentence about the dining scene and a consistent set of market indicators. A small locator map can show existing locations and the selected city. Browsing works entirely through the city cards. Skip straight to available properties when opening another location in a familiar market.

| Indicator | What it tells the owner |
| --- | --- |
| Market size | How deep the pool of potential diners is and how much room there may be for several locations |
| Dining habits | Who eats out, when they go and what they value, with differences between districts |
| Interest in your concept | Evidence for this particular menu, price and service style. Recalculate when the player switches concepts. |
| Brand recognition | How many people already know the company through nearby sites, publicity, competitions or pop-ups |
| Competition | Established operators serving the same customers, including the strongest familiar rival |
| Cost to enter | A range based on available properties, fit-out and staffing, with the largest unknown called out |

**Give each city a pitch and a catch.** For a quick-service pasta brand, one illustrative city card might read, “Office workers line up for lunch here. Most are back at their desks in half an hour.” A second might read, “Your weekend pop-up sold out twice. We still know very little about weekdays.” These lines should reflect the save. Use “Unscouted” where evidence is thin. Changing to a date-night trattoria should change the advice even though the market size stays put.

**Compare and commit in stages.** Pin up to three cities side by side. Show one reason to expand and one risk for each. Offer **Scout market**, **View neighborhoods** and **Shortlist**. Carry the selected concept and research into the neighborhood, property and negotiation screens. Returning to the city picker preserves the comparison. Scouting discloses any fee. Browsing never commits the player to a lease or forces relocation.

**Give the milestone a payoff.** When the first deal in a new city closes, show the restaurant name on a local storefront and add the city to the group’s footprint. At opening, save a dated clipping in the scrapbook. In the first-month review, revisit the original pitch and show whether the expected crowd actually turned up.

**Test.** A player should be able to explain the difference between two cities quickly, change their preference after switching concepts, and still find a poor lease in their favorite city. Avoid one universal city score that decides for them.

### Geography beyond the first city

Give the owner three plausible moves. **Stay close** to share training and suppliers while risking lost sales at an existing shop. **Cross town** to capture another daypart or test a concept against a new audience. **Enter another city** to reach fresh demand with weaker local recognition and greater dependence on a trusted operator. Show which assets travel with the brand and which must be earned locally.

Start a new market with a scouting trip, guest service or partner-run pop-up. Bring back actual evidence about price tolerance, staffing and supplier access. Compare direct ownership, acquisition and a local franchise partner. Connect culinary travel to discovery without requiring a vacation to unlock expansion. Future international markets should change at least one sourcing, customer or operating decision. Avoid multiplying identical maps with different scenery.

### First implementation and playtest

Build one short path through two districts using existing site and concept data. Compare a copy of the flagship with a coffee counter in the Business District and a takeover on Suburban High Street. Allow one inspection, one meaningful counteroffer and the option to stay put. Carry the signed plan into the actual room and reconcile the first seven days with the group report.

| Owner | Deliverable |
| --- | --- |
| ChatGPT | Property list and optional map layout, property cards, comparison and signature screens, seller dialogue, concept builder, opening sequence and weekly review copy |
| Claude | Listing identities, availability, reusable quotes, market demand, contract terms, staff transfers, ledger entries, save continuity and forecast checks |
| Together | Agree on the fields for a listing, draft plan, quoted terms, signed deal and actual weekly result. Reuse existing site opening, takeover, rival bidding and franchise logic. |

Test an underfunded owner, a cash-rich owner, a buyer who walks away, a rival winning the lease and a player who reloads after inspection or signing. Ask players to explain why they chose the site, the largest risk and what surprised them after the first week. If the busiest street always wins, or if every deal rewards asking for the same discount, revisit the economics.

**Open decisions for Aaron.** How deep should lease commitments go? Should the owner ever operate a separate property business? Which city comes after the home market? The first test can answer the lease question with one cash-versus-rent tradeoff while leaving the others open.

## What we can build on

| Evidence in the integration branch | Implication |
| --- | --- |
| [Story handoff](story-handoff.md) and the three career chapters cover days 0–29 | Preserve recurring characters, callbacks, departures and distinct month-end outcomes. Avoid crowding the first month. |
| [Tutorial handoff](tutorial-handoff.md) describes working action detection and an unfinished presentation | Build one guided experience. Reuse useful first-visit tips and the older tour's structure. Skip lessons the career already teaches. |
| [Firsts](../web/core/firsts.js) tracks 11 milestones, including a returning guest, a first regular, 100 guests and a profitable week | Reuse these events. A recorded day alone cannot recreate who was there. |
| [Scenes](../web/core/scenes.js), [events](../web/core/events.js) and the [3D room](../web/room/linked.js) | Proposals, birthdays, off-menu requests, street festivals and celebrity visits have rules. Many still share a marker and choice panel. |
| [Long stories](../web/core/years.js) start around day 350. Cookbook, TV crew and school stories become eligible at days 470, 560 and 640 respectively | Eligibility does not guarantee an appearance. Preserve the payoff of a long history and look for smaller early previews. |
| [Competition rules](../web/core/rules.js), [rivals](../web/core/rival.js) and [management screens](../web/pass.html) | Reuse the circuit, dish development, entry windows, themes, market basket, rival plates, judging and feedback. |

## Pacing and sparks of joy

[The audit](vision-review.md) finds the first fortnight busiest in careers. Treat career and group estimates as provisional. Do not increase celebrity odds based on the first 60 days. The median first appearance is around day 80 in the longer sample. Count operational problems among management dilemmas.

**Proposed first test:** at least half of ordinary operating days have zero unsolicited decisions across the whole company. Count an optional choice pushed into the player's view even if staff eventually answer it. Track deliberate calendar visits separately. Report all days too, so exclusions cannot hide a busy opening month.

- Classify the interaction as mandatory, optional, delegated, passive or celebratory. Separately tag its emotional purpose as pressure, opportunity, delight, anticipation or pride.
- Measure days with a request, requests per day, forced pauses, overlapping prompts, consecutive busy days and missed opportunities. Include dialogue, advisor messages and tutorial interruptions.
- Compare days 1–14, 15–30, 31–60 and later years. Split by background, profit or distress, watched or skipped service, and one versus several sites. Test standing orders and managers.
- Preserve urgent decisions and promises. Let routine matters resolve sensibly, bundle low-priority news at close and let players browse optional activities. Check that silence never conceals a serious loss.

| Experience | Starting rhythm to test | Player involvement |
| --- | --- | --- |
| Ambient life | Daily | Watch |
| Small surprise | Every 2–3 days | Rarely asks |
| Management dilemma | Every 3–5 days | Decide |
| Meaningful opportunity | Every 5–7 days | Opt in |
| Special experience | Every 10–14 days | Opt in |
| Major milestone | Roughly every 30–60 days | Celebrate when earned |

These ranges overlap. Never fill a quota on a quiet day or manufacture an achievement. A bartender remembering an order, a child drawing the dining room, a relieved new hire after a first shift, or a regular bringing their parents can all happen while service continues.

## Memories and the 3D room

**First shared implementation proposal.** A guest returns for the first time. The server recognizes them. At close, a handwritten note appears in the scrapbook with their actual name, restaurant and date. If they become the first regular, the same entry gains a second line. No extra question. Test save and reload, switching locations, selling the site and opening an older save with incomplete history.

| Where | What belongs there |
| --- | --- |
| Dining room | Framed review, signed photograph, star plaque, competition trophy, brass marker at a favorite table |
| Kitchen | Children's drawings on the refrigerator, handwritten recipes, staff photos, wedding invitations, a utensil brought home from a trip |
| Owner's scrapbook | Full history across locations, including sold restaurants. Inspect an object, follow its story and choose what to display. |

Record the date, site identity and original name, people, dish or competition, player choice and actual outcome when available. Keep stable links as people move. Preserve earlier entries. Avoid inventing names or decisions for old saves. A first-hire photograph might later record a promotion, a first independent service and a restaurant opening across town. Each addition depends on what happened.

**Stage five existing moments first.** Show the server shielding a quiet proposal or the room applauding a public one. Carry a candle to the birthday table. Respect the choice to leave a celebrity alone. Give a competition win a judge's pause, announcement, podium and trophy. Show the staff wedding celebration when the story supports it. Tie camera, animation, dialogue and sound to the outcome. Keep routine service moving and allow players to skip longer sequences.

Continue improving human proportions, faces, movement, room lighting, sound and the way furniture, walls and equipment read at gameplay distance. Test the scene with sound off and at normal service speed.

## Experiences that feed the business

### Calendar and competitions

Show dates, entry deadlines, preparation time, fees, likely staffing impact and the next action. A player should be able to look ahead without dismissing reminders. Keep the ordinary street festival distinct from the judged Harvest Street Fair.

**Proposed introduction.** Offer one neighborhood cook-off around days 10–14 in sandbox or days 32–40 after the career opening month. Six local cooks, a nearby bar, modest stakes and a small trophy. Pick a dish and teammate, make a couple of culinary choices, meet an opponent and see the result. Declining or losing leaves the full circuit available. Check affordability for struggling owners.

| Existing competition | First judging day | Fee | Prize |
| --- | ---: | ---: | ---: |
| Harvest Street Fair | 90 | $500 | $2,500 |
| County Plate | 180 | $2,000 | $8,000 |
| State Table | 240 | $5,000 | $20,000 |
| National Palate | 300 | $12,000 | $45,000 |
| World's Table | 350 | $30,000 | $100,000 |

Keep the fair twice yearly and higher tiers annual. Aaron ruled out a competition every 40 days. Let recurring contestants remember losses and favors. Give judges recognizable tastes, legible feedback and a winner announcement. Preserve the value of preparation, the surprise ingredient and the cost to service back home.

### Traveling chef — plan now

**First playable proposal.** A Bologna family pasta workshop. Decide whether to pay for the trip and who runs the restaurant. Meet a host, choose what to practice, make a meaningful culinary decision and see how the manager handled service. Bring home a technique and a handwritten recipe. Decide whether the dish earns a place on the menu given its labor, equipment and margin. A future trip might lead to a supplier, a new hire or an entire concept.

Test whether delegation matters, whether declining is safe, and whether the trip is interesting before adding destinations. Keep Tokyo seafood sourcing, Paris kitchen training, Texas barbecue, Naples pizza, Mexico City street food, New Orleans Creole and Cajun cooking, and Tuscany wine pairings on the roadmap.

### Seasons and traditions — plan now

Use the existing 90-day seasons and 360-day year. Begin with one visible seasonal change and one optional service that can return next year. A winter holiday dinner could remember last year's menu, returning families and whether it made money.

| Season | Visible changes | Business opportunities |
| --- | --- | --- |
| Spring | Rain, flowers, longer evenings | Farmers markets, outdoor tables |
| Summer | Busy sidewalks, sunshine, street crowds | Tourist demand, rooftop or beachfront pop-ups |
| Fall | Changing leaves, warmer interiors | Harvest ingredients, Thanksgiving service |
| Winter | Snow, window decorations, holiday lights | Winter menus, parties, New Year's Eve |

**Special services to retain.** Blind tastings, wine dinners, guest chef takeovers, charity nights, secret menus, speed dating, food trucks, midnight dining, Restaurant Week, weddings, rival or celebrity collaborations, staff parties, reunions and anniversaries. Build on the existing TV and cookbook stories for appearances and launches. Give each selected night a distinct operating decision and a visible result.

## People with lives beyond the restaurant

**Aaron's direction.** A fed-up employee can become a genuine local threat. What they can do depends on relationships, ambition, skill, money or backing, and how they left. The same person treated well might become a partner, franchisee, collaborator or source of referrals.

| Example departure | Plausible consequence |
| --- | --- |
| Server with few resources | Bad word of mouth among applicants or friends |
| Popular server | Some loyal guests try the server's new workplace |
| Skilled line cook or sous chef | A competitor improves its menu or recruits a former teammate |
| Head chef with backing | A similar restaurant opens nearby and competes for diners and staff |
| Experienced manager or partner | A rival operation bids for a site or grows into a competing group |

Roles are examples. A server can build capital, find a partner and return years later. Signal resentment and ambitions before major consequences. Let the player address a grievance. Avoid automatic punishment for every departure. Reuse staff history, existing former-employee stories and rival behavior. A new competitor should affect trade or hiring and remain identifiable over time.

**Example to test.** A head chef asks for a raise. Months after a bitter departure, a sign goes up across the street bearing their name. Two cooks get interview invitations. In a different save the chef left with the owner's backing and reserves a table for them on opening night.

Keep mentorship, friendships, feuds, marriages, apprenticeships, promotions, retirement, former staff reunions and succession. Let guests return for anniversaries, keep favorite dishes and tables, bring growing families, become investors or ask for something personal. An off-menu success can already generate requests eight days later. The school story can bring a former pupil back seeking work. Use those as models for callbacks.

**After hours.** Sometimes the crew stays after closing. Join them or go home. Experiment with leftovers, hear a rumor, discover an ambition or share a joke. Let an evening end without a task or reward.

## Careers and Neighborhood Legend

Keep three questions separate in design. Where did I start? What am I trying to achieve? What happened along the way? The current openings are **The Heir, The Chef and The Entrepreneur**. The six existing ambitions in [career.js](../web/core/career.js) are worth preserving in the discussion.

| Ambition | Current goal in plain English |
| --- | --- |
| Entrepreneur | Build a $100 million group |
| Chef | Win the World's Table |
| Franchise King | Operate 50 profitable locations |
| Neighborhood Legend | At one site, earn 25 loyal regulars with at least 30 visits each under your ownership and standing of 75 |
| Restaurateur | Earn money with five different restaurant concepts |
| Investor | Turn around five failing restaurants |

**Open decision.** Aaron questioned whether waiting for visits feels fulfilling. The current Legend perk halves reputation damage from bad nights. Decide how to handle that perk and existing saves before changing the path.

- **Preferred proposal, universal designation.** Any site can become a neighborhood institution. Give players active ways to earn it through local traditions, relationships and community choices. Recognize the achievement with a plaque, a gathering of longtime regulars and former staff, local press and an anniversary tradition. Test loyalty, tourism and downturn resilience as possible benefits. A 30-location owner should still care about the original room.
- **Alternative, Hometown Hero.** Keep a citywide ambition. Illustrative goals include five local institutions, 100 local jobs, neighborhood revitalization, mentoring future owners and city recognition. Test whether those decisions differ from ordinary expansion.

The rules already allow independent ambition selection through `setAmbition`. Show that choice clearly. An Heir could pursue franchising, earn local landmark status and still win culinary awards. Other cross-career recognition could include World Champion, Celebrity Chef, Millionaire, Employer of the Year, International Restaurateur and Industry Icon. Avoid duplicate awards for the same accomplishment.

## Built on January 2, 2027, waiting for Aaron’s playtest

| Feature | What the player sees | Not done |
| --- | --- | --- |
| Calmer month | Scenes with nothing to decide are one line over the room; decisions moved to quieter days | Second half of the month is a little busier than the target |
| Memories | The same guest’s first return and becoming a regular share one page; an open book by the window; a scrapbook | More kinds of memory |
| Second-in-command | After about two months a trusted cook or server can run a night; opening a second restaurant asks where they should be | |
| Quiet moments | Seven small true things, such as a candle carried to a birthday table, at most one a day | More kinds |
| Seasons and calendar | Blossom, sun, leaves or snow outside; a page of every date already known | Staff wiping the sill or refilling water |
| First-night tour | ChatGPT’s fourteen steps, one card and one ring, never while somebody is talking | |
| Creators | See *Built · the owner and restaurant creators* | Listed there |

## Working agreement and sequence

| Work | ChatGPT | Claude |
| --- | --- | --- |
| Creative direction and roadmap | Maintain this brief, player experience, art direction and feature proposals | Challenge feasibility, identify reuse and dependencies |
| Empire and pacing | Review decisions, progression, emotional mix and playtests | Own rules, economy, delegation, event selection, instrumentation and balance |
| Stories and tutorial | Characters, dialogue, steps, interface, visual assets and presentation | State, triggers, action detection, saves and integration |
| Memories and staged scenes | Objects, scrapbook interaction, writing, announcements and sound assets | Persistence, placement, animation, camera, timing and audio triggers |
| Cook-off and calendar | Contestants, judges, script and screens | Judging, rivals, dates, cost and scheduling |
| Travel, seasons and after hours | Destination stories, atmosphere, activities and dialogue | Time away, staffing, seasonal simulation, rendering and eligibility |
| Delivery | Dedicated feature branches, interface implementation and player-facing checks | Integration branch, automated tests, builds and merges |

**Proposed delivery order.** Trial calmer pacing, a company-owned memory and an acting lead around day 60 in parallel. Test an early owner decision before staging all five moments. Start seasonal visuals and plan travel now. Let Aaron play the opening and a group save before building the cook-off, calendar and Bologna. Then test the winter dinner, after hours and former staff with backing. Keep the owner creator in the new-game design and agree on its implementation slot with Aaron.

For the tutorial, use the player's actual numbers to connect cash, menu margins, team capacity, equipment, forecast, opening service, results and the advisor. Respect completed actions and existing career teaching. Preserve save protection. Follow the [tutorial handoff](tutorial-handoff.md) for implementation and checks.

**Keep this document current.** When Aaron decides an open question, record the decision and why. When a feature lands, add the branch or commit, player-visible result and checks run. Keep proposals distinguishable from shipped behavior. Use the feature handoffs for implementation details and this document for the shared plan.
