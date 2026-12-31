// node bench/run.mjs [cost|scroll|grow|marks] [only=name,name] [part=1/6] [before.json]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openSite } from './browser.ts';
import { cost } from './cost.ts';
import { mostSteal } from './rounds.ts';
import { grow, marks, scroll } from './scenes.ts';

const modes = { cost, scroll, grow, marks };

const words = process.argv.slice(2);
const take = (test) => {
  const at = words.findIndex(test);
  return at < 0 ? undefined : words.splice(at, 1)[0];
};
const mode = take((word) => word in modes) ?? 'cost';
const only =
  take((word) => word.startsWith('only='))
    ?.slice(5)
    .split(',') ?? [];
const part = take((word) => /^part=\d+\/\d+$/.test(word))
  ?.slice(5)
  .split('/')
  .map(Number);
const beforeFile = take((word) => word.endsWith('.json'));
if (words.length > 0 || (mode !== 'cost' && (only.length > 0 || part)))
  throw new Error(
    'Use: node bench/run.mjs [cost|scroll|grow|marks] [only=name,name] [part=1/6] [before.json]',
  );

// It can be the file that this run writes.
const before = beforeFile ? JSON.parse(readFileSync(beforeFile, 'utf8')) : {};
const folder = join(import.meta.dirname, 'out');
const file = join(folder, `${mode}.json`);

const site = await openSite();
let results;
try {
  results = await modes[mode](site.address, only, part);
} finally {
  site.close();
}

const number = (value) => value.toFixed(Math.abs(value) < 10 ? 2 : Math.abs(value) < 100 ? 1 : 0);
const kinds = Object.keys(Object.values(results)[0] ?? {}).filter((kind) => kind !== 'steal');
const width = (kind) => Math.max(beforeFile ? 16 : 11, kind.length + 2);
const cell = (kind, value, old) => {
  const change = old ? ` ${value < old ? '' : '+'}${((value / old - 1) * 100).toFixed(0)}%` : '';
  return (number(value) + change).padStart(width(kind));
};
const rows = Object.entries(results);
console.log(''.padEnd(29) + kinds.map((kind) => kind.padStart(width(kind))).join('') + 'steal %'.padStart(9));
for (const [name, values] of rows)
  console.log(
    name.padEnd(29) +
      kinds.map((kind) => cell(kind, values[kind], before[name]?.[kind])).join('') +
      values.steal.toFixed(1).padStart(9) +
      (values.steal > mostSteal ? '  not valid' : ''),
  );

// The parts of one measure go into one file.
const others = part && part[0] > 1 ? JSON.parse(readFileSync(file, 'utf8')) : {};
mkdirSync(folder, { recursive: true });
writeFileSync(file, `${JSON.stringify({ ...others, ...results }, null, 2)}\n`);
console.log(`\n${file}`);
