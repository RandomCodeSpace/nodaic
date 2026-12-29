// Median and spread (min to max) of all rounds. node report.mjs <out> [browser]
import { readFileSync } from 'node:fs';
const rows = readFileSync(`results/${process.argv[2] ?? 'main'}.jsonl`, 'utf8').trim().split('\n').map(JSON.parse);
const cols = {
  'paint ms': (r) => r.center.paint, 'script ms': (r) => r.center.script, 'layout ms': (r) => r.center.layout, 'long ms': (r) => r.center.longTasks.reduce((a, b) => a + b, 0),
  'fit paint ms': (r) => r.fit.paint, 'fit script ms': (r) => r.fit.script, elements: (r) => r.center.elements, 'heap MB': (r) => r.heapMB,
};
for (const g of ['pan', 'zoom', 'drag']) for (const k of ['med', 'p95', 'p99', 'dropped']) cols[`${g} ${k}`] = k === 'dropped' ? (r) => (100 * r[g].dropped) / r[g].total : (r) => r[g][k];
const f = (x) => (x >= 100 ? x.toFixed(0) : x.toFixed(1));
const groups = Object.groupBy(rows, (r) => `${r.browser} ${r.n} ${r.style} ${r.extra}`);
for (const [g, list] of Object.entries(groups)) {
  const by = Object.groupBy(list, (r) => r.v);
  console.log(`\n### ${g}\n| | ${Object.keys(by).sort().map((v) => `${v} (${by[v].length})`).join(' | ')} |\n|---|${'---|'.repeat(Object.keys(by).length)}`);
  for (const [c, get] of Object.entries(cols)) {
    if (get(list[0]) === undefined || Number.isNaN(get(list[0]))) continue;
    console.log(`| ${c}${c.endsWith('dropped') ? ' %' : ''} | ${Object.keys(by).sort().map((v) => { const x = by[v].map(get).sort((a, b) => a - b); return `${f(x[x.length >> 1])} (${f(x[0])}-${f(x.at(-1))})`; }).join(' | ')} |`);
  }
  console.log(`cpu before ${f(Math.max(...list.map((r) => r.cpuBefore * 100)))}% max, during ${f(Math.max(...list.map((r) => r.cpuDuring * 100)))}% max, csp ${list.reduce((a, r) => a + r.csp, 0)}, errors ${list.filter((r) => r.error).length}, wrong ${list.reduce((a, r) => a + r.center.verify.wrong + r.fit.verify.wrong, 0)}, frame ${f(Math.min(...list.map((r) => r.hz)))}-${f(Math.max(...list.map((r) => r.hz)))} ms`);
}
