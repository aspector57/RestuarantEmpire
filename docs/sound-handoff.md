# Sound: how it works

ChatGPT wrote the player (`web/room/sound.js`) and its test. Claude connected it on 2027-01-01 and made the recordings fit.

- **In the game file.** `tools/build-linked.py` packs `web/room/sound/*.mp3` into `Restaurant3D.html`, because a page opened from disk may not fetch files. MP3, because older Safari cannot open Ogg.
- **The recordings** are cut, leveled and encoded by `tools/art/sound/bank.py`. Every short sound comes out equally loud, so loudness is decided in `sound.js` only.
  It reads two npm packages (`game-sound-effects` 0.2.6, `media-cut-workbench-sounds-sfx` 0.1.0), each unpacked in a folder of its name, and the two crowd recordings, which are on the branch `chatgpt/sound` at `1a1acd9`.
- **The music** is played by `tools/art/sound/music.py` on recorded instruments: three pieces for each of five moods. Change `PIECES` for other chords, speeds or tunes.
- **Loops** carry their first .4 s again at the end, and the player turns inside that.
- **Forks and plates** (`clink` in `sound.js`) follow how many people are seated: one every seven seconds from one table, nearly two a second from a full room, none while paused. The distant ones are duller and softer.
- **The crowd** fades between three recordings. The full one is both real rooms at once: there is no recording of a full restaurant yet.
- **Events** reach it through `acceptEvent` in `linked.js`. Events replayed when a saved evening is opened are silent.
- **Nothing plays before the first click**: browsers forbid it. The Sound button has Music, Room, Effects and Mute, kept outside the save.
- **It cannot change a night.** `python3 -B tools/art/sound/test.py` plays the same evening with and without it and compares everything.

Nobody has judged it by ear except Aaron, and only an early 45-second sample. Thin spots: one oven door, one alert, no real chair being pulled out (it is wood creaking).
