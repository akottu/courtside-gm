#!/usr/bin/env bash
# NEFFEX - No Filter: the "hype" track (Standard Draft and other hype modes).
# Rebuilds both soundtracks from the original song (not kept in git; see video/README.md).
# usage: video/music/recipes/no_filter.sh "NEFFEX - No Filter.mp3" <out dir>
#   -> <out>/no-filter-2m.wav     the trailer: the song (to 2:40.29, where it goes quiet) sped to exactly 2:00,
#                                 pitch kept (atempo), faded out over the last 1.4s
#   -> <out>/no-filter-short.wav  the Short: one bar of build-up before the big drop (rising from 30% volume),
#                                 the drop's first 8 bars, then 16 bars of the drop cut, on to the end (59.15s)
set -euo pipefail
src=$1; out=$2; here=$(cd "$(dirname "$0")/../../tools" && pwd)
mkdir -p "$out"; tmp=$(mktemp -d)
ffmpeg -hide_banner -loglevel error -y -i "$src" -af "atrim=0:160.29,asetpts=PTS-STARTPTS,atempo=160.29/120,afade=t=out:st=118.6:d=1.4" -t 120.01 "$tmp/2m.wav"
# In the 2:00 version beat k falls at 0.043 + k*0.29946; the Short takes beats 139-175, then 239 to the end.
ffmpeg -hide_banner -loglevel error -y -i "$tmp/2m.wav" -filter_complex "[0:a]atrim=41.6679:52.4485,asetpts=PTS-STARTPTS,volume='0.3+0.7*min(t/1.17\,1)':eval=frame[a];[0:a]atrim=71.6139:120,asetpts=PTS-STARTPTS[b];[a][b]acrossfade=d=0.012:c1=tri:c2=tri[o]" -map "[o]" "$tmp/short.wav"
"$here/normalize.sh" "$tmp/2m.wav" "$out/no-filter-2m.wav"
"$here/normalize.sh" "$tmp/short.wav" "$out/no-filter-short.wav"
rm -rf "$tmp"
