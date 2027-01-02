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

## Six workstreams at the verified snapshot

| Workstream | Already present | Remaining work and first acceptance check |
| --- | --- | --- |
| 1 · Memories | Existing firsts and guest history. First return note, IDs and regular follow-up drafted in first-month.md. | Build company storage, scrapbook UI and room placement. Same guest gets line two exactly once. Reload, rename and sell without losing it. |
| 2 · Competition and pacing | Existing five tiers, theme, basket, judging, rivals and results. Audit and calmer simulation trial documented. | Live calmer rules and quieter career presentation pending. Later stage the podium and introductory cook-off. Judge and contestant writing remains. |
| 3 · Seasons and calendar | Existing season clock and dated events. Four lighting and window treatments drafted. | Render seasonal changes and expose upcoming dates. Resolve 360/365 drift with migration tests. Verify four views without changing the camera. |
| 4 · Traveling chef | Bologna host, three days, two choices, recipe wording and return in first-month.md. | Acting lead, absence, payment, workshop UI, results and reward persistence. Compare away-night service and reload before the return. |
| 5 · After hours | Direction, relationship systems and a starter scene below. Eight passive service moments are separate from after-hours conversations. | Build voluntary stay/leave, eligibility, more scenes and callbacks. No prompt on every close. Never summon departed staff. |
| 6 · Tutorial | Action detection on Claude’s branch. Fourteen conditional step definitions in dccde1d. Headless tutorial probe passed 44 checks and the steps were traversed in sandbox and all three careers. | Add visible guide, highlights and controls. Retire duplicate guides once verified. Test in a browser, including a skipped night, replay and save/resume during a story. |

The branch contains planning and tutorial data. The two screens below are art direction. No nightly build or browser pass is implied by this document.

## Overnight brief for Claude

Work from the latest integration branch. Check for concurrent work and create one integration point for this run. Keep main unchanged unless Aaron separately requests it. Push small tested commits and leave the most complete playable build available. If one task is blocked, record why and move to the next independent task.

1. **Make the first night playable.** Connect the tutorial data using the existing detector and tutorial handoff. Next, Back, Leave, Resume, Show and optional price changes must work. Hide during story dialogue. Handle an empty menu and no eligible advisor suggestion. Do not display double guidance. Capture the original forecast if displaying a comparison.
2. **Test a calmer month.** Run baseline and breather on matching seeds. Apply the candidate breather as a reversible trial. Include a passive path for no-choice beats and try the proposed schedules in first-month.md. Preserve meaningful choices, deadlines, callbacks, urgent issues and promises. Name unattended problems with costs at close. Aim for at least five quiet days in the first 14 and eight in the next 16. Report actual results by career, pauses, questions, earnings and standing, including misses. Compare one and four sites. Do not tune celebrity odds from short runs.
3. **Deliver one complete memory.** Use the actual returning guest, site and frozen names. The first regular may be someone else. Add the company scrapbook, note at close and one clickable keepsake. Use words and IDs, test overlapping milestones, old saves and sold sites. Stage one quiet moment with an away-site report. Avoid image data in saves.
4. **Give the player a reason to delegate.** Trial a trusted cook or server as acting lead around day 60. Keep full managers distinct. Let one shift run without the owner. Compare its true results and give the group one consequential staffing decision in place of a routine ask.
5. **If stable, improve the view.** Reuse existing lights, rooms and people for seasonal street cues. Start a read-only calendar from real scheduled dates. If time remains, prototype the creator views below with supported model choices and saved IDs on a separate feature branch. Preserve quick start and old saves. Report unsupported controls rather than displaying a fake interactive option.
6. **Stop for Aaron’s playtest before the cook-off.** Keep the complete Bologna trip, winter dinner and deeper after-hours system for the next pass. Do not rewrite the competition ladder, ambition rules, core economy or city simulation as part of this run.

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
