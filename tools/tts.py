# Voiceover: vo/lines.json -> vo/<id>.mp3 + vo/<id>.words.json (word start/end in seconds)
# Edge TTS at cfg rate/pitch, then long pauses are tightened (word times remapped) and a punchy voice chain is applied.
# python tools/tts.py [id ...]          env LINES (script file), VO (voice folder), TTS_RATE / TTS_PITCH / TTS_OUT override
import asyncio, json, os, sys, pathlib, subprocess
import numpy as np
import edge_tts

ROOT = pathlib.Path(__file__).resolve().parent.parent
cfg = json.loads((ROOT / os.environ.get('LINES', 'vo/lines.json')).read_text(encoding='utf-8'))
RATE = os.environ.get('TTS_RATE', cfg['rate']); PITCH = os.environ.get('TTS_PITCH', cfg.get('pitch', '+0Hz'))
VO = ROOT / os.environ.get('VO', 'vo')                     # voice folder (env VO, relative to the skill root)
OUT = pathlib.Path(os.environ.get('TTS_OUT', VO)); OUT.mkdir(parents=True, exist_ok=True)
RAW = VO / 'raw'; RAW.mkdir(exist_ok=True)
only = set(sys.argv[1:])
SR = 48000
CHAIN = ("highpass=f=80,equalizer=f=200:t=q:w=1:g=1.5,equalizer=f=3200:t=q:w=1.2:g=3,"
         "acompressor=threshold=-20dB:ratio=3:attack=5:release=80:makeup=2")

def tighten(x):
    """Shorten every pause of 0.3 s or more; returns new audio and a time map old->new."""
    hop = SR // 100; n = len(x) // hop
    db = 20 * np.log10(np.array([np.sqrt(np.mean(x[i*hop:(i+1)*hop] ** 2)) for i in range(n)]) + 1e-9)
    quiet = db < -45
    cuts = []  # (start_sample, end_sample) to remove
    i = 0
    while i < n:
        if quiet[i]:
            j = i
            while j < n and quiet[j]: j += 1
            L = (j - i) / 100
            if i == 0: keep = .05
            elif j >= n: keep = .25
            else: keep = min(.38, .2 + .3 * max(0, L - .35)) if L >= .35 else L
            if L - keep > .01:
                a = i * hop + int(keep / 2 * SR); b = j * hop - int(keep / 2 * SR)
                if i == 0: a, b = 0, j * hop - int(keep * SR)
                if j >= n: a, b = i * hop + int(keep * SR), len(x)
                cuts.append((a, b))
            i = j
        else: i += 1
    keep_parts, pos = [], 0
    for a, b in cuts: keep_parts.append(x[pos:a]); pos = b
    keep_parts.append(x[pos:])
    def tmap(t):
        s = t * SR; removed = 0
        for a, b in cuts:
            if s >= b: removed += b - a
            elif s > a: removed += s - a
        return round((s - removed) / SR, 3)
    return np.concatenate(keep_parts), tmap

async def one(line):
    voice = cfg[line['voice']]
    vo = cfg.get('voice_opts', {}).get(line['voice'], {})
    com = edge_tts.Communicate(line.get('say', line['text']), voice, rate=vo.get('rate', RATE), pitch=vo.get('pitch', PITCH), boundary='WordBoundary')
    audio, words = bytearray(), []
    async for ch in com.stream():
        if ch['type'] == 'audio':
            audio += ch['data']
        elif ch['type'] == 'WordBoundary':
            s = ch['offset'] / 1e7
            words.append({'w': ch['text'], 's': s, 'e': s + ch['duration'] / 1e7})
    raw = RAW / f"{line['id']}.mp3"; raw.write_bytes(audio)
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(raw), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x, tmap = tighten(np.frombuffer(pcm, np.float32).copy())
    words = [{'w': w['w'], 's': tmap(w['s']), 'e': tmap(w['e'])} for w in words]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', CHAIN,
                    '-c:a', 'libmp3lame', '-b:a', '192k', str(OUT / f"{line['id']}.mp3")], input=x.tobytes(), check=True)
    (OUT / f"{line['id']}.words.json").write_text(json.dumps(words, ensure_ascii=False, indent=0), encoding='utf-8')
    return line['id'], words[-1]['e'] if words else 0, len(x) / SR

async def one_retry(line, tries=4):
    for k in range(tries):
        try: return await one(line)
        except Exception as e:
            if k == tries - 1: raise
            print(f"{line['id']}: {type(e).__name__}, retrying"); await asyncio.sleep(2 + 3 * k)

async def main():
    for line in cfg['lines']:
        if only and line['id'] not in only:
            continue
        if not only and os.environ.get('SKIP_DONE') and (OUT / f"{line['id']}.words.json").exists():
            continue
        i, end, dur = await one_retry(line)
        print(f'{i}: last word {end:.2f}s  audio {dur:.2f}s')

asyncio.run(main())
