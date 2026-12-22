#!/usr/bin/env bash
# Level a soundtrack to the channel's standard: -14 LUFS integrated, true peak -1 dBTP, two-pass and linear
# (the level moves, the dynamics don't). YouTube plays everything at about -14 LUFS anyway.
# usage: video/tools/normalize.sh in.wav out.wav
set -euo pipefail
in=$1; out=$2
J=$(ffmpeg -hide_banner -nostats -i "$in" -af loudnorm=I=-14:TP=-1:LRA=11:print_format=json -f null - 2>&1 | sed -n '/{/,/}/p')
get() { echo "$J" | python3 -c "import json,sys; print(json.load(sys.stdin)['$1'])"; }
ffmpeg -hide_banner -loglevel error -y -i "$in" -af "loudnorm=I=-14:TP=-1:LRA=11:measured_I=$(get input_i):measured_TP=$(get input_tp):measured_LRA=$(get input_lra):measured_thresh=$(get input_thresh):offset=$(get target_offset):linear=true,aresample=44100" -c:a pcm_s16le "$out"
ffmpeg -hide_banner -nostats -i "$out" -af loudnorm=print_format=summary -f null - 2>&1 | grep -E "Input Integrated|Input True Peak"
