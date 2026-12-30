# Narrative — a sketch, not a spec

Aaron, 2026-11-27: *"we should add some type of Narrative campaign in my opinion, in addition to
what we already have, would this be too conflicting?"*

Not conflicting. **Two of the six Binding Principles actively ask for it** and are currently unmet:

> **3.** Rivals are relationship-bearing NPCs, not fixed antagonists. They can become allies as
> plausibly as enemies.
>
> **6.** Design for memorable moments, not just balanced systems.

Principle 3 is not a hope, it is a written commitment, and nothing in either build honors it. So
narrative is not new scope — it is scope already promised and not yet built.

---

## The one rule that keeps it safe

**Narrative supplies pressure and occasion. It never supplies permission.**

That is the whole guardrail, and it comes straight out of Binding Principle 4:

> Expansion is capital-gated, not milestone-gated. No quest flags or artificial unlocks — when the
> player can genuinely afford it, they can do it.

| Allowed | Forbidden |
|---|---|
| A rival opens across the street and takes your trade | "You may not open a second restaurant until Chapter 2" |
| A critic books a table for Friday | A story beat that grants you the premium supplier |
| A chef you beat offers to come and work for you | A named chef who only appears after a cutscene |
| A landlord who has watched you succeed wants more rent | A plot flag that raises your floor-area cap |

The left column is all *reasons, deadlines and opportunities*. The right column is all *permission*,
and the star ladder was quietly doing exactly that until 2026-11-27 — premium suppliers behind ★1,
the dear pitches behind ★2 — with a probe asserting it. Both are now earned on figures the player
can read (standing and awareness). **Do not reintroduce gating through the story door.**

---

## What already exists and is narrative-shaped, but has no memory

This is the cheap part, and it is most of the work already done:

- **Competitions have named rivals.** `COMP_RIVAL_NAMES` holds ten of them — Lena Moreau, Dmitri
  Volkov, Priya Nair, Marco Esposito, Yuki Tanaka, Claude Berger, Rosa Delgado, Ewan MacLeod, Amara
  Diallo, Henrik Sorensen. **They are redrawn at random for every judging.** Marco Esposito beating
  you at the County Plate is forgotten by next year, and he may simply not be there.
- **A circuit that already climbs** from the Harvest Street Fair to the World's Table, with fees,
  prize money, a themed basket and a podium.
- **Events with faces**: `critic`, `celebrity`, `influencer`, `bigparty`.
- **A landlord** who can see you making money and asks for more of it.
- **Staff who can be poached**, which means somebody is doing the poaching.
- **The guest's ask** (shipped 2026-11-27) — a stranger leaves a truffle and a challenge.

**So there is a cast, a venue and a calendar, and no continuity.** Everything is drawn fresh and
forgotten. Narrative here is mostly a matter of giving what exists a memory.

---

## The proposal, cheapest first

### 1. One rival who persists — build this first

A single named rival, drawn once at the first competition you enter and **kept for the run**.
They have:

- **A concept and a street**, so they are a restaurateur rather than a scoreboard entry.
- **A trajectory** — they climb the circuit roughly as you do, so they keep turning up.
- **A relationship number**, from hostile through neutral to friendly, moved by what actually
  happens: beating them narrowly, beating them badly, losing to them, entering a competition they
  were going to win, poaching their chef, sourcing from their supplier.
- **Consequences on both ends.** Hostile: they open near you (the cannibalization machinery already
  models the street being finite), they bid for your staff, they undercut you. Friendly: they tip
  you off about a pitch, recommend a supplier, send trade your way when they are full, and — the
  thing Principle 3 is really asking for — they can end up working with you.

**Why this one first:** it satisfies Principle 3 on its own, it reuses the competition circuit, the
cannibalization model, the poaching system and the events frame, and it needs no new simulation.
It is a persistence layer over systems that already work.

**And it must feed back into simulation state**, or the anti-pattern list kills it:

> **Disconnected skill layers** — if a player action doesn't feed back into simulation state, cut it.

A rival who only appears in text is decoration. Theirs has to move footfall, wages or sourcing.

### 2. The ladder as chapters

The five rungs already have names and blurbs: *Find your feet · Run it properly · More than one
room · A name · The best there is*. As of 2026-11-27 each rung carries a `means` line describing
what clearing it says about the business, because the old `unlocks` line was advertising rewards —
★3's "chefs with names of their own" and ★4's "the best kitchen equipment made" had never been
implemented at all.

**A rung is a chapter break: a good place for something to happen, never a place where something
becomes legal.** Clear ★2 and the rival notices you. Clear ★4 and someone from your past turns up.
The ladder already latches, already climbs in order, and already fires a line when it moves.

### 3. Recurring guests (first version built: `web/core/regulars.js`)

The guest's ask already introduces a stranger with a parcel. Letting a few guests recur — the
regular who always orders the risotto, the one who brought the truffle and comes back to see what
you did with it — costs very little and is where "memorable moments" actually live. It also gives
the complaint system (`Complaint.cs`, with the guest's own words and a severity) somebody to be.

---

## What not to build

- **No dialogue trees.** RE1 and RE2 both had interactive dialogue, and it is the most expensive
  and least reusable thing in them. A rival who acts on the simulation is worth more than one who
  talks.
- **No scripted scenarios with fixed openings.** They conflict with a sandbox where the player picks
  concept, street and hours, and they date instantly.
- **No fail states from story.** Difficulty comes from legible cause and effect (Principle 2).
  Losing because of a plot beat is the definition of unfair.
- **Not a protagonist with a fixed name.** RE1 was Armand LeBoeuf's story. This game already asks
  for your chef and your restaurant's name at setup.

---

## The bar it has to pass

Borrowed from how everything else here gets judged — `StrategyDiversity` asks whether there are
several ways to play, `levers.js` asks whether a lever has an interior optimum. The narrative
question is:

> **Does the rival change what the player does?**

If two runs with a hostile rival and a friendly one produce the same decisions, the layer is
decoration and should be cut. A probe should be able to state the difference in covers, wages or
sourcing — not in text.

A second, cheaper check: **would it look absurd if you could watch it happen?** That standing test
caught chefs plating food for tables that had already left. A rival who congratulates you on a
competition you lost fails it.

---

## Status

The rival now has a full design in `rival.md`. Nothing here is built. It is a sketch for Aaron to react to, written down rather than
left in a conversation because nothing here lives in a chat.

The first increment, if it is wanted, is **one persistent rival with a relationship number and two
consequences — one hostile, one friendly** — plus a probe that measures whether the two produce
different play.
