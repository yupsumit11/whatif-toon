# whatif-toon

Make an original "What If" cartoon with Claude. It checks that your idea isn't already all over YouTube, plans the story, makes the voice, and draws the film in code. No Blender, no graphics card, no paid voice.

![A cartoon kid and his neighbours pulling the Moon on a rope](images/preview.jpg)

A free Claude skill from [RenderRiches](https://www.youtube.com/@RenderRiches) on YouTube.

## Install

**Claude Code: one command**

Mac, Linux or Git Bash:

```bash
git clone https://github.com/yupsumit11/whatif-toon ~/.claude/skills/whatif-toon
```

Windows PowerShell:

```powershell
git clone https://github.com/yupsumit11/whatif-toon "$env:USERPROFILE\.claude\skills\whatif-toon"
```

**No git? Use the zip**

1. **[Download whatif-toon.zip](https://github.com/yupsumit11/whatif-toon/releases/latest/download/whatif-toon.zip)**. Don't use the green Code button: its zip has the wrong folder name.
2. Add it to Claude:
   - **Claude Code:** unzip it into `~/.claude/skills/`. On Windows that is `%USERPROFILE%\.claude\skills\`.
   - **Claude app:** click **Plugins** in the sidebar, then **Add → Upload plugin**, and choose the zip. If your sidebar still shows **Customize**, go to Customize → Skills → **+** → Create skill → Upload a skill.
3. To render films, use Claude Code (terminal, or the desktop app's Code tab), because they render on your own computer.

A skill can tell Claude to run programs on your computer, so look inside before you install one, including this one. Start with [SKILL.md](SKILL.md).

## Use it

Ask Claude Code: **"Use the whatif-toon skill. Give me What If ideas and check every one on YouTube."**

Claude shows you each step before the next one: ideas with verdicts, the story plan and its one true fact, the voice, a storyboard, and the finished film.

**Please design your own hero.** A channel needs its own face, and changing Dozy's skin, clothes and hat takes a few lines in `world.js`.

## You need (all free)

- Node.js 18 or newer, and Python 3.10 or newer
- FFmpeg on your PATH
- Google Chrome or Microsoft Edge

Claude does the rest of the setup. An ordinary laptop with built-in graphics is enough.

## What's inside

| Path | What it is |
|---|---|
| `SKILL.md` | The steps Claude follows |
| `toon.js`, `world.js` | The cartoon look, the character rig and things to put in a scene |
| `starter.js` | The smallest complete scene to start from |
| `examples/held-the-moon/` | The complete "What If You Held the Moon?" film from the video |
| `tools/` | Voice, render and sound tools |

## More free skills

- [blocky-story-shorts](https://github.com/yupsumit11/blocky-story-shorts): Vertical "In this town…" story Shorts in a blocky 3D game look.
- [motion-picker](https://github.com/yupsumit11/motion-picker): Picks the right animation repo for your job, and tests it before you commit.
- [doc3d](https://github.com/yupsumit11/doc3d): True-story 3D documentaries, with two sources for every fact. The full Mona Lisa film is inside.

## Licence

[MIT](LICENSE): free to use, change and share, also for videos you monetise. Two exceptions: the voice recordings in `examples/` were made with Microsoft Edge voices, so make your own voice track for your videos, and the coastlines in `land.json` come from world-atlas (see [THIRD-PARTY.md](THIRD-PARTY.md)).

Not affiliated with Anthropic or Microsoft.
