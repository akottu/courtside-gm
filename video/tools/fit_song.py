"""Fit a song to the videos: its bar grid, its sections, a 2:00 edit and a 60 s Short, both at -14 LUFS.
usage (from the repo root): python3 video/tools/fit_song.py song.mp3 <name> <out dir> [--cut A-B] [--short A]
Writes <out>/<name>-2m.wav, <out>/<name>-short.wav and video/music/fits/<name>.json (the grid and the sections of
both edits, in bars), and prints them. The edit:
  - the beat is the one between 0.40 and 0.75 s (half or double the tempo if need be); a bar is 4 of them;
  - bar 0 is the downbeat the kick drum lands on most;
  - sections start where the sound changes most, on 4-bar phrases; each is marked quiet, mid or loud;
  - the 2:00 edit cuts one whole run of phrases (8, 12 or 16 bars, never the opening or the last loud
    section) and speeds the rest up or down at most 4% to land on 120 s; --cut A-B forces bars [A, B);
  - the Short is 60 s from a phrase start, rising in over its first bar, with the last loud section's first
    downbeat in its second half (--short A forces its first bar).
Joins are a 12 ms equal-power crossfade just before the downbeat, so the downbeat's attack stays whole."""
import json, os, subprocess, sys, tempfile
import numpy as np, librosa, soundfile as sf

args = sys.argv[1:]
src, name, out = args[0], args[1], args[2]
force_cut = next((args[i + 1] for i, a in enumerate(args) if a == "--cut"), None)
force_short = next((int(args[i + 1]) for i, a in enumerate(args) if a == "--short"), None)
# --speed S: play the song S times faster (pitch kept), then cut to 2:00 (default 1: only the nudge to fit).
SPEED = float(next((args[i + 1] for i, a in enumerate(args) if a == "--speed"), 1.0))
here = os.path.dirname(os.path.abspath(__file__))
norm = os.path.join(here, "normalize.sh")
fits = os.path.join(here, "..", "music", "fits")
os.makedirs(fits, exist_ok=True)
tmp = tempfile.mkdtemp()
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", src, "-ar", "44100", f"{tmp}/o.wav"], check=True)
full, sr = sf.read(f"{tmp}/o.wav")
y = librosa.resample(full.mean(1) if full.ndim > 1 else full, orig_sr=sr, target_sr=22050)
SR, HOP = 22050, 256
L = len(y) / SR

# ── The beat ────────────────────────────────────────────────────────
oenv = librosa.onset.onset_strength(y=y, sr=SR, hop_length=HOP)
idx = lambda t: np.clip((np.asarray(t) / (HOP / SR)).astype(int), 0, len(oenv) - 1)
best = None
for bpm in np.arange(60, 200, 0.1):
    per = 60 / bpm
    for off in np.arange(0, per, 0.008):
        s = oenv[idx(np.arange(off, L - 1, per))].mean()
        if best is None or s > best[0]:
            best = (s, per, off)
_, per, off = best
while per < 0.40:
    per *= 2
while per > 0.75:
    per /= 2
# refine at that period
best = max((oenv[idx(np.arange(o, L - 1, p))].mean(), p, o) for p in np.linspace(per * 0.995, per * 1.005, 81) for o in np.arange(0, p, 0.003))
_, P, off = best
S = np.abs(librosa.stft(y, n_fft=2048, hop_length=HOP))
f = librosa.fft_frequencies(sr=SR, n_fft=2048)
kick = np.maximum(0, np.diff(np.log1p(S[(f >= 30) & (f < 150)].sum(0)), prepend=0))
phase = max(range(4), key=lambda ph: kick[idx(np.arange(off + ph * P, L - 1, 4 * P))].sum())
B0 = off + phase * P
while B0 - 4 * P > -0.05:
    B0 -= 4 * P
B0 = max(B0, 0.0) if B0 > -0.05 else B0 + 4 * P
BAR = 4 * P
NB = int((L - B0) / BAR)
bar = lambda n: B0 + n * BAR

# ── Sections ────────────────────────────────────────────────────────
mel = np.log1p(librosa.feature.melspectrogram(S=S**2, sr=SR, n_mels=48))
fr = lambda t: int(t * SR / HOP)
feat = np.array([mel[:, fr(bar(n)) : max(fr(bar(n)) + 1, fr(bar(n + 1)))].mean(1) for n in range(NB)])
loud = np.array([20 * np.log10(S[:, fr(bar(n)) : max(fr(bar(n)) + 1, fr(bar(n + 1)))].sum(0).mean() + 1e-9) for n in range(NB)])
bass = np.array([20 * np.log10(S[(f >= 30) & (f < 150)][:, fr(bar(n)) : max(fr(bar(n)) + 1, fr(bar(n + 1)))].sum(0).mean() + 1e-9) for n in range(NB)])
loud -= loud.max()
bass -= bass.max()
nov = np.zeros(NB)
for n in range(2, NB - 1):
    nov[n] = np.linalg.norm(feat[max(0, n - 4) : n].mean(0) - feat[n : n + 4].mean(0))
starts = [0]
for n in range(4, NB - 2, 4):
    if nov[n] > np.percentile(nov[4:NB - 2:4], 55) and n - starts[-1] >= 4:
        starts.append(n)
starts.append(NB)
# A section's level goes mostly by its kick drum: the drops are where the kick is at full strength.
def level(a, b):
    b = max(a + 1, min(b, a + 8))  # a section's first bars say what it is (the last one's tail fades out)
    return 0.3 * loud[a:b].mean() + 0.7 * bass[a:b].mean()
lv = [level(a, b) for a, b in zip(starts, starts[1:])]
def tag(e):
    return "loud" if e > -3.5 else "quiet" if e < -14 else "mid"
sections = [{"bar": a, "bars": b - a, "level": tag(e)} for a, b, e in zip(starts, starts[1:], lv)]
# the song's end: the last bar with sound
end_bar = NB
while end_bar > 4 and loud[end_bar - 1] < -30:
    end_bar -= 1

# ── The 2:00 edit ───────────────────────────────────────────────────
X = 0.012
def join(parts, z=full):
    n = int(X * sr)
    fd = np.sin(np.linspace(0, np.pi / 2, n))[:, None]
    a0, b0 = parts[0]
    w = z[int(max(0, bar(a0) - X) * sr) if a0 else 0 : int((bar(b0) - X) * sr)]
    for a, b in parts[1:]:
        s = int((bar(a) - X) * sr)
        w = np.concatenate([w[:-n], w[-n:] * fd[::-1] + z[s : s + n] * fd, z[s + n : int((bar(b) - X) * sr)]])
    return w
tail = 0.0
last_end = min(end_bar + 1, NB)
song_len = bar(last_end) - X
last_loud = max((s for s in sections if s["level"] == "loud"), key=lambda s: s["bar"], default=sections[-1])
cuts = None  # more than one cut: --cut A-B,C-D (bars [A, B) and [C, D) both go)
if force_cut and "," in force_cut:
    cuts = sorted(tuple(map(int, c.split("-"))) for c in force_cut.split(","))
    A, Bc = cuts[0]
    cut = (A, Bc)
elif force_cut:
    A, Bc = map(int, force_cut.split("-"))
    cut = (A, Bc)
else:
    cands = []
    first_loud = next((s for s in sections if s["level"] == "loud"), sections[1])
    lo_A = first_loud["bar"] + first_loud["bars"]  # keep the song's opening through its first drop
    for A in range(max(8, lo_A), last_end - 8, 4):
        for k in (0, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56):
            Bc = A + k
            if k and (Bc > last_loud["bar"] or Bc >= last_end - 4):
                continue
            length = song_len - k * BAR
            R = length / 120.0
            if abs(R - SPEED) > 0.045:
                continue
            # cut on section lines, between bars that sound alike, sparing loud parts
            on_line = (A in starts) + (Bc in starts) if k else 2
            alike = float(feat[A - 1] @ feat[Bc - 1] / (np.linalg.norm(feat[A - 1]) * np.linalg.norm(feat[Bc - 1]) + 1e-9)) if k else 1
            louds = sum(1 for s in sections if s["level"] == "loud" and A <= s["bar"] < Bc)
            cands.append((abs(R - SPEED) * 40 + (2 - on_line) * 1.5 - alike * 2 + louds * 1.2, A, Bc))
            if not k:
                break
    if not cands:
        raise SystemExit(f"no single cut lands near 2:00 (song {song_len:.1f}s): pass --cut A-B")
    _, A, Bc = min(cands)
    cut = (A, Bc)
A, Bc = cut
cuts = cuts or ([(A, Bc)] if Bc > A else [])
# the parts kept: everything outside the cuts
parts, at = [], 0
for a, b in cuts:
    parts.append((at, a))
    at = b
parts.append((at, last_end))
z = join(parts)
R = (len(z) / sr) / 120.0
sf.write(f"{tmp}/cut.wav", z, sr)
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", f"{tmp}/cut.wav", "-af",
                f"rubberband=tempo={R}:pitchq=quality:transients=crisp,afade=t=out:st=118.6:d=1.4", "-t", "120", f"{tmp}/2m.wav"], check=True)
subprocess.run(["bash", norm, f"{tmp}/2m.wav", f"{out}/{name}-2m.wav"], check=True, stdout=subprocess.DEVNULL)
# sections in the edit's bars
def remap(n):
    return n - sum(min(b, n) - a for a, b in cuts if a < n)
sec2 = []
for s in sections:
    if any(a <= s["bar"] < b for a, b in cuts) or s["bar"] >= last_end:
        continue
    sec2.append({**s, "bar": remap(s["bar"])})
for a, b in cuts:
    # the music right after a cut starts a section of its own (the one it falls in)
    if not any(s["bar"] == remap(b) for s in sec2):
        s = max((x for x in sections if x["bar"] <= b), key=lambda x: x["bar"])
        sec2.append({**s, "bar": remap(b)})
sec2.sort(key=lambda s: s["bar"])
bars2 = 120.0 / (BAR / R)
# ── The Short ───────────────────────────────────────────────────────
m, _ = sf.read(f"{out}/{name}-2m.wav")
BAR2, B02 = BAR / R, B0 / R
nshort = 60.0 / BAR2
fin = max((s for s in sec2 if s["level"] == "loud"), key=lambda s: s["bar"], default=sec2[-1])["bar"]
if force_short is not None:
    k0 = force_short
else:
    opts = [k for k in range(0, int(bars2 - nshort) + 1) if fin - nshort * 0.75 <= k <= fin - nshort * 0.4]
    opts = opts or [max(0, min(int(bars2 - nshort), int(fin - nshort * 0.55)))]
    on = [k for k in opts if any(s["bar"] == k for s in sec2)] or [k for k in opts if k % 4 == 0] or opts
    k0 = on[len(on) // 2]
s0 = B02 + k0 * BAR2
seg = m[int(s0 * sr) : int(s0 * sr) + 60 * sr].copy()
seg *= (np.clip(np.arange(len(seg)) / (BAR2 * sr), 0, 1) * 0.7 + 0.3)[:, None]
kf = int(2.5 * sr)
seg[-kf:] *= np.linspace(1, 0, kf)[:, None]
sf.write(f"{tmp}/short.wav", seg, sr)
subprocess.run(["bash", norm, f"{tmp}/short.wav", f"{out}/{name}-short.wav"], check=True, stdout=subprocess.DEVNULL)
secS = [{**s, "bar": s["bar"] - k0} for s in sec2 if k0 <= s["bar"] < k0 + nshort]
if not secS or secS[0]["bar"] != 0:
    prev = max((s for s in sec2 if s["bar"] <= k0), key=lambda s: s["bar"])
    secS.insert(0, {**prev, "bar": 0})
info = {
    "name": name,
    "source": os.path.basename(src),
    "bpm": round(60 / P, 3),
    "original": {"P": round(P, 6), "t0": round(B0, 4), "bars": NB, "end_bar": last_end, "sections": sections},
    "cut": [A, Bc],
    **({"cuts": [list(c) for c in cuts]} if len(cuts) > 1 else {}),
    "speed": round(R, 5),
    "2m": {"P": round(P / R, 6), "t0": round(B02, 4), "bars": round(bars2, 2), "sections": sec2},
    "short": {"P": round(P / R, 6), "t0": 0.0, "from_bar": k0, "bars": round(nshort, 2), "sections": secS},
}
json.dump(info, open(os.path.join(fits, f"{name}.json"), "w"), indent=1)
# The templates load it as a script: window.FITS["<name>"].
open(os.path.join(fits, f"{name}.js"), "w").write(f"(window.FITS = window.FITS || {{}})[{json.dumps(name)}] = {json.dumps(info)};\n")
print(f"{name}: {60 / P:.1f} BPM, bar {BAR:.3f}s, {NB} bars, cut {' '.join(f'[{a},{b})' for a, b in cuts) or 'none'}, x{R:.4f}, 2m bars {bars2:.1f}, short from bar {k0}")
print("2m sections:", " ".join(f"{s['bar']}:{s['level']}" for s in sec2))
print("short sections:", " ".join(f"{s['bar']}:{s['level']}" for s in secS))
