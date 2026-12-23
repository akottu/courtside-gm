#!/usr/bin/env bash
# A song sped to exactly 2:00 with its pitch kept (atempo), plus a Short that is one continuous stretch of it:
# from one bar before a drop, rising from 30% volume over that bar, for up to 60s, fading out. No cuts, so no
# hiccups (see README, "Soundtracks: speed up, don't splice"). Both come out leveled (normalize.sh).
# usage: speed_track.sh in.mp3 out_prefix audible_end_s drop_s(original time) bar_s(original) [short_max_s]
set -euo pipefail
in=$1; out=$2; endt=$3; drop=$4; bar=$5; smax=${6:-60}
here=$(cd "$(dirname "$0")" && pwd)
R=$(python3 -c "print($endt/120)")
tmp=$(mktemp -d)
ffmpeg -hide_banner -loglevel error -y -i "$in" -af "atrim=0:$endt,asetpts=PTS-STARTPTS,atempo=$R,afade=t=out:st=118:d=2" -t 120 "$tmp/2m.wav"
s=$(python3 -c "print(($drop-$bar)/$R)"); b=$(python3 -c "print($bar/$R)")
len=$(python3 -c "print(min($smax, 120-($drop-$bar)/$R))")
ffmpeg -hide_banner -loglevel error -y -i "$tmp/2m.wav" -af "atrim=$s:$(python3 -c "print($s+$len)"),asetpts=PTS-STARTPTS,volume='0.3+0.7*min(t/$b\,1)':eval=frame,afade=t=out:st=$(python3 -c "print($len-2.5)"):d=2.5" "$tmp/short.wav"
"$here/normalize.sh" "$tmp/2m.wav" "${out}-2m.wav" >/dev/null
"$here/normalize.sh" "$tmp/short.wav" "${out}-short.wav" >/dev/null
printf "%-24s speed x%.3f  short %.1fs from %.1fs\n" "$(basename "$out")" "$R" "$len" "$s"
rm -rf "$tmp"
