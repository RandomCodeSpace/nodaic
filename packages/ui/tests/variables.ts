import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const own = join(import.meta.dirname, '../src');

function readCss(folder: string): string {
  return readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.css'))
    .map((file) => readFileSync(join(folder, file), 'utf8'))
    .join('\n');
}

/** The `--nd-*` variables that the CSS in the folder reads, but that nobody sets. */
export function unknownVariables(folder: string = own): string[] {
  const css = readCss(folder);
  const known = new Set([...`${readCss(own)}\n${css}`.matchAll(/(--nd-[\w-]+):/g)].map(([, name]) => name));
  const read = new Set([...css.matchAll(/var\((--nd-[\w-]+)\)/g)].map(([, name = '']) => name));
  return [...read].filter((name) => !known.has(name));
}
