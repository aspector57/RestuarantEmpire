# The Pass · Start here for the next session

January 2, 2027 · Restaurant Empire · Aaron Spector · [Creative direction](creative-vision.md) · [Audit](vision-review.md) · [Playable first month and draft content](first-month.md) · [Tutorial contract](tutorial-handoff.md)

## Find the current work before editing

Repository `aspector57/RestuarantEmpire` (spelling intentional). At this handoff, `claude/kind-wright-cjpcqc` at `ae83547` is the integration snapshot. `chatgpt/first-month` starts there and contains the complete later creative brief, [tutorial data](../web/core/tutorial_steps.js), draft content and these visual references. Compare the latest tips before working. Merge the whole feature branch into the current integration work if missing. Taking just the original creative-vision commit loses the subsequent design work. Keep later changes from either side. Use the current integrated copy once merged.

**Standing instruction from Aaron.** Update [creative-vision.md](creative-vision.md) with every new creative decision, its rationale and next test. Update this status table after a build with the tested commit, remaining gaps and the next task. Distinguish Aaron’s approvals from proposed mechanics, prototypes and browser-tested features. Read the current documents before relying on chat memory.

Aaron owns priorities and approves the roadmap. ChatGPT leads creative direction, words, visual design, interface work and player experience testing. Claude leads simulation, integration, saves, 3D rendering, balancing and builds. Aaron can hand the unfinished interface or creative work to Claude overnight. Record which files changed before another session takes them over. Only Claude commits the built Restaurant3D.html and Dinner3D.html files.

## What we are making

Build a restaurant empire. The first room is personal. The second asks who you trust with the keys. At five, develop managers. At ten, decide which brands and markets deserve capital. At fifty, steer the group without fielding fifty sets of requests. Let players revisit any room. Retain the Chef’s route to excellence at one location.

- Career openings are The Heir, The Chef and The Entrepreneur. Preserve choices, staff departures and strong, struggling and rescue outcomes. Show that long-term ambitions can be chosen independently. Leave existing perks and saves intact while Neighborhood Legend is under review.
- A shift should be enjoyable just to watch. Let good things happen without clicks. Group reports can carry news from restaurants the owner missed. Give people careers of their own, including former staff becoming rivals, partners or mentors.
- Real cities, fictional operators. A franchise-style city picker, optional map and street visible through the windows. No outdoor traversal or driving. Research concepts and compare individual premises, negotiate real tradeoffs, buy struggling businesses and let a destination restaurant change its neighborhood.
- New games begin with a customizable owner. Give players complete presets and independent edits. Restaurant brands support a custom logo, uniforms, signage, menus and local variations. Preserve inherited identities and offer anniversary throwbacks. Keep appearance independent of ability.
- Keep travel and seasons in active design. Delegate before leaving town. Retain the five-tier cooking circuit, a rare introductory cook-off, special nights, legacy and meaningful quiet moments. Details and open questions live in the creative brief.

## Six workstreams after the overnight build of January 2

Everything below is on `claude/kind-wright-cjpcqc`, in the built `web/Restaurant3D.html`, and **has not been played by a person yet**. What was run, and the numbers, are under *Morning report*.

| Workstream | Working now | Remaining |
| --- | --- | --- |
| 1 · Memories | `memories.js`: one page per guest and restaurant, two lines, names frozen on the day. Scrapbook at the desk, an open book by the window to click | More kinds of memory |
| 2 · Pacing | `schedule.js`: 38 to 40 percent of the first 14 days ask nothing, was 1 to 3. `quiet.js`: small things to see | Days 15 to 30 reach about 7 quiet days of 16; the aim was 8. Cook-off after the playtest |
| 3 · Seasons and calendar | `seasons.js`, `calendar.js` | Staff wiping the sill and refilling water. The 360 and 365 day years are left alone: changing them moves dates in old saves |
| 4 · Traveling chef | A second-in-command (`lead.js`) who can run a night | Bologna itself, after the playtest |
| 5 · After hours | Nothing new | All of it |
| 6 · Tutorial | On screen (`guide.js`), fourteen steps | Whether it helps a new player |
| 7 · Creators | `brand.js`, `front.js`, `looks.js`, `creators.js` and `.css` | Separate faces, hair and outfits; cropping a logo; throwbacks |

**Files of ChatGPT’s that Claude changed or made overnight:** `schedule.js` and `quiet.js` (the passing lines), `creators.js`, `creators.css`, `guide.js`, the tour, scrapbook and calendar parts of `story.css` and `linked.js`, and the creator cards in `title.js`. They are ChatGPT’s to restyle and reword.

**January 2, afternoon. Expansion is merged, audited and in the built game, and so is its artwork.** Read [expansion-audit.md](expansion-audit.md): what was wrong and is fixed, what the long runs say, and four decisions for Aaron.
The engine question has its own paper, [engine-assessment.md](engine-assessment.md). **Recommendation: one restaurant in Godot with our own rules inside it, before any migration; no new graphics technology here until it is judged.** The rules already run live in Godot (`tools/godot-bridge/run.py`).
Browser test for expansion: `node tools/market-test.js [folder for pictures]`. **Next:** Aaron plays `playtest/5-expansion.json` and decides on the prototype. The checklist below is done.

**For ChatGPT:** `web/pass.html` changed in the lease review (the line *Agreed at signing* and the break-even sentence) and in the site strip; `web/core/markets.js` has a new field, `property.extra`. Words and looks are yours to change. Open for design: whether cities should differ in taste, and whether an inspection should cost time.

**Priority change from Aaron, January 2.** Start the four expansion systems before personal playtesting. Integrate `chatgpt/expansion-markets` based on `cd0cb2b`. Source changes start at `2b12171`. Read the [expansion update](creative-vision.md#expansion-priority--january-2-2027) and [test scenario](playtest/README.md). Existing built HTML files are still the overnight versions.

**Claude integration checklist.** Merge the branch into the latest integration work, retain the new core/markets.js include before sim.js and run the usual build-room and build-linked commands. Run tools/probe-markets.js, the full suite and the actual browser with docs/playtest/5-expansion.json. Check narrow screens, the Explore markets button, the 3D room after each deal, and persistence after closing and reopening. Report the build commit and results. The source checks exercise a stubbed DOM. They cannot establish visual quality or verify the packaged browser game. The cook-off and Bologna remain deferred.

## Overnight brief for Claude (done, kept for the record)

Work from the latest integration branch. Check for concurrent work and create one integration point for this run. Keep main unchanged unless Aaron separately requests it. Push small tested commits and leave the most complete playable build available. If one task is blocked, record why and move to the next independent task.

1. **Make the first night playable.** Connect the tutorial data using the existing detector and tutorial handoff. Next, Back, Leave, Resume, Show and optional price changes must work. Hide during story dialogue. Handle an empty menu and no eligible advisor suggestion. Do not display double guidance. Capture the original forecast if displaying a comparison.
2. **Test a calmer month.** Run baseline and breather on matching seeds. Apply the candidate breather as a reversible trial. Include a passive path for no-choice beats and try the proposed schedules in first-month.md. Preserve meaningful choices, deadlines, callbacks, urgent issues and promises. Name unattended problems with costs at close. Aim for at least five quiet days in the first 14 and eight in the next 16. Report actual results by career, pauses, questions, earnings and standing, including misses. Compare one and four sites. Do not tune celebrity odds from short runs.
3. **Deliver one complete memory.** Use the actual returning guest, site and frozen names. The first regular may be someone else. Add the company scrapbook, note at close and one clickable keepsake. Use words and IDs, test overlapping milestones, old saves and sold sites. Stage one quiet moment with an away-site report. Avoid image data in saves.
4. **Give the player a reason to delegate.** Trial a trusted cook or server as acting lead around day 60. Keep full managers distinct. Let one shift run without the owner. Compare its true results and give the group one consequential staffing decision in place of a routine ask.
5. **If stable, improve the view.** Reuse existing lights, rooms and people for seasonal street cues. Start a read-only calendar from real scheduled dates. If time remains, prototype the creator views below with supported model choices and saved IDs on a separate feature branch. Preserve quick start and old saves. Report unsupported controls rather than displaying a fake interactive option.
6. **Stop for Aaron’s playtest before the cook-off.** Keep the complete Bologna trip, winter dinner and deeper after-hours system for the next pass. Do not rewrite the competition ladder, ambition rules, core economy or city simulation as part of this run.

### Morning report, January 2

**Play it:** open `web/Restaurant3D.html` (83.4 MB, one offline file) from `claude/kind-wright-cjpcqc`. Main is unchanged and there is no pull request.

**First month, 24 simulated games of each career, before and after**

| Career | Days that ask nothing, 1 to 14 | 15 to 30 | Questions a day, 1 to 14 | 15 to 30 | Month’s sales |
| --- | --- | --- | --- | --- | --- |
| The Heir | 1% → 38% | 5% → 41% | 2.59 → 0.98 | 1.62 → 0.72 | $57.8k → $58.0k |
| The Chef | 2% → 38% | 8% → 45% | 1.95 → 0.85 | 1.43 → 0.64 | $46.8k → $45.1k |
| The Entrepreneur | 3% → 40% | 12% → 46% | 2.14 → 0.93 | 1.48 → 0.70 | $72.0k → $71.8k |

Five quiet days in the first 14 is met. Eight in the next 16 is missed by about one. Sandbox goes from about 20% to 50%. **Costs:** the Chef is worth about a quarter less at day 30 ($38.7k → $29.1k). The month’s books differ by less than $1,000, so much of that is what a buyer would pay, which multiplies a thin monthly profit. *(Corrected in the afternoon: the month also earns about $1,800 less, and by day 90 no difference is left. See [expansion-audit.md](expansion-audit.md).)* A group of four
hears about fewer good things (37% → 15% of days). These are simulations, not people.

**Found on the way:** with a floor plan, “Expected guests” said about 5 on nights that served 50. Fixed, and `probe-fullhouse.js` watches it. The Advisor reads the same forecast, so its advice on busy nights should be better too. The table was measured before this fix; The Chef was measured again after it and did not change.

**Saves:** one restaurant at day 60 is 180 KB, four at day 101 about 700 KB. An uploaded logo adds at most 60 KB, once. Old saves load. A browser allows about 5 MB in total.

**Checks:** 91 of 92 in the full suite, including the three room tests and the linked game. The one failure, `probe-poaching.js`, counted on one lucky game; it was corrected and passes by itself. Seven browser tests pass on the built game: career, menu, tour, one month of each career, creators. All four playtest saves open in it. `dotnet test` was not run: .NET is not installed on this machine, and no C# changed.

### After Aaron's first look, January 2

Aaron saw a cook with a pale patch on his hair, wide eyes and pans with no bottom. Fixed: two men's fringes (`MATCH` in `people.py`), everybody's eyelids rest lower, and every open pan, cup and bowl has an inside. Pan and utensil handles are thicker. Still to do: Walter (`Male_Adult_03`) with his hair dyed dark shows light streaks, and his jacket color runs onto his shirt.

### Prove what works

Run the repository’s build and check instructions on the integrated sources. Include the full check suite, tour and month probes, pacing audit, old-save checks and browser tests on the actual build. Verify both new and resumed games. Check build size against the current distribution limit and report save size. The previous 83 MB estimate leaves little room for art. Never include these reference JPEGs in the runtime.

Leave a short morning report with branch, commit, runnable build location, what changed, test totals and failures, before/after pacing by mode, known tradeoffs and what is still a draft. Provide reproducible saves or seed and steps for a first return, a regular, an acting lead and a four-location owner. No claims of human playtesting from simulations.

**First 15 minutes for Aaron.** Five minutes on a new career through first close. Five minutes on the returning-guest save, including a reload. Five minutes on a group save with an acting lead. Ask what was memorable, what felt like homework and what the owner could do that a manager could not.

## Starter writing for later

**After hours · The heel** — Use only when a baker or cook who worked tonight is still here and a loaf was made. Offer a small optional “Stay a minute” in the closing view. Leaving has no cost. No forced pause.

> The cook has cut the end off the loaf and set out two saucers.  
> “I told everybody it was too dark to serve.”  
> “Was it?”  
> “Sit down. We’ll find out.”

Choose **Split it** for “You eat it standing up. Neither of you gets a chair.” Or **Ask who taught them** for “My first boss. He’d cut both ends off and tell us the loaf came that way.” If you shared it, on a later eligible shift two saucers are waiting before you ask. Reuse the actual cook’s ID. No bonus required.

**Introductory cook-off · Announcement sample** — Hold for playtest. “Would the cook from {restaurant} come back up here? You left something.” The judge turns over the small brass plate with the winner’s name. For a loss, cite an actual judging weakness and give the winning kitchen its moment. No fabricated finish or scores.

## Creator visual references

These are generated targets for the new-game flow, not screenshots of the current build. The Pass is the existing player-facing title. Use deep green controls, warm ivory titles, a gold selected state and a live preview that receives more room than the controls. Preserve focus indicators, text labels and narrow-screen usability. Let players use a preset without opening every category.

### Create Your Owner

![Owner creator visual target](previews/create-owner.jpg)

Choose identity, face, skin tone, build, hair and outfit independently. The reference shows a partial editor. Keep all supported choices available and rotate the same model players will see in service.

### Create Your Restaurant

![Brand creator visual target](previews/create-restaurant.jpg)

Start with the storefront, then let the owner inspect how the mark reads on a uniform and a menu. Support inherited looks, original marks and eventual uploads with an explicit storage budget and fallback. The front elevation is an editor preview only.
