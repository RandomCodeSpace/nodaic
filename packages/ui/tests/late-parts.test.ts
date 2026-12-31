import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test } from 'vitest';

// A bundler that makes one file, for example esbuild without `splitting`, wraps each module that an `import()` reaches, and
// starts it where another module imports it. It leaves out the index, because the package has no side effects. So a module that
// the index exports and that an `import()` reaches never starts for the application, and the component is `undefined`.

const source = join(import.meta.dirname, '../src');
const read = (file: string): string =>
  readFileSync(file, 'utf8').replaceAll(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
const at = (file: string, path: string): string => join(dirname(file), path);

/** The modules that start together with a file */
function needsOf(file: string, found = new Set<string>()): Set<string> {
  if (found.has(file)) return found;
  found.add(file);
  for (const [, path = ''] of read(file).matchAll(/^(?:import|export)\s(?!type\b)[^;]*?from '(\.[^']+)'/gm))
    needsOf(at(file, path), found);
  return found;
}

/** The modules that a file gives on with `export … from`, also through a second file */
function exportsOf(file: string, found = new Set<string>()): Set<string> {
  for (const [, path = ''] of read(file).matchAll(/^export\s(?!type\b)[^;]*?from '(\.[^']+)'/gm)) {
    const next = at(file, path);
    if (found.has(next)) continue;
    found.add(next);
    exportsOf(next, found);
  }
  return found;
}

test('what loads later needs no module that the index exports', () => {
  const exported = exportsOf(join(source, 'index.ts'));
  expect(exported).toContain(join(source, 'components/button.tsx'));
  const late = readdirSync(source, { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.tsx?$/.test(name))
    .map((name) => join(source, name))
    .flatMap((file) =>
      [...read(file).matchAll(/\bimport\('(\.[^']+)'\)/g)].map(([, path = '']) => at(file, path)),
    );
  expect(late.length).toBeGreaterThan(0);
  for (const file of late)
    expect(
      [...needsOf(file)].filter((one) => exported.has(one)),
      file,
    ).toEqual([]);
});
