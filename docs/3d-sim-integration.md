# One Street 3D — SIM integration, 2026-12-31

## Play the integrated build
From the repository root:
```sh
python3 tools/build-room.py
python3 tools/build-linked.py
open web/DinnerLinked.html
```

DinnerLinked is the integrated build. Dinner3D remains the isolated layout sandbox; it has not been silently substituted for the campaign. DinnerLinked is generated locally (not committed as a second enormous HTML bundle). The scene calls the public SIM API through a private closure, with a 16-seat starter plan validated against owned seats and machines. The six early purchases are backed by SIM.do('buyTouch'), not a second wallet. The opening cash, clock, sales and covers come from SIM; visual delivery queues are presentation only. The integrated save has its own browser-local slot and can resume a service. Regular guests get stable visual variants from the existing CC0-derived face/hand models.

The engine and documents under `web/core` and `docs/claude-snapshot` are copied from Claude's branch at **ebe93d7bb50511e6509d749ebb5f8170e4681826** (SIM 1.0.0). Claude's branch was not changed. This pinned snapshot is intentional: Claude was developing concurrently. Refresh the snapshot and rerun the tests before integrating further changes.

## Actual software-renderer frames
| Before improvements | All six owned |
| --- | --- |
| ![Starter](previews/sim-before.png) | ![All purchases](previews/sim-after.png) |

![Service using SIM](previews/sim-service.png)

All six have physical geometry: chalkboard by the entrance, refrigerator labels, knife block, locker and coffee pot, warmer lights and plants, and matching plates. The small objects are easiest to examine in the dining view. Existing CC0 MakeHuman face and hand meshes and the game's articulated rig are reused, rather than claiming a new full-body model was imported.

## Verification
- `python3 tools/linked-contract-test.py`: passed seven consecutive dinners, all six purchases ($1,410 combined), duplicate refusal, rendered geometry, visible food, critical choices, save/load during active service, and cash/day synchronization.
- Pinned upstream `probe-room.js`: **ALL CHECKS PASS** on JavaScriptCore, including five floor plans, event consistency, save restore, duplicate actions, varied frame rates, watched versus skipped service, multi-location engine operations, and permanent machine IDs.
- The three previews are actual frames from the integrated software renderer at 690×520, not concept artwork. Headless Chrome launcher exited 134 in this environment; actual WebGL/browser UI and human playtesting remain unverified.
- No full .NET suite or long career simulation was rerun here. The upstream save probe is included for reference but needs its old-save fixture setup.

## Independent balance review
- Pacing has improved: small wins on day 2, projects day 8, median substantial upgrade day 17, and expansion affordability day 89–168 in five of six simulations. The watch-every-night path remains substantially slower; make speed controls easy to discover rather than simply increasing cash.
- The comparison between the $380k Advisor and $363k knowledgeable independent player is much more useful than the earlier $181k versus $77k comparison: the latter player did not expand. The Advisor still has lower apparent risk, particularly on Realistic. Compare full distributions, bankruptcy, and strategy diversity rather than median wealth alone.
- Standard is forgiving (0/4 neglect bankruptcies; 0/4 overstaffing bankruptcies) but Realistic shows a plausible overstaffing penalty (4/4). Four seeds cannot establish stable failure probabilities. Test at least 20 matched seeds across street/concept pairs before further tuning, especially whether careful players lose for understandable reasons.
- The wine bar result ($10k/month at 34 seats) is promising, but it is not directly comparable to the old $80k figure without matching seat count, demand, opening hours and staffing. Fine dining still has unusually high 22–29% margins. Compare like-for-like with menu pricing optimized by concept; the cheap category at a fixed 1.35× price is especially biased.
- New event types in year 5 (10 versus 2), and lower interruption volume are improvements; a count of distinct events does not demonstrate engagement. Test if stories have meaningful decisions and visible consequences. The new milestones and projects should be shown as non-blocking achievements.
- Do not rebalance six careers until the larger sample Claude is running arrives. Verify each ambition's non-financial incentives through human play.
- Forecasts on awkward layouts passed the upstream probe independently; the tested ordinary one-cook forecast remains optimistic according to the audit. The linked plan is currently a fixed starter and does not encode the partition's edge-only walking restriction exactly. Confirm a future floor schema can express edge walls.

## Outstanding integration
- The linked room uses a fixed starter plan, not yet a fully authoritative editable build mode or multiple restaurant renderer. The old construction budget is deliberately not exposed in the linked edition. Only non-structural Advisor options have action buttons; choices requiring expanded management tools are labeled. Advanced menus, staffing, franchises, acquisitions, and expansion controls are follow-ups.
- Situations have table/staff/location text in the side panel, not clickable world-space markers or bespoke animation for every cue.
- Snapshot recovery restores party seating/served food; transient animations are reconstructed cosmetically, not bit-for-bit. No browser reload or hidden-tab GPU test was performed.
- The prior imported assets are CC0-derived head and hand meshes; no new commercially licensed external fully rigged character pack could be downloaded with direct network access blocked. A future full-body asset pass should verify license and rig compatibility.
- Start human playtesting on Standard using Claude's playtesting guide: observe initial purchases, first service, the first memorable guest, and whether speed and goals are discoverable. Record behavior rather than relying on simulated wealth alone.

## Linked construction update
The room now persists the authoritative SIM floor plan instead of recreating the starter every night. Before service, Build & fit out supports moving and rotating owned tables and kitchen stations, selling machines, buying equipment, buying ten seats at a time (five actual two-seat tables), and placing/removing solid or glass dividers. All purchases use SIM's account and catalog. A failed physical placement rolls back the purchase. The renderer's doorway must remain accessible as well as passing SIM validation. Staff & hiring also reads the candidate roster and hires via SIM. The linked adapter exposes read-only catalog and applicant snapshots from the pinned engine; actions still go through SIM.

| Expanded 26-seat restaurant | Character close-up |
| --- | --- |
| ![Expanded room](previews/build-expanded.png) | ![Character close-up](previews/build-character-closeup.png) |

The previous fixed-starter limitation is partially resolved: the current room still fits within the original 9×7 footprint, and new partitions are free because SIM does not price structures. Multi-location editing and a larger building footprint are not implemented. The body contours use the existing CC0 MakeHuman source and the existing skeletal rig, not a newly downloaded full-body pack.

The expanded contract test passed in JavaScriptCore: seven original dinners, all six small purchases, recovery, choices, food, plus moving a table, doorway protection, divider placement/removal, reload, hiring, adding ten seats for $1,200, adding a secondhand oven for $1,600, rollback, invalid purchases, an eighth dinner in the expanded restaurant, and selling the oven with proceeds and floor removal. Previews are software-rendered frames; browser interaction and GPU performance still need testing.
