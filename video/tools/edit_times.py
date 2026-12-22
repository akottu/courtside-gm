"""Join time ranges of a song (seconds) with 15 ms crossfades; optional rising first piece and a fade-out.
usage: edit_times.py in.mp3 out.wav "s1-e1,s2-e2,..." fade_out_s [ramp_first: 0/1]"""
import subprocess, sys, tempfile, os, numpy as np, soundfile as sf
src, out, spec, fade = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4])
ramp = len(sys.argv) > 5 and sys.argv[5] == "1"
tmp = os.path.join(tempfile.mkdtemp(), "full.wav")
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", src, "-ar", "44100", tmp], check=True)
x, sr = sf.read(tmp)
xf = int(0.015 * sr); r = np.linspace(0, 1, xf)[:, None]
buf = None
for i, part in enumerate(spec.split(",")):
    s, e = (float(v) for v in part.split("-"))
    seg = x[int(round(s * sr)): min(len(x), int(round(e * sr)) + xf)].copy()
    if i == 0 and ramp:
        seg *= np.minimum(1, 0.3 + 0.7 * np.arange(len(seg)) / (len(seg) - xf))[:, None]
    buf = seg if buf is None else np.concatenate([buf[:-xf], buf[-xf:] * (1 - r) + seg[:xf] * r, seg[xf:]])
buf = buf[:-xf]
f = int(fade * sr); buf[-f:] *= np.linspace(1, 0, f)[:, None]
sf.write(out, buf, sr)
print(f"{os.path.basename(out)}: {len(buf) / sr:.1f}s")
