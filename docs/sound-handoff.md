# Sound handoff to Claude

Base reviewed and tested: `e52bef0263d4e006c70f6fe7fbcd7dd2143fcf45` on `claude/funny-darwin-vcvf5p`. The sound branch adds new files only. **No existing game files have been changed; the integrated game remains silent until you wire the module in.**

## What to add

1. In `tools/build-linked.py`, change the line beginning `linked = ''.join` to prepend the sound module (not a separate external script):

   ```python
   linked = (web / 'room/sound.js').read_text() + '\n' + ''.join((web / f'room/{f}.js').read_text() for f in ('art', 'real', 'people')) + room + '\n' + (web / 'room/walls.js').read_text() + (web / 'room/linked.js').read_text()
   ```

   The module is plain JavaScript, single top-level name `SOUND`. Do not add sound to Dinner3D or pass.html unless intentionally supporting their sound too. No asset inlining is needed.

2. In `linked.js`, near `boot();`, add a trusted-click unlock and a persistent header button. Do not call start on page load.

   ```js
   document.addEventListener('click', e => {
     if (e.isTrusted) SOUND.start();
   }, {capture:true});
   const soundButton = document.createElement('button');
   soundButton.type = 'button';
   soundButton.textContent = 'Sound';
   soundButton.setAttribute('aria-label','Sound settings');
   soundButton.onclick = () => { SOUND.start(); SOUND.settings(); };
   document.querySelector('header').append(soundButton);
   ```

   Adapt button placement if the header has changed, or use an always-accessible settings menu. The dialog is native and accessible, with Music, Room, Effects, Mute. Audio settings live in localStorage at `restaurant-3d:audio:v1`, not the save. `SOUND.settings({music:.2,room:.6,effects:.7,mute:false})` is the alternate UI API. It returns a copy of settings. No-argument `settings()` opens the built-in dialog.

3. In `beginLinked(room)` call `SOUND.reset()` at its beginning. In `linkedOpen()`, after the successful `beginLinked(night)`, insert `SOUND.play('opening');`. Don't play the opening cue when restoring a saved night.

   Change the acceptEvent declaration to:

   ```js
   function acceptEvent(e, quiet=false) {
     if(seenKeys.has(e.key))return; if(e.key)seenKeys.add(e.key);
     if(quiet!==true) SOUND.event(e);
     // ...existing body unchanged
   }
   ```

   **Important:** existing `forEach(acceptEvent)` passes an index as the second argument, so use the strict `quiet!==true` test, or change all calls to `forEach(e=>acceptEvent(e))`. In `restoreLinked(room)` replace only the replay line with `engine.eventsAfter(null).forEach(e=>acceptEvent(e,true));` (historical events are silent). Do not change other event dispatch. Pass the house event even if there is no matching party, before the current early return.

   For rare questions without a `house_event`, immediately after `pending=step.stopped||null;` in `advanceLinked`, add:
   ```js
   if (pending) SOUND.event({...pending,type:'house_event',asked:true});
   ```
   UID deduplication prevents a double chime. Manager-resolved or automatic house events (`asked:false`) are quiet.

4. Twice a second in `linkedFrame(now)` (outside its service/animation condition, before `last=now;`), update audio from public state. Declare `let lastSoundUpdate=-Infinity;` immediately before the function. Reuse the most recent public room snapshot instead if you already cache one.

   ```js
   if(now-lastSoundUpdate>=500){
     lastSoundUpdate=now;
     const room=sim&&!sim.done ? engine.room() : null;
     const parties=room?.parties||[];
     SOUND.update({
       seated:parties.filter(p=>p.stage!=='arriving').reduce((n,p)=>n+p.size,0),
       cooking:parties.reduce((n,p)=>n+p.plates.filter(x=>x.state==='cooking').length,0),
       speed:room?speed:0, paused:!room||!speed||!!pending,
       inside, style:restaurant?.concept||'bistro'
     });
   }
   ```

   `inside` is the existing camera flag. Music maps pizzeria/Italian to trattoria, fine dining to fine dining, coffee/counter to coffee, cheap/diner to diner, everything else to bistro. Pass the explicit mood string if a new concept needs a different mapping. While paused the room tone is softer, no ambient transient timer fires, and music continues. On skipping a night, do not play the events from entirely skipped days; for `skipLinked()` (skip to close inside service), update with speed 12 before the existing loop, then allow the normal close cue. The hard cap and real-time cooldowns also suppress sound storms at any speed. No pitch or playback rate is changed. Hidden tabs suspend the AudioContext and mute the master immediately.

5. In `finishLinked()`, after the existing `const day=end.day;`, insert:

   ```js
   SOUND.update({seated:0,cooking:0,speed:0,paused:true,inside,style:restaurant?.concept});
   SOUND.play('closing');
   SOUND.play(engineCash()>=openingCash?'good_night':'bad_night');
   ```

   The classification is the actual cash change, not a random mood. Change to tonight's operating profit if a later API exposes it distinctly. Cues are short and quiet; closing and recap can overlap at low gain.

6. Building calls (only after a validated action; never infer success from clicks):
   - `selectLinkedTile`: after assigning `buildTile=tile` to an existing movable piece, `SOUND.play('pickup');`. After `const problem=moveLinked(buildTile,tile);`, `SOUND.play(problem?'refused':'putdown');`. For the old tile partition tool, after configurePartition returns use `SOUND.play(problem?'refused':partitionTool==='remove'?'wall_remove':'wall_build');`.
   - `rotateLinked`: after `const problem=commitLayout(p);`, `SOUND.play(problem?'refused':'putdown');`.
   - `buyLinkedSeats` and `extendLinked`: after the success logic and immediately before the final `showBuild`, `SOUND.play(r.ok?'purchase':'refused');`.
   - `buyLinkedMachine`, `sellLinkedMachine`: after `buildTransaction` returns, before `showBuild`, `SOUND.play(problem?'refused':'purchase');`.
   - `buyLinked`: immediately after the SIM.do result, `SOUND.play(result.ok?'purchase':'refused');`.
   - `walls.js`, `buildWalls`: replace the removal return `return commitLayout(p)||(gone.length===1?...);` with `const error=commitLayout(p); SOUND.play(error?'refused':'wall_remove'); return error||(gone.length===1?'Wall taken down.':gone.length+' sections taken down.');`. For new walls replace `return commitLayout(p)||note;` with `const error=commitLayout(p); SOUND.play(error?'refused':'wall_build'); return error||note;`. Add `SOUND.play('refused');` to validation-return branches where the attempt is refused, not on mere hover.
   - `kitchenWall`, `setSeat`, `useDesign`, style setters: optionally play `putdown` or `wall_build` only on successful commit; use `refused` when the validation returns a message.
   - If office purchases need equivalent sounds, add the calls in the 3D office wrapper at confirmed outcomes, rather than wrapping SIM.do or editing the core. Keep the office independent.

## Calls and cues

`SOUND.start()`, `SOUND.event(e)`, `SOUND.update({seated,cooking,speed,paused,inside,style})`, `SOUND.play(name)`, `SOUND.settings()`, `SOUND.reset()`, `SOUND.stats()`. Calls before unlock are silent. Unknown events and names are ignored. `SOUND.names` and `SOUND.styles` give the complete lists.

- Physical cues: door, chair, cutlery, chop, oven, pass, ticket, order, food, paid, walkout.
- Building cues: pickup, putdown, wall_build, wall_remove, purchase, refused.
- Moments: alert, opening, closing, good_night, bad_night.
- Looping crowd murmur and sizzle respond continuously to actual seated guests and cooking plates. No samples or network.
- 24-source cap includes room loops and music fade-out; lower transient budget when accelerated. Sound effects use real-time cooldowns, event keys and situation UIDs. Audio uses an independent PRNG exclusively.

## Testing

Open `web/sound-test.html` in a local browser, click Enable sound, audition all 22 cues and five musical styles, vary guest and kitchen sliders, test the camera and speed, try mute and the 60-second dinner. It uses only fake service events and does not load the SIM.

Run `python3 tools/art/sound/test.py` from your checkout. The test concatenates unmodified core scripts in documented order and tests real SIM from the same seed/save twice, comparing the complete event stream, decisions, report and final save. The second run feeds every event twice and updates the mixer. The Web Audio double independently counts live sources, validates PCM, stresses rapid speed/style changes, tests storage, gesture gate, mute and visibility. It does not test actual speakers, browser scheduling or audibility.

At the pinned base, the JavaScriptCore test passed: identical real SIM night, all 22 cues, five moods, two ambience buffers, 15,000 event calls plus 15,000 UI cues under the 24-source cap, with 13 concurrent sources observed. Headless Chrome exited 134 in this environment. Real listening and browser interaction are still unverified; the synthetic murmur and instrument timbres should be tuned after listening. The current browser build was not regenerated so Claude can integrate without conflicts. 
