#!/bin/sh
# 피아노 음원 받기: FluidR3_GM (CC BY 3.0), midi-js-soundfonts 제공.
# A0(21)부터 C8(108)까지 단3도 간격 30개.
set -e
cd "$(dirname "$0")/.."
mkdir -p audio/piano
BASE="https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/acoustic_grand_piano-mp3"
for oct in 0 1 2 3 4 5 6 7; do
  for name in C Eb Gb A; do
    [ "$oct" = 0 ] && [ "$name" != A ] && continue
    f="$name$oct.mp3"
    [ -s "audio/piano/$f" ] || curl -sSf -o "audio/piano/$f" "$BASE/$f"
  done
done
[ -s audio/piano/C8.mp3 ] || curl -sSf -o audio/piano/C8.mp3 "$BASE/C8.mp3"
ls audio/piano | wc -l
du -sh audio/piano
