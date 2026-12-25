---
name: whatif-toon
description: Make an original "What If" cartoon video (one impossible rule or job, a silly hero in a serious world, one true fact) in a 3D-cartoon look with ink outlines, built in code with three.js and rendered in the browser. Checks on YouTube that the idea isn't already taken before writing. No Blender, no graphics card, no paid voice. Use when someone asks for a What If video, a cartoon explainer, a stylised 3D cartoon short story, or ideas for one.
---

# whatif-toon: original What If cartoons in code

Work in five stages. **Show the user the result of each stage and wait for an OK before the next one.**
**idea check → beat sheet and fact → voice → storyboard stills → render and sound**

Never copy another channel's character, story, title or lettering. Take the *format*, bring your own story.

## 1 · The idea check (before any story)

1. Write 8–10 ideas. Use both kinds:
   - **a rule with a number:** "every step makes you 1% heavier";
   - **a person with an impossible job:** "you've held the Moon on a rope for 1,000 nights and nobody knows". These are taken far less often, because the story is in the person, not the rule.
2. Search **each one** on YouTube with your web search or a YouTube tool, using two different wordings. If you can't search, say so and ask the user to check. Never guess a verdict.
3. Look at the first 20 results and give a verdict:

| Verdict | Rule |
|---|---|
| **TAKEN** | 8 or more results have the same premise, or one big video already tells the same story |
| **CROWDED** | 3–7 have the same premise |
| **CLEAR ENOUGH** | 0–2 share a piece of it and none tells the same story |

4. Show the table: idea, searches used, number of matches, the closest video with its views, verdict. Say "clear enough", never "nobody has done this": a search can miss videos.
5. Recommend one idea. The user picks.

## 2 · The beat sheet and the one true fact

Fill in these seven beats before writing narration (`examples/held-the-moon/beats.md` is a filled one):

| Beat | What it does | Share of the film |
|---|---|---|
| 1. **The ending first** | The biggest picture of the story, already happening | 0–8% |
| 2. **Rewind** | "Let's go back." A counter spins down | to 12% |
| 3. **The job and the secret** | The rule of this world, and what the crowd doesn't know | to 25% |
| 4. **Three fast gags** | The rule in daily life, about 1 s each | to 35% |
| 5. **The mistake** | One small human thing breaks it. Slow windup, 2-frame hit, freeze | to 50% |
| 6. **The chase and the turn** | It gets worse; the hero breaks the secret and the crowd helps. We arrive back at beat 1 | to 77% |
| 7. **The true part, then the object comes back** | One real fact, then one small object from beat 3 changes hands | to 100% |

- **The object:** pick one small thing (ours: red mittens) and keep its colour out of everything else in the film.
- **The true fact:** find **two independent sources** and quote both. If they disagree, use safe wording or another fact. Label it in the film ("Now here's the true part") so nobody mistakes the fiction for fact, and put the source names on screen.
- **Narration:** second person ("you"), present tense, short sentences, 200–230 words for 85 seconds. Every sentence is one shot with one action you can tell with a verb.
- Leave gaps with no words for the big moments (4 s for our sneeze).

## 3 · The voice

- `vo/lines.json` holds the script, the voice and the pause after each line (`gaps`).
- Run `tts.py`, then `assemble_vo.py` (see Commands). You get one track plus the exact time of every word.
- Default: `en-US-BrianMultilingualNeural` at +8%, a free neural voice from edge-tts.
- The user's own recording works too: replace the audio and make a word-time file in the same format.
- **Never type seconds into the film.** Cuts and hits read the word times: `S.dive = w('f11', 'and') - 0.14`. Change the voice and the film re-times itself.

## 4 · The look and the timing

`toon.js` does the look. Don't re-invent it.

1. **Three flat tones.** `toon(color)` gives light, middle and shadow with hard edges and a thin rim light. No gradients, no realistic materials.
2. **Ink.** A second pass finds every edge (object, depth, crease) and draws a dark line. Give touching parts the same `userData.id` to remove the line between them.
3. **One main colour per scene.** Set the sky and the three tone tints together (`MOOD` in the example). Only the story object keeps its own colour.
4. **The hero is simple:** a big head, tiny body, rubber arms (`Puppet`). **Design a new hero for every channel:** change skin, clothes, hat and proportions in `world.js`. Don't publish Dozy as your own character.
5. **The world is serious:** normal buildings, normal neighbours with straight faces. The joke is that only the hero is silly.
6. **Timing:** slow windup (1–2 s), hit in 2 frames, freeze or hold for half a second. Arms and objects overshoot and settle (`back()`).
7. **Nothing stays still for more than 1 s:** breathing, blinking, a slow camera push.
8. **Lettering:** `shout()` for numbers and sounds, on the exact word.
9. No fast full-screen flashes: one 2-frame flash per big hit at most.

Check on full-size stills, every time:
- Is the face visible? Hands, ropes, hats and lettering love to cover it.
- Does the thing the sentence is about fill enough of the frame?
- Do both hands touch what they hold?
- Is there one clear silhouette against a calm background?

**Storyboard first:** `node tools/render3d.mjs still <page> review 1 2.5 4 …` writes `review/sheet.jpg`. Take one still per shot, look at them at full size, fix, and show the user the sheet. Render the film only after an OK.

### The hero rig in one minute

`new T.Puppet(parent, options)` builds a character. Feet stand on y = 0, it faces +z, and it is about 2.2 units tall. Call `pose({...})` on every frame:

| Key | Meaning |
|---|---|
| `hands`, `feet` | `[[left x, y, z], [right x, y, z]]` in the hero's own space; arms and legs bend by themselves |
| `lean, side, twist, crouch, squash, hip` | the body (squash above 0 flattens, below 0 stretches) |
| `nod, turn, tilt` | the head, in radians |
| `eyes` 0–1, `look: [x, y]`, `squeeze: 1` | open or closed eyes, where the hero looks, `> <` eyes |
| `brow: [height, angle]` | a negative angle is worried, a positive angle is angry |
| `mouth: { w, open, smile, teeth }` | `open: 0` draws a line, `0.17` is a shout |
| `cap: [x, y, z]`, `capUp` | where the nightcap's tip hangs, and how far it flies up |
| `handRot`, `footRot`, `elbow`, `knee` | turn a hand or foot, or choose which way an elbow or knee bends |

Options for `new T.Puppet` are the colours (`skin, nose, hand, cuff, shoe, blush`), `topMat`, `legMat`, `cap` + `capMat`, `hair` + `hairStyle` (0-3), `glasses`, and the sizes `headS, bodyR, bodyH, legH, armL`. Things that surprise people:

- **Hands don't follow `lean` or `side`.** They stay where you put them, so when the body leans, move the hands with it or they cross the face.
- **The hair styles are thin.** For a close-up, use a cap or hood, or add your own hair shapes to `puppet.head`.
- **`Wd.sky` always draws small lit stars.** Hide them with `sky.st.visible = false`.

To make a hand hold something in the world, turn the world point into the hero's space with `hold(puppet, i, point)`, as `film.js` does. For a rope, give the same points to the hands and to the `Tube`.

## 5 · Render and sound

- `node tools/render-parallel.mjs <page> out/film.mp4 4` renders in 4 browser windows at once and joins the parts. Use 2 on an older laptop.
- Every frame is a function of time, so any part can be rendered again on its own.
- `python tools/mix.py <page> <narration> out/mix.wav` builds the soundtrack from the page's lists: `window.CUES` (effects), `window.VOICES` (extra voices such as "Help!", as mp3 files in the narration's `extra/` folder) and `window.MUSIC` (a soft score made in code). Final loudness is −14 LUFS.
- Watch the finished file before calling it done, and check the cuts one frame before and after.

## Commands

Set up once:

```
cd tools
npm install --ignore-scripts
pip install edge-tts numpy
```

You also need Chrome or Edge, and ffmpeg on the PATH. `CHROME=<path>` picks another browser; `CPU=1` renders without the graphics chip (much slower).

**Copy the whole skill folder into the user's project first and work in the copy.** The renderer only serves files inside that folder, so your film lives there too (for example `myfilm/`). Run every command from the top of the copy:

```
# a 6-second starter scene
node tools/render3d.mjs still page.html?scene=starter review 0.5 2 4
node tools/render3d.mjs video page.html?scene=starter out/starter.mp4 30

# the full example film (picture, sound, join)
node tools/render-parallel.mjs examples/held-the-moon/film.html out/film.mp4 4
python tools/mix.py examples/held-the-moon/film.html examples/held-the-moon/vo/film.mp3 out/mix.wav
ffmpeg -i out/film.mp4 -i out/mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -movflags +faststart out/final.mp4

# a new voice track for your own script (bash; in PowerShell set $env:LINES etc. first)
LINES=myfilm/vo/lines.json VO=myfilm/vo python tools/tts.py
LINES=myfilm/vo/lines.json VO=myfilm/vo NAME=film python tools/assemble_vo.py
```

Put quotes around the page if your shell treats `?` specially.

## Files

- `toon.js`: the look and the hero rig. `setup, toon, flat, tex, Tube, bez, spline, Puppet, shout, speedLines, glow, vignette, expose`.
- `world.js`: things to put in a scene. Dozy, townspeople, grandma, a kid, houses with lit windows, lamps, cobbles, ropes, the Moon, an umbrella, laundry, and an Earth with real coastlines.
- `starter.js`: the smallest complete scene. Copy it to begin.
- `page.html`: loads a scene (`?scene=name` loads `name.js`; `?scene=myfilm/film` loads `myfilm/film.js`). In a subfolder, import the kit with `../toon.js` and `../world.js`.
- `examples/held-the-moon/`: the whole film from the video: `beats.md`, `facts.md`, `film.js` (20 shots), `film.html`, the script, the voice and its word times.
- `tools/`: `render3d.mjs`, `render-parallel.mjs`, `probe.mjs`, `tts.py`, `assemble_vo.py`, `mix.py`, `sfx.py`.

A scene must call `T.expose(K, DURATION, render)`, where `render(t)` draws the frame at time `t`.

If a pose is measured from where the character stands (`hold()` in the example), place the character first. The example's `render()` runs each shot twice, first without drawing, so nothing is measured from the previous shot.

## Credits

Made by RenderRiches (youtube.com/@RenderRiches). The code is MIT licensed, also for videos you monetise. Coastlines: Natural Earth (public domain) through `world-atlas`. three.js is MIT, Inter is SIL OFL, and edge-tts is installed by pip and not included here.
