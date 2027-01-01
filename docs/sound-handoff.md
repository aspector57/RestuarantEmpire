# Sound handoff to Claude

Base reviewed and tested: `e52bef0263d4e006c70f6fe7fbcd7dd2143fcf45` on `claude/funny-darwin-vcvf5p`. The sound branch owns only the sound module, test page, sound asset directory, sound tooling, and sound docs. **Recording-only mixer and two genuine ambience recordings are ready for a partial audition; most sound groups remain missing. Do not integrate until this is audibly approved. No existing game files have been changed.**

## What to add

1. In `tools/build-linked.py`, change the line beginning `linked = ''.join` to prepend the sound module (not a separate external script):

   ```python
   linked = (web / 'room/sound.js').read_text() + '\n' + ''.join((web / f'room/{f}.js').read_text() for f in ('art', 'real', 'people')) + room + '\n' + (web / 'room/walls.js').read_text() + (web / 'room/linked.js').read_text()
   ```

   The module is plain JavaScript, single top-level name `SOUND`. Do not add sound to Dinner3D or pass.html unless intentionally supporting their sound too. No asset inlining is needed. Ship the separate directory `web/room/sound/` beside the HTML. Relative same-origin fetches are local in a packaged app or localhost static server. Chrome file:// blocks fetch, so allow an explicit directory picker (see test page) for raw-file launches, or use a local packaged app server.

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

   `inside` is the existing camera flag. Music maps pizzeria/Italian to trattoria, fine dining to fine dining, coffee/counter to coffee, cheap/diner to diner, everything else to bistro. Pass the explicit mood string if a new concept needs a different mapping. While paused the room tone is softer, no ambient transient timer fires, and music continues. On skipping a night, do not play the events from entirely skipped days; for `skipLinked()` (skip to close inside service), update with speed 12 before the existing loop, then allow the normal close cue. The hard cap and real-time cooldowns also suppress sound storms at any speed. Simulation speed never changes playback rate. Short recorded cues have independent ±2.5% pitch and ±11% volume variation. Hidden tabs suspend the AudioContext and mute the master immediately.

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

- Physical cues: door, chair, cutlery, chop, oven, pass, ticket, order, food, paid, walkout, glass, plate.
- Building cues: pickup, putdown, wall_build, wall_remove, purchase, refused.
- Moments: alert, opening, closing, good_night, bad_night.
- Looping crowd murmur and sizzle respond continuously to actual seated guests and cooking plates. Three distinct recorded room loops blend with seated occupancy; no synthetic fallback and no external runtime network requests.
- 24-source cap includes room loops and music fade-out; lower transient budget when accelerated. Sound effects use real-time cooldowns, event keys and situation UIDs. Audio uses an independent PRNG exclusively.

## Recording bank: blocking work

1. See `docs/sound-credits.md` for source pages, authors and licenses. The partial `web/room/sound/manifest.json` declares every group and contains two 90-second CC0 ambience clips. Do not populate with filenames unless the corresponding licensed real recordings are actually available.
2. Download original 44.1/48 kHz assets manually from source pages. BigSoundBank does not require a login for individual downloads. Audition by ear; retain a minimum of four separate takes per short cue, three unique music tracks per style, independent 60s+ loops for quiet/medium/full occupancy. Keep speech indistinct, no music in the ambience, no garbage-can transients.
3. Prepare a recipe JSON array with one row for each actual clip, e.g. shape below (placeholders only; do not assume the suggested seconds include a good take):
   ```json
   [{"group":"crowd_quiet","input":"/path/to/downloaded.wav","start":0,"seconds":90,"author":"Actual author","source":"https://source-page.example/","license":"CC0-1.0","gain_db":-3}]
   ```
   Run `python3 tools/art/sound/pack.py recipe.json --partial` for a first audition or without `--partial` for release. Requires ffmpeg and ffprobe. The pack tool checks original 44.1/48 kHz, rejects duplicate takes and incomplete full packs, encodes 48 kHz Ogg, stitches recorded loop seams with overlap, writes per-file credits and enforces 40,000,000 bytes. The encoding portion has **not** been run here because ffmpeg and the recordings are absent. Validate the output by ear.
4. Start a local static server from the repo: `python3 -m http.server 8765 --directory web`; open `http://localhost:8765/sound-test.html` and click Enable sound. Or open the test directly, select the `web/room/sound` directory in the picker. It contains manifest.json and actual recordings. The UI reports missing groups and file decode errors; missing cues are silent. Test room-only, all three occupancies, kitchen only, music, each individual take using the recording selector, and then the dinner. Compare with Aaron's listening feedback before integrating. No claim of improved audible quality until Aaron has listened.
5. **Attention:** keep running during a normal attention ding, unless SIM already stops on a required decision. Audio never pauses or resumes SIM. The test banner demonstrates an ongoing dinner, independent of the actual SIM policy.

## Tests

`python3 tools/art/sound/test.py` — passed against pinned real SIM: identical full events, decisions, report and save; 12 consecutive clinks used different fixture takes; three-track music playlist cycled without repeats; all 24 cues, 5 styles and ambience exercised with test-double PCM; 15,000 rapid sim events and 15,000 UI cues peaked at 15 active sources (cap 24), 29,592 attempts rate limited; gesture, sliders, mute, storage and hidden-tab behavior passed. This verifies routing and state isolation, **not** actual sample fidelity, real browser playback or speaker audio.

`python3 tools/art/sound/pack.py empty-recipe.json --partial --check-only` accepted a deliberately empty audition recipe; without `--partial` rejected it as expected. No actual ffmpeg encoding, integrated browser playback, speaker audition, or integration verified. The two actual Ogg files were losslessly trimmed with `tools/art/sound/ogg_prefix.py`; native sample-rate headers and durations inspected. Final seamless loops should be made using the full pack prep tool.

Known: loader validates each recording and keeps music in compressed form, decoding the currently selected track on demand; ambience and short effects remain decoded. Measure memory and track transition quality in a real browser. Browser download eventually succeeded for two CC0 ambience files; DNS remains unavailable to shell. The test page now has quiet and medium crowd clips; the full room temporarily uses the nearest available real recording. Most groups are still absent. No independent audio verdict. Do not report finished sounds until the actual recordings are packaged and approved.
