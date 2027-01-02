# Should The Pass move to Godot?

Claude, January 2, 2027. An assessment, not a migration: nothing in the game changed for it. It builds on [ChatGPT's study](godot-room-study.md) and goes one step further, to a live connection.
**Measured** means run on our code, with the command given. **Estimate** means judgment, and says what it rests on.

## Executive summary (to share)

- **The rules can stay exactly as they are.** All 36 rule files ran, unchanged, inside Godot 4.8. After 30 days the saved game matched the browser engine's to the last number. A whole dinner was played live, frame by frame, with no lost events and about a quarter of a millisecond of work a frame. At 60 frames a second there are 16.7.
- **So the choice is smaller than "rewrite or not".** It is: who draws the room and the screens?
- **Recommendation: build one restaurant in Godot, with our existing rules inside it, and decide from that.** If it passes the tests below, use Godot for the commercial release. If not, ship the current game as a desktop app, which already works. Do not rewrite the rules in C# or GDScript.
- **Until that decision, stop adding graphics technology to the current game.** Rules, stories, balance and words are safe to continue: they carry over.
- **The cost people will underestimate is not the room, it is the office.** About 3,400 lines of management screens are a web page. Godot cannot show a web page, so every one would be rebuilt.
- **Godot will not by itself make people look real.** We have 22 recorded movements and 35 bodies. Better acting needs more animation and better characters in either engine.
- **Play the current game first.** No engine answers whether the game is fun, and that is still the largest unknown.

## 1. What we have

### How independent are the rules?

| Measured | Result |
|---|---|
| Rule files that touch the page, browser storage, timers or the network | **0 of 36** |
| Ways browser formatting is used | `toLocaleString`, 46 places, only to put commas in sentences |
| Same 30 days in Node, Godot + V8 and Godot + Jint | **Identical saves, no value differs** |
| Same 30 days in QuickJS, a tiny engine | Every number the same. 41 sentences lost their commas |
| `5-expansion.json` loaded in Godot, ten days, dinner, save and reload | Works, same cash |

| System | Tied to the page? | Tied to JavaScript? |
|---|---|---|
| Finance, operations, staff, guests, rivals, careers, stories, expansion, save format and old-save steps | No | Yes, 15,800 lines, 660 named functions sharing one scope |
| Where a save is kept | Yes: browser storage, or files in the desktop app | Small to replace |
| Management screens, `pass.html` (3,400 lines, 14 panels) | **Completely** | Read the game's insides directly in 236 places, and the official door (`SIM`) once |
| Room, `web/room/` (about 6,300 lines of our own) | Yes, Three.js and the page | Talks to the rules through `SIM`, which is why it can be replaced |

**What this means.** The business simulation is portable as a block and very hard to translate piece by piece. Hosting it is cheap. Rewriting it is not.

### The C# we already have

- **Measured:** 11,900 lines, 300 tests pass, 14 skipped.
- It is the August game: no stories, guests with names, expansion, events, franchises or difficulty. Its saves are a different format and its numbers differ.
- **Reuse its tests and ideas, not its engine.** Two sets of economics that drift apart has been this project's most repeated bug. I agree with ChatGPT here.

### What moves across

| Asset | Moves? |
|---|---|
| 94 music and sound files, credits and licenses | Directly |
| Dish, staff, story and market data | Directly, with the rules |
| 100 models, made by our own Blender scripts | The shapes yes, through Blender's standard export. Their finish does not: we keep color, roughness and shine on each corner of a model, which needs one custom Godot material. Estimate |
| 74 surface pictures | Directly |
| 35 bodies and 22 movements (Microsoft Rocketbox, MIT) | Yes, from the originals. Our cloth, recolored shirts, hair and the three couples need converting. Estimate |
| Faces, hands on forks and trays, weather, signs, walls | The rules of thumb yes, the code no |
| Lighting, mirror floor, lens, all shaders | Rewritten, mostly by switching on what Godot already has |
| Office, title, creators, tutorial, story screens | Rewritten. Words and designs carry over |

## 2. Three ways forward

| | Keep Three.js, ship as an app | Everything in Godot | **Hybrid: our rules, Godot's room** |
|---|---|---|---|
| Performance | Measured on an M1 Pro: about 60 frames a second with 26 seats, 43-60 with 136 | Likely better in big rooms. **Not measured** | Same drawing as full Godot. Rules cost 0.24 ms a frame (measured) |
| Graphics | Good. Every improvement is hand-written by us | Lighting, shadows, reflections, animation blending and cutscene tools included | Same |
| Speed of work now | Fastest: nothing to rebuild | Slowest: months before we are level | A few weeks before we are level |
| Speed of work later | Slower for graphics, as we maintain our own small engine | Good, once level | Good. Two languages to keep apart |
| Upkeep | One scope for all room files; an 84 MB page (GitHub's limit is 100) | One clean project, after re-proving every rule | Clear line: rules decide, Godot shows |
| Working with AI | **Best.** I can play, test and photograph it here by myself | Weaker: scenes and looks need a real graphics card and a person's eye | Rules stay as easy as now, the room becomes weaker |
| Ready-made assets | Any standard model, no editor | Standard models, an editor, an asset store | Same as Godot |
| Mac and Windows | Works in tests on Linux; never yet run on a Mac or Windows | Supported | Supported, plus one extra part to package |
| Steam | Can be sold. The in-game overlay is unreliable, worst on Mac | Normal route | Normal route |
| Consoles one day | Practically no | Through porting companies; C# support must be checked | Same, and the JavaScript part adds a question |
| Largest risk | We hit a ceiling in looks and animation | We spend months and the game plays differently | The office rebuild, and packaging |

A useful precedent: *Vampire Survivors* launched on web technology, sold very well, and moved to a full engine later for speed and consoles. Shipping first was not a mistake, and neither was moving.

### Hybrid: the points ChatGPT asked about

- **Connection.** Put the rules in the same program, not in a second one beside it. A second program brings start-up, crashes, security prompts and reconnecting. In the same program a call is a function call. The list ChatGPT made for reconnecting then mostly disappears.
- **Which JavaScript host?** Both worked. Measured on a busy test machine:

| | Loads in | One dinner frame, mean / worst | Skipping a day, 1 restaurant |
|---|---:|---:|---:|
| V8 (Chrome's engine) | 0.1 s | 0.24 / 5-11 ms | 16 ms |
| Jint (pure C#) | 0.3 s | 0.27 / 57-65 ms | 130 ms |

  V8 is the better fit. Jint is simpler to package and eight times slower, with pauses a player would see. Either way, skip weeks on a background thread: in Node a 50-restaurant group takes about a quarter of a second a day.
- **Time and animation.** The rules own the clock. Animation never delays them. A cook's plating is fitted to the minutes the rules give.
- **Saves.** Same JSON, same version, same steps for old saves. A save could move between both games.
- **Packaging.** V8 is native code, one build each for Apple silicon and Windows, and must be signed with the app. All are published. **Nobody has exported or signed this yet**, and Apple's rules for programs that compile code as they run need an entitlement. This is the largest technical unknown, so the prototype tests it early.
- **The office.** The true bill. 14 panels lean on the game's insides in 236 places. Move those readings behind `SIM` first, one panel at a time. **This is useful even if we never leave Three.js**, and it is the best preparation there is. An embedded browser inside Godot would save the rewrite, but would bring back the size, the overlay trouble and a second look. Use it in a prototype, not in a product.

### Where I disagree with ChatGPT

1. **"Two simulations" is less encouraging than it sounds.** The C# one is months behind and should not decide anything.
2. **Replaying a finished dinner did not test the hard part.** It read a file afterwards. The live test now exists, and passed.
3. **Its event count differs from play.** It stepped five minutes at a time; a game steps every frame. Same bills, but the prototype must use frames.
4. **"Before investing in more graphics" is right, but the office matters more than the room.** The prototype must include one real office screen, or it proves the cheap half.
5. **"Gradually move systems into C#" should not be a plan.** Two rule languages is how we get two answers. Move one only when a measurement demands it.

## 3. Against the creative vision

| Ambition | Does the engine decide it? |
|---|---|
| Recognizable, customizable people | Partly. Godot blends movement and swaps clothing with far less custom code. Faces and bodies still have to be made or bought |
| Detailed interiors and building | Slightly. Both can. Ours works today |
| Natural guests and staff | Mostly no. What they do comes from the rules; how it looks needs more movements. Blending and reaching are easier in Godot |
| Seasons, weather, light | Yes, in Godot's favor |
| Cook-offs and cinematic moments | **Yes, strongly.** A timeline, cameras and animation editor against writing each by hand |
| Character creator, city selection | No. Mostly interface design, and ours exists |
| Many restaurants at once | No. Rules only. One is drawn at a time |
| Deep business simulation | No. It must not be rewritten |
| Mac and Windows downloads, Steam | Godot is the more ordinary route. Ours can be sold as it is |

## 4. Effort

| Part | Kept in the hybrid | Kept in a full rewrite |
|---|---:|---:|
| Rules, careers, stories, expansion, balance, save format | ~100% (measured) | Ideas and words; the code 0% |
| Tests and simulations of the rules | ~100% | Most must be rewritten |
| Words and story | ~100% | ~100% |
| Sound | ~95% | ~95% |
| Models, surfaces, people | ~70% | ~70% |
| Room code | ~10% (ideas, distances, routes) | ~10% |
| Management screens | ~20% (design, words) | ~20% |

Everything unmarked is an estimate.

**How long, estimates with weak confidence.** One real yardstick: the whole 3D room was made between December 29 and January 2, by AI, with Aaron reviewing. Aaron's testing was the limit, not typing.

| | Estimate |
|---|---|
| The prototype below | 3-6 days |
| Hybrid, level with today | 4-8 weeks, about half of it the office |
| Full rewrite, level with today | 3-6 months, and a long tail of "it used to do that" |
| Three.js, ready for Steam | 2-4 weeks: real Macs and PCs, signing, Steam, speed on weak machines |

**Now or later?** For the rules it makes no difference, as they come along at any time. For the room and the office it is cheaper now: every week of new screens and graphics is work done twice. That is a reason to **decide** soon, not to move before the prototype.

**Is there a limit today that forces a move?** Honestly, no. The game runs, saves and sells as it is. What we have is a rising price for each visual step, no tools for cutscenes or animation, a file near GitHub's limit, and an awkward Steam overlay. File size can be solved in the desktop app by keeping art in separate files.

## 5. The prototype

Isolated in its own folder. Delete it and nothing is lost. `tools/godot-bridge/` already holds the live connection.

**Contents.** `docs/playtest/5-expansion.json`; its restaurant with the same plan, furniture, camera angle and evening light. Six different guests, one cook, one server. They arrive, sit, order, cook, serve, eat, pay and leave, driven live by the rules. A window with a street and rain. Orbit and zoom. **One real office screen: the menu with its prices.** One ten-second staged moment with two cameras.

**In this order, stopping at the first failure:**

1. **Package first.** An empty room with V8 inside, exported for Mac and Windows, signed, opened by Aaron. One day.
2. One guest and one server complete a dinner.
3. Six guests, light and street, beside the same frame of today's game.
4. The menu screen, and the staged moment.

| Test | Pass |
|---|---|
| Opens on Aaron's Mac and one Windows PC, no network | Both |
| Same seed, same dinner as today's game | Identical save |
| Speed on the same Mac at the same size | 60 frames a second at 26 seats; above today's 43-60 at 136 |
| Worst pause in service | Under 33 ms |
| Start to playing | Under 10 s; today's measured the same day |
| Side-by-side stills, hidden labels | Aaron and one other person prefer Godot in at least 4 of 5 |
| "Which table needs attention?" | Answered within 3 seconds, no slower than today |
| Time to add one new animation, and to make the staged moment | Each at most half of today's, both timed |
| The menu screen | Done in two days or less. Times 14, this prices the office |

It proves whether the picture, the tools and the packaging earn a rebuild. It does not prove that the finished game is better or that people will buy it.

## 6. What I would do

As technical director: **the hybrid, on condition of the prototype.** The rules are the valuable part and are proven to move intact. A few days old, the room is the cheap part. The ambitions that make this game memorable, staged moments, people who act and seasons, are what an engine is for. And we should not be maintaining our own graphics engine in two years.

What would change my mind: V8 cannot be packaged and signed simply; the menu screen takes a week; or the stills are not clearly better. Then ship Three.js and be content.

**Not** a full rewrite, in either language, in any case I can see.

Your brother's Godot experience is a real advantage. His code is a different game and should not be a reason by itself.

### Decisions for Aaron

1. Approve the prototype, and who builds it. I suggest Claude the connection and the service, ChatGPT the look, the menu screen and the staged moment.
2. Pause new graphics technology in the current game until it is judged.
3. Allow me to move the office's readings behind `SIM`. It pays off either way.
4. Confirm that consoles are not a goal for the first release.

## Checked and not checked

- Live test: `python3 tools/godot-bridge/run.py <Godot 4.8 .NET>`, on Linux, without a picture. ChatGPT's replay gives the same results here as on the Mac.
- **Not checked:** how Godot draws our room, its speed on any real machine, export, signing, notarization, Steam, and converting our models. Three.js speeds are from an M1 Pro on December 31.
- Outside facts, from secondary sources unless marked: Godot 4.8 came out on December 10 and its C# needs .NET 10 ([indietooling](https://indietooling.com/posts/godot-4-8-stable)); C# projects run on desktop but not on the web ([Godot manual](https://docs.godotengine.org/en/4.4/tutorials/scripting/c_sharp/c_sharp_basics.html)); overlay trouble with web-based games ([steamworks.js](https://github.com/ceifa/steamworks.js/issues/97), and [a guide that reports it working on Mac](https://github.com/ArtyProf/steamworks-ffi-node/blob/main/docs/STEAM_OVERLAY_INTEGRATION.md)); *Vampire Survivors* ([PC Gamer](https://www.pcgamer.com/vampire-survivors-set-for-hefty-fps-boost-as-its-new-engine-finally-gets-a-release-date-its-like-a-completely-different-game/)). A ready-made plugin for JavaScript in Godot exists, and calls itself still under testing ([GodotJS](https://github.com/godotjs/GodotJS)); we do not need it.
