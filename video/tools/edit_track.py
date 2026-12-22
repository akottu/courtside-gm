"""Build an edit of a track from whole blocks at the original tempo, joined on the beat (sample-exact).
usage: python3 edit_track.py in.mp3 out.wav t0 period beats_per_block "spec" [fade_s] [fadein_s]
spec: comma-separated block ranges, e.g. "0-1,2-3,12-15,28"; "3.75-3" starts 3/4 of the way into block 3."""
import subprocess, sys, numpy as np, soundfile as sf, tempfile, os
src, out, t0, P, bpb, spec = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]), int(sys.argv[5]), sys.argv[6]
fade = float(sys.argv[7]) if len(sys.argv) > 7 else 1.5
fadein = float(sys.argv[8]) if len(sys.argv) > 8 else 0.0
tmp = os.path.join(tempfile.mkdtemp(), "full.wav")
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", src, "-ar", "44100", tmp], check=True)
x, sr = sf.read(tmp)
B = P * bpb
xf = int(0.015 * sr)
ramp = np.linspace(0, 1, xf)[:, None]
outbuf = None
for part in spec.split(","):
    a, _, b = part.partition("-")
    a = float(a); b = float(b) if b else a
    s = int(round((t0 + a * B) * sr)); e = min(len(x), int(round((t0 + (int(b) + 1) * B) * sr)) + xf)
    seg = x[s:e].copy()
    if outbuf is None:
        outbuf = seg
    else:
        # overlap the previous piece's extra xf samples with this piece's start
        tail = outbuf[-xf:] * (1 - ramp) + seg[:xf] * ramp
        outbuf = np.concatenate([outbuf[:-xf], tail, seg[xf:]])
n = len(outbuf)
f = int(fade * sr)
outbuf[n - f:] *= np.linspace(1, 0, f)[:, None]
if fadein > 0:
    g = int(fadein * sr)
    outbuf[:g] *= np.linspace(0.3, 1, g)[:, None]
sf.write(out, outbuf, sr)
print(f"{out}: {n / sr:.2f}s")
