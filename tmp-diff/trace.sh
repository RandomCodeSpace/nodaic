cd "$(dirname "$0")/.."
F=packages/ui/src/components/diff-follow.ts; cp $F /tmp/nd-follow.bak
python3 - <<'P'
p='packages/ui/src/components/diff-follow.ts'; s=open(p).read()
s=s.replace("    if (top !== undefined) anchor = {", "    console.log(\"scroll remember\", jumped, JSON.stringify(marked), height, document.getSelection()?.isCollapsed, document.getSelection()?.rangeCount, document.getSelection()?.anchorNode?.nodeName);\n    if (top !== undefined) anchor = {",1)
h="host.shown().map((x, i) => i + ':' + Math.round(x.element.getBoundingClientRect().top) + ':' + Math.round(x.element.getBoundingClientRect().height) + (x.rows ? 'r' : 't') + '/' + Math.round(sizes.get(x.element) ?? 0)).filter((x) => Math.abs(Number(x.split(':')[1])) < 3000).join(' ')"
s=s.replace("    const grown = heightOfAll() - total;\n","    const grown = heightOfAll() - total;\n    console.log('scroll', by, 'grown', grown, 'at', position, "+h+");\n",1)
s=s.replace("  const hold = (fresh: boolean): void => {\n","  const hold = (fresh: boolean): void => {\n    console.log('hold', fresh, 'at', root.scrollTop, "+h+", JSON.stringify(anchor));\n",1)
s=s.replace("    const ends = readSelection(host.shown());","    console.log('draw', [...next].join(), 'away', away, near.size);\n    const ends = readSelection(host.shown());",1)
open(p,'w').write(s)
P
trap "cp /tmp/nd-follow.bak $F" EXIT
pnpm exec vitest run --project "browser ($1)" packages/ui/tests/diff.browser.test.tsx -t "$2" 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep -E "^(hold|draw|scroll) |: exp" | cut -c1-420 | head -${3:-24}
