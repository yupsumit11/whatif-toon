# Soundtrack: narration at -17 LUFS + the page's extra voices, sound cues and score, final mix at -14 LUFS.
#   python tools/mix.py <page> <narration.wav|mp3> <out.wav>
# The page sets window.CUES = [[type, t, gain, {opts}]], window.VOICES = [[file in <narration folder>/extra, t, gain dB, filter?]],
# window.MUSIC = [{from, to, chords, gain, bpm, style?}] and window.DURATION. Needs ffmpeg and numpy.
import json, subprocess, sys, os, pathlib, tempfile
page, narr, out = sys.argv[1:4]; HERE = pathlib.Path(__file__).resolve().parent; X = pathlib.Path(narr).resolve().parent / 'extra'
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
run = lambda *a: subprocess.run(['ffmpeg', '-v', 'error', '-y', *map(str, a)], check=True)
p = subprocess.run(['node', str(HERE / 'probe.mjs'), page, '1', 'JSON.stringify({cues: window.CUES || [], voices: window.VOICES || [], music: window.MUSIC || [], D: window.DURATION})'], capture_output=True, text=True, encoding='utf-8')
line = [l for l in p.stdout.splitlines() if l.startswith('1 ')]
if not line: sys.exit('could not read window.CUES from the page:\n' + p.stdout + p.stderr)
d = json.loads(json.loads(line[-1].split(' ', 1)[1])); D = d['D']; tmp = pathlib.Path(tempfile.mkdtemp())
run('-i', narr, '-af', f'loudnorm=I=-17:TP=-2:LRA=11,aresample=48000,apad=whole_dur={D}', '-ar', 48000, '-ac', 2, '-t', D, tmp / 'n0.wav')
inp, flt = ['-i', tmp / 'n0.wav'], []
for i, (n, t, g, *fx) in enumerate(d['voices'], 1):
    inp += ['-i', X / f'{n}.mp3']; flt.append(f'[{i}]atrim=0.05,asetpts=PTS-STARTPTS,{fx[0] + "," if fx else ""}aresample=48000,volume={g}dB,adelay={int(t * 1000)}:all=1,aformat=channel_layouts=stereo[k{i}]')
k = len(d['voices']); flt.append('[0]' + ''.join(f'[k{i}]' for i in range(1, k + 1)) + f'amix=inputs={k + 1}:normalize=0:duration=first,alimiter=limit=0.85:level=0[o]')
run(*inp, '-filter_complex', ';'.join(flt), '-map', '[o]', '-ar', 48000, '-ac', 2, tmp / 'n1.wav')
(tmp / 'cues.json').write_text(json.dumps({'duration': D, 'cues': d['cues'], 'music': d['music']}), encoding='utf-8')
subprocess.run([sys.executable, str(HERE / 'sfx.py'), str(tmp / 'cues.json'), str(tmp / 'n1.wav'), out], check=True)
print(f"{out}: {D:.2f} s, {len(d['cues'])} cues, {k} voices, {len(d['music'])} music sections")
