# Synthesised sound design + music bed (numpy only, deterministic).
# python tools/sfx.py <cues.json> <voice.wav> <out.wav>
# cues.json: {"duration": s (optional: voice length + 0.6), "cues": [[type, time, gain, {opts}], ...], "music": {"gain": g, "bpm": 84, "chords": [...], "from": s, "to": s}}
import json, sys, subprocess
import numpy as np

SR = 48000
rs = np.random.default_rng(7)

def env(n, a, d, sustain=0.0):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / max(d, 1e-4))
    return e + sustain * np.minimum(1, t / max(a, 1e-4))
# zero-phase FFT filters with Butterworth-shaped magnitude (no scipy needed)
def _fft_filter(x, gain_fn):
    n = len(x); m = 1 << int(np.ceil(np.log2(max(n, 2) * 2)))
    X = np.fft.rfft(x, m); f = np.fft.rfftfreq(m, 1 / SR)
    return np.fft.irfft(X * gain_fn(np.maximum(f, 1e-3)), m)[:n]
def lp(x, fc, order=2): return _fft_filter(x, lambda f: 1 / np.sqrt(1 + (f / fc) ** (2 * order)))
def hp(x, fc, order=2): return _fft_filter(x, lambda f: 1 / np.sqrt(1 + (fc / f) ** (2 * order)))
def bp(x, lo, hi): return _fft_filter(x, lambda f: 1 / np.sqrt(1 + (lo / f) ** 4) / np.sqrt(1 + (f / hi) ** 4))
def noise(n): return rs.standard_normal(n)
def brown(n): x = np.cumsum(rs.standard_normal(n)); x -= lp(x, 8); return x / (np.abs(x).max() + 1e-9)

def bell(dur=5.5, f0=196.0):
    n = int(dur * SR); t = np.arange(n) / SR
    parts = [(0.5, 1.0, 3.2), (1.0, 0.9, 2.6), (1.19, 0.55, 2.0), (1.5, 0.45, 1.6), (2.0, 0.5, 1.3), (2.51, 0.3, 0.9), (2.66, 0.25, 0.8), (3.01, 0.2, 0.6), (4.07, 0.12, 0.4)]
    x = sum(a * np.sin(2 * np.pi * f0 * r * t + r) * np.exp(-t / d) for r, a, d in parts)
    strike = hp(noise(n), 2000) * np.exp(-t / 0.01) * 0.6
    return (x + strike) * np.minimum(1, t / 0.002)
def clunk():
    n = int(0.5 * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * 95 * t) * np.exp(-t / 0.06) + 0.6 * bp(noise(n), 600, 3000) * np.exp(-t / 0.025) + 0.4 * np.sin(2 * np.pi * 1400 * t) * np.exp(-t / 0.03)
    return x
def rumble(dur, swell=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    x = lp(brown(n), 90, 4) * 3 + 0.25 * lp(noise(n), 300)
    e = np.minimum(1, t / (dur * 0.35)) ** swell * np.minimum(1, (dur - t) / 0.6)
    return x * e
def crack():
    n = int(0.7 * SR); t = np.arange(n) / SR
    x = hp(noise(n), 400) * np.exp(-t / 0.05) + lp(noise(n), 200) * np.exp(-t / 0.25) * 2
    for k in range(5): o = int(rs.uniform(0, 0.3) * SR); x[o:] += hp(noise(n - o), 1500) * np.exp(-np.arange(n - o) / SR / 0.012) * 0.7
    return x
def boom():
    n = int(2.5 * SR); t = np.arange(n) / SR
    f = 55 * np.exp(-t / 1.2) + 30
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.9) * np.minimum(1, t / 0.01) + lp(noise(n), 120) * np.exp(-t / 0.4)
def wind(dur, bright=900):
    n = int(dur * SR); t = np.arange(n) / SR
    x = noise(n); mod = 0.6 + 0.4 * np.sin(2 * np.pi * 0.23 * t) * np.sin(2 * np.pi * 0.11 * t + 1)
    y = bp(x, 180, bright) * mod
    e = np.minimum(1, t / (dur * 0.4)) * np.minimum(1, (dur - t) / 0.5)
    return y * e
def whoosh(dur=1.2):
    n = int(dur * SR); t = np.arange(n) / SR; k = t / dur
    x = noise(n); fc = 300 + 2500 * np.sin(np.pi * k) ** 2; out = np.zeros(n)
    centers = [300, 600, 1100, 1800, 2800]
    for c in centers:
        w = np.exp(-(np.log(fc / c) / 0.45) ** 2); out += bp(x, c * 0.7, c * 1.4) * w
    return out * np.sin(np.pi * k) ** 2
def tick():
    n = int(0.06 * SR); t = np.arange(n) / SR
    return hp(noise(n), 2500) * np.exp(-t / 0.004) + 0.5 * np.sin(2 * np.pi * 2100 * t) * np.exp(-t / 0.008)
def thud():
    n = int(0.6 * SR); t = np.arange(n) / SR
    return np.sin(2 * np.pi * (70 * np.exp(-t / 0.2) + 40) * t) * np.exp(-t / 0.12) + 0.5 * lp(noise(n), 400) * np.exp(-t / 0.05)
def pop():
    n = int(0.12 * SR); t = np.arange(n) / SR
    f = 900 * np.exp(-t / 0.03) + 380
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.035) * np.minimum(1, t / 0.002)
def ding(f0=1320.0):
    n = int(1.4 * SR); t = np.arange(n) / SR
    return sum(a * np.sin(2 * np.pi * f0 * r * t) * np.exp(-t / d) for r, a, d in [(1, 1, 0.5), (2.0, 0.35, 0.25), (3.0, 0.15, 0.12), (1.5, 0.25, 0.35)]) * np.minimum(1, t / 0.003)
def riser(dur=1.5):
    n = int(dur * SR); t = np.arange(n) / SR; k = t / dur
    x = bp(noise(n), 400, 5000) * k ** 2 * np.minimum(1, (dur - t) / 0.05)
    tone = np.sin(2 * np.pi * np.cumsum(220 + 660 * k ** 1.5) / SR) * k ** 2 * 0.3
    return (x + tone) * np.minimum(1, (dur - t) / 0.05)
def pebbles(dur):
    n = int(dur * SR); x = np.zeros(n)
    for _ in range(int(dur * 14)):
        o = int(rs.uniform(0, dur - 0.1) * SR); m = int(0.06 * SR); tt = np.arange(m) / SR
        x[o:o + m] += hp(noise(m), 1200) * np.exp(-tt / 0.008) * rs.uniform(0.2, 1)
    return x

def rain(dur):
    n = int(dur * SR); t = np.arange(n) / SR; x = bp(noise(n), 900, 7000) * 0.25
    for _ in range(int(dur * 60)):
        o = int(rs.uniform(0, max(0.01, dur - 0.05)) * SR); m = min(int(0.03 * SR), n - o); tt = np.arange(m) / SR; f = rs.uniform(1200, 3800)
        x[o:o + m] += np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.005) * rs.uniform(0.1, 0.8)
    return x * np.minimum(1, t / 0.05) * np.minimum(1, (dur - t) / 0.08)
def zip_(dur):
    # rope running out fast: a buzz whose pitch climbs
    n = int(dur * SR); t = np.arange(n) / SR; k = t / dur; ph = np.cumsum(28 + 60 * k) / SR
    x = hp(noise(n), 900) * (0.35 + 0.65 * (np.sin(2 * np.pi * ph) > 0.2)); return bp(x, 700, 5200) * np.minimum(1, t / 0.05) * np.minimum(1, (dur - t) / 0.12)

def drone(dur, root=55.0):
    # dark documentary bed: root, fifth and octave with slow beating, a breath of filtered air, slow swells
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for r, a in ((1, 1.0), (1.5, 0.45), (2, 0.5), (2.4, 0.18), (3, 0.12)):
        for det in (-0.18, 0.0, 0.21): x += a * np.sin(2 * np.pi * root * r * (1 + det / 100) * t + r * 3 + det)
    x = lp(x, 700) / 6 + 0.25 * bp(noise(n), 200, 1400) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.07 * t))
    sw = 0.75 + 0.25 * np.sin(2 * np.pi * t / 11.0 - 1.2)
    e = np.minimum(1, t / 2.5) * np.minimum(1, (dur - t) / 2.5)
    return x * sw * e
def hit():
    # low cinematic hit for reveals
    n = int(3.0 * SR); t = np.arange(n) / SR
    f = 48 * np.exp(-t / 0.9) + 34
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 1.1) * np.minimum(1, t / 0.004) + 0.5 * lp(noise(n), 250) * np.exp(-t / 0.18) + 0.25 * bp(noise(n), 2000, 7000) * np.exp(-t / 0.05)

# ---- music: soft pad + music-box arpeggio ----
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def midi(n): return 440 * 2 ** ((n - 69) / 12)
CH = {'E': [52, 56, 59], 'Am': [57, 60, 64], 'F': [53, 57, 60], 'C': [48, 55, 60, 64], 'G': [55, 59, 62], 'Em': [52, 55, 59], 'Dm': [50, 53, 57]}
def pad(freqs, dur):
    n = int(dur * SR); t = np.arange(n) / SR; x = np.zeros(n)
    for f in freqs:
        for det in (-0.12, 0.0, 0.13): x += np.sin(2 * np.pi * f * (1 + det / 100) * t + det * 10) + 0.3 * np.sin(2 * np.pi * 2 * f * t)
    e = np.minimum(1, t / 0.9) * np.minimum(1, (dur - t) / 0.9)
    return lp(x, 1800) * e / (len(freqs) * 3)
def pluck(f, dur=1.6):
    n = int(dur * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.25) + 0.15 * np.sin(2 * np.pi * 4.03 * f * t) * np.exp(-t / 0.1)) * np.exp(-t / 0.55) * np.minimum(1, t / 0.003)
def music(cfg, total):
    x = np.zeros(int(total * SR) + SR * 3); beat = 60 / cfg.get('bpm', 84); bar = beat * 4
    t0, t1 = cfg.get('from', 0), cfg.get('to', total); chords = cfg['chords']; i = 0; t = t0
    while t < t1:
        c = CH[chords[i % len(chords)]]
        if cfg.get('style') == 'pizz':                       # sneaky plucked bass and off-beat chords
            for k in range(8):
                tt = t + k * beat / 2
                if tt >= t1: break
                ms = [c[0] - 12] if k % 4 == 0 else [c[2] - 12] if k % 4 == 2 else [m + 12 for m in c]
                for m in ms:
                    d = pluck(midi(m), 0.5) * np.exp(-np.arange(int(0.5 * SR)) / SR / (0.16 if k % 2 == 0 else 0.07)); s = int(tt * SR); x[s:s + len(d)] += d * (1.0 if k % 2 == 0 else 0.30)
            t += bar; i += 1; continue
        p = pad([midi(m - 12) for m in c], bar + 1.0); s = int(t * SR); x[s:s + len(p)] += p * 0.9
        arp = [c[0] + 12, c[1] + 12, c[2] + 12, c[1] + 24, c[2] + 12, c[1] + 12, c[0] + 24, c[2] + 12]
        for k, m in enumerate(arp):
            tt = t + k * beat / 2
            if tt >= t1: break
            pl = pluck(midi(m)) * (0.55 if k % 2 else 0.8); s = int(tt * SR); x[s:s + len(pl)] += pl * 0.35
        t += bar; i += 1
    n = int(total * SR); x = x[:n]; tt = np.arange(n) / SR
    fade = np.minimum(1, (tt - t0) / 0.8).clip(0, 1) * np.minimum(1, (t1 + 0.8 - tt) / 1.6).clip(0, 1)
    return x * fade

def main():
    cfg = json.load(open(sys.argv[1], encoding='utf-8')); voice, out = sys.argv[2], sys.argv[3]
    D = cfg.get('duration') or round(float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', voice], capture_output=True, text=True).stdout) + 0.6, 2)
    n = int(D * SR); L = np.zeros(n); Rr = np.zeros(n)
    gen = {'bell': lambda o: bell(o.get('dur', 5.5), o.get('f0', 196.0)), 'clunk': lambda o: clunk(), 'rumble': lambda o: rumble(o['dur'], o.get('swell', 1.0)),
           'crack': lambda o: crack(), 'boom': lambda o: boom(), 'wind': lambda o: wind(o['dur'], o.get('bright', 900)), 'whoosh': lambda o: whoosh(o.get('dur', 1.2)),
           'pebbles': lambda o: pebbles(o['dur']), 'tick': lambda o: tick(), 'thud': lambda o: thud(),
           'pop': lambda o: pop(), 'ding': lambda o: ding(o.get('f0', 1320.0)), 'riser': lambda o: riser(o.get('dur', 1.5)),
           'rain': lambda o: rain(o['dur']), 'zip': lambda o: zip_(o.get('dur', 0.8)), 'drone': lambda o: drone(o['dur'], o.get('root', 55.0)), 'hit': lambda o: hit()}
    for typ, t, g, *rest in cfg['cues']:
        if typ not in gen: continue
        o = rest[0] if rest else {}; y = gen[typ](o); y = y / (np.abs(y).max() + 1e-9) * g
        s = int(t * SR); e = min(n, s + len(y)); pan = o.get('pan', 0.0)
        L[s:e] += y[:e - s] * (1 - pan) ** 0.5; Rr[s:e] += y[:e - s] * (1 + pan) ** 0.5
    for mc in (cfg['music'] if isinstance(cfg.get('music'), list) else [cfg['music']] if 'music' in cfg else []):
        m = music(mc, D); m = m / (np.abs(m).max() + 1e-9) * mc['gain']; L += m; Rr += m
    fx = np.stack([L, Rr], 1).astype(np.float32)
    fxw = out.replace('.wav', '-fx.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', fxw], input=fx.tobytes(), check=True)
    # voice up front, ducked bed underneath, then loudness to -14 LUFS for Shorts
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', voice, '-i', fxw, '-filter_complex',
                    f"[0:a]aformat=channel_layouts=stereo,aresample={SR},apad=whole_dur={D}[v];[v]asplit[v1][v2];[1:a][v2]sidechaincompress=threshold=0.04:ratio=4:attack=20:release=300[b];"
                    f"[v1][b]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11,aresample={SR}",
                    '-t', str(D), '-ar', str(SR), out], check=True)
    print('mixed ->', out)

main()
