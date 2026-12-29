#!/bin/sh
# All timed series, one at a time. About 60 minutes.
set -u
V=own-svg,rf-visible,rf-window
[ "${1:-}" = all ] && for r in 0 1 2 3 4; do for n in 50 500 2000 10000; do node run.mjs chromium $n $r; done; done
for r in 0 1 2 3 4; do
  for b in firefox webkit; do for n in 500 2000 10000; do node run.mjs $b $n $r curve other '' $V; done; done
  node run.mjs chromium 2000 $r metro metro
  for n in 2000 10000; do
    node run.mjs chromium $n $r curve ablation '&map=0' rf-all,rf-visible
    node run.mjs chromium $n $r curve ablation '&controlled=1' rf-visible
  done
  node run.mjs chromium 2000 $r curve ablation '&layer=1' own-svg,rf-visible
done
for r in 0 1 2; do for n in 2000 10000; do node present.mjs $n $r; done; done
