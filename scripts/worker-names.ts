// TypeScript writes `./a.ts` as `./a.js` in an import, but not in `new Worker(new URL('./a.ts', import.meta.url))`. A
// build tool of an application needs exactly this form with the correct name.
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const folder = join(process.cwd(), 'dist');
let count = 0;
for (const name of globSync('**/*.js', { cwd: folder })) {
  const file = join(folder, name);
  const text = readFileSync(file, 'utf8');
  const next = text.replaceAll(
    /(new URL\('\.\/[\w-]+)\.ts('\s*,\s*import\.meta\.url\))/g,
    (_, start: string, end: string) => {
      count += 1;
      return `${start}.js${end}`;
    },
  );
  if (next !== text) writeFileSync(file, next);
}
if (count === 0) throw new Error('No worker has a name. Does the source still have this form?');
