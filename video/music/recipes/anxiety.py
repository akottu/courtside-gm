"""NEFFEX - Anxiety: the "suspense" track (Mystery, Sealed List, Second Price, Nomination, The Cut).
Rebuilds the 2:00 soundtrack from the original song (not kept in git; see video/README.md):
  1. split the voice from the music (audio-separator, model UVR-MDX-NET-Inst_HQ_3; ~7 min on 2 CPUs)
  2. cut the fast-rap phrase, bars 72-79 (2:03.47-2:17.18 in the original), from both
  3. speed both up 1.5285x like a tape (pitch rises ~7.35 semitones) so the song lands on exactly 2:00;
     the "deep" voice is the same voice stretched to the new tempo but an octave under the high one
  4. mix the voices line by line (PLAN below), fade out the last 2s, level to -14 LUFS
  5. the Short (anxiety-short.wav, 50.4s): one bar of build-up (rising from 30%) into the heavy drop at 0:53.86,
     the drop, the bass-free break, then the final drop to the end; leveled again
usage: python3 video/music/recipes/anxiety.py "NEFFEX - Anxiety.mp3" <out dir> [stems dir to reuse]
needs: pip install "audio-separator[cpu]" audioread soundfile numpy; ffmpeg with rubberband
"""
import os, subprocess, sys, tempfile
import numpy as np, soundfile as sf

src, out = sys.argv[1], sys.argv[2]
stems = sys.argv[3] if len(sys.argv) > 3 else None
here = os.path.dirname(os.path.abspath(__file__))
tmp = tempfile.mkdtemp()
os.makedirs(out, exist_ok=True)

def ff(*args):
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args], check=True)

# 1. Voice and music, as separate files.
if not stems:
    stems = os.path.join(tmp, "stems")
    os.makedirs(stems)
    subprocess.run(["audio-separator", src, "--model_filename", "UVR-MDX-NET-Inst_HQ_3.onnx", "--output_format", "WAV",
                    "--output_dir", stems, "--model_file_dir", os.path.join(tmp, "models")], check=True)
    for f in os.listdir(stems):
        if "(Vocals)" in f: os.rename(os.path.join(stems, f), os.path.join(stems, "vocals.wav"))
        if "(Instrumental)" in f: os.rename(os.path.join(stems, f), os.path.join(stems, "inst.wav"))

# 2. Cut bars 72-79 (the original is 140 BPM: beat k at 0.0365 + k * 0.4285886).
BAR = 4 * 0.4285886
c0, c1 = 0.0365 + 72 * BAR, 0.0365 + 80 * BAR
for name in ["inst", "vocals"]:
    x, sr = sf.read(os.path.join(stems, f"{name}.wav"))
    a, b, xf = int(c0 * sr), int(c1 * sr), int(0.015 * sr)
    ramp = np.linspace(0, 1, xf)[:, None]
    y = np.concatenate([x[:a], x[a:a + xf] * (1 - ramp) + x[b:b + xf] * ramp, x[b + xf:]])
    sf.write(os.path.join(tmp, f"{name}_cut.wav"), y, sr)

# 3. Speed: tape-style for the music and the high voice; time-stretch plus an octave down for the deep voice.
R = (197.14 - 13.7154) / 120
ff("-i", f"{tmp}/inst_cut.wav", "-af", f"asetrate=44100*{R},aresample=44100", f"{tmp}/inst.wav")
ff("-i", f"{tmp}/vocals_cut.wav", "-af", f"asetrate=44100*{R},aresample=44100", f"{tmp}/high.wav")
ff("-i", f"{tmp}/vocals_cut.wav", "-af", f"rubberband=tempo={R}:pitch={R / 2}:pitchq=quality:formant=preserved", f"{tmp}/deep.wav")

# 4. Which voice sings when, in the 2:00 timeline (each switch sits in a pause between lines).
B = 0.72  # each voice's level when both sing, so together they're about as loud as one
PLAN = [
    (0.00, B, B),    # hook: both
    (15.72, 0, 1),   # deep alone into the verse
    (18.11, 1, 0),   # verse 1: high
    (36.03, 0, 1), (38.26, 1, 0), (40.52, 0, 1), (42.72, 1, 0),  # hook 2: deep, high, deep, high...
    (53.95, B, B),   # ...then both
    (72.12, 1, 0),   # high
    (80.90, 0, 1), (83.13, 1, 0), (85.37, 0, 1), (87.58, 1, 0),  # deep, high, deep, high
    (98.87, B, B),   # both
    (114.32, 1, 0),  # last line: high
]
inst, sr = sf.read(f"{tmp}/inst.wav"); hi, _ = sf.read(f"{tmp}/high.wav"); lo, _ = sf.read(f"{tmp}/deep.wav")
n = min(len(inst), len(hi), len(lo))
gh, gd = np.zeros(n), np.zeros(n)
for i, (s, h, d) in enumerate(PLAN):
    a = int(s * sr); b = int(PLAN[i + 1][0] * sr) if i + 1 < len(PLAN) else n
    gh[a:b], gd[a:b] = h, d
k = np.ones(int(0.04 * sr)) / int(0.04 * sr)  # 40 ms switches
gh, gd = np.convolve(gh, k, "same"), np.convolve(gd, k, "same")
mix = inst[:n] + hi[:n] * gh[:, None] + lo[:n] * gd[:, None]
peak = np.abs(mix).max()
if peak > 0.98: mix *= 0.98 / peak
f = int(2.0 * sr); mix[-f:] *= np.linspace(1, 0, f)[:, None]
sf.write(f"{tmp}/mix.wav", mix, sr)
subprocess.run([os.path.join(here, "../../tools/normalize.sh"), f"{tmp}/mix.wav", os.path.join(out, "anxiety-2m.wav")], check=True)

# 5. The Short, cut from the 2:00 version on its phrase lines (each 4.486s; the groove's beat is 0.5608s).
two = os.path.join(out, "anxiety-2m.wav")
subprocess.run(["python3", os.path.join(here, "../../tools/edit_times.py"), two, f"{tmp}/short.wav",
                "51.618-53.860,53.860-71.803,71.803-80.775,98.718-120.0", "2.0", "1"], check=True)
subprocess.run([os.path.join(here, "../../tools/normalize.sh"), f"{tmp}/short.wav", os.path.join(out, "anxiety-short.wav")], check=True)
