// Prepares the packages for npm: `node scripts/set-version.ts v0.1.0`. In the repository they are private.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const version = /^v(\d+\.\d+\.\d+(?:-[\w.]+)?)$/.exec(process.argv[2] ?? '')?.[1];
if (!version) throw new Error('Give a version, for example v0.1.0.');

const packages = join(import.meta.dirname, '../packages');
for (const name of readdirSync(packages)) {
  const file = join(packages, name, 'package.json');
  const text = readFileSync(file, 'utf8');
  const next = text
    .replace(/"version": "[^"]+"/, () => `"version": "${version}"`)
    .replace(/^ {2}"private": true,\n/m, '');
  if (next === text) throw new Error(`${name} did not change.`);
  writeFileSync(file, next);
}
