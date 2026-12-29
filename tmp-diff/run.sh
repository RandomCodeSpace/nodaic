cd "$(dirname "$0")/.."
for b in ${BROWSERS:-chromium firefox webkit}; do (${REACT_:+env REACT=$REACT_} pnpm exec vitest run --project "browser ($b)" "$@" > /tmp/nd-t-$b.log 2>&1) & done; wait
for b in ${BROWSERS:-chromium firefox webkit}; do echo "== $b"; sed 's/\x1b\[[0-9;]*m//g' /tmp/nd-t-$b.log | grep -E "^ +× |^(Assertion)?Error:|Tests |❯ packages/ui/tests|^\+ +\"" | cut -c1-260 | awk '!s[$0]++' | head -${LINES_:-50}; done
