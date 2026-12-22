"""Blocks of 16 beats anchored on a track's biggest drop, so edits cut on phrase lines.
usage: anchor_blocks.py song.mp3 bpm_prior [beats_per_block]"""
import sys, numpy as np, librosa
path, prior = sys.argv[1], float(sys.argv[2]); bpb = int(sys.argv[3]) if len(sys.argv) > 3 else 16
y, sr = librosa.load(path, sr=22050)
o = librosa.onset.onset_strength(y=y, sr=sr)
_, b = librosa.beat.beat_track(onset_envelope=o, sr=sr, start_bpm=prior)
bt = librosa.frames_to_time(b, sr=sr); k = np.arange(len(bt)); g = np.polyfit(k, bt, 1)[0]
coh, P = max((abs(np.exp(2j*np.pi*bt/p).mean()), p) for p in np.linspace(g*0.97, g*1.03, 1201))
t0 = (np.angle(np.exp(2j*np.pi*bt/P).mean())/(2*np.pi)*P) % P
hop = 256; S = np.abs(librosa.stft(y, hop_length=hop)); f = librosa.fft_frequencies(sr=sr)
tt = librosa.frames_to_time(np.arange(S.shape[1]), sr=sr, hop_length=hop); low = S[f < 150].sum(0)
rms = librosa.feature.rms(y=y, hop_length=hop)[0][:len(tt)]
nb = int((tt[-1]-t0)/P)
lb = np.array([low[(tt >= t0+i*P) & (tt < t0+(i+1)*P)].mean() for i in range(nb)])
# the drop: the beat where bass after (4 beats) vs before (4 beats) jumps most
best = max(range(4, nb-4), key=lambda i: lb[i:i+4].mean()/(lb[i-4:i].mean()+1e-6))
anchor = t0 + best*P; B = bpb*P; a0 = anchor - np.floor(anchor/B)*B
print(f"{path}: {len(y)/sr:.1f}s bpm {60/P:.2f} P {P:.6f} fit {coh:.2f} drop at beat {best} = {anchor:.2f}s; block t0 {a0:.4f} block {B:.3f}s")
mr, ml = rms.max(), lb.max()
n = 0
while a0 + n*B < tt[-1]:
    m = (tt >= a0+n*B) & (tt < a0+(n+1)*B)
    lbm = low[m].mean()/(low.max()/ (low.max()/ml)) if m.any() else 0
    print(f"  {n:2d} {a0+n*B:7.2f}  rms {rms[m].mean()/mr:.2f}  bass {low[m].mean()/np.percentile(low,99):.2f}")
    n += 1
