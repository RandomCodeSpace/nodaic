// Lets each optional property of the built types take `undefined`. An application with `exactOptionalPropertyTypes` can
// then write `result={found ? 'Yes' : undefined}`. TypeScript has no option that writes this.
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSync } from 'oxc-parser';

interface Span {
  start: number;
  end: number;
}

/** `A | undefined` after one of these would belong to its last part. */
const wide = new Set(['TSFunctionType', 'TSConstructorType', 'TSConditionalType']);

function isNode(value: unknown): value is Record<string, unknown> & Span & { type: string } {
  return typeof value === 'object' && value !== null && 'type' in value && 'start' in value && 'end' in value;
}

function hasUndefined(type: unknown): boolean {
  if (!isNode(type)) return false;
  if (type.type === 'TSUndefinedKeyword') return true;
  return type.type === 'TSUnionType' && Array.isArray(type['types']) && type['types'].some(hasUndefined);
}

export function withUndefined(file: string, text: string): string {
  const { program, errors } = parseSync(file, text);
  if (errors.length > 0) throw new Error(`${file}: ${errors[0]?.message ?? ''}`);
  const places: (Span & { group: boolean })[] = [];
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (typeof node !== 'object' || node === null) return;
    if (isNode(node) && node.type === 'TSPropertySignature' && node['optional'] === true) {
      const annotation = node['typeAnnotation'];
      const type = isNode(annotation) ? annotation['typeAnnotation'] : undefined;
      if (isNode(type) && !hasUndefined(type))
        places.push({ start: type.start, end: type.end, group: wide.has(type.type) });
    }
    Object.values(node).forEach(walk);
  };
  walk(program);
  // A type can be in a different one, so each place is one sign, and the last one comes first.
  const signs = places.flatMap(({ start, end, group }) => [
    { at: start, sign: group ? '(' : '', order: end },
    { at: end, sign: group ? ') | undefined' : ' | undefined', order: -start },
  ]);
  let result = text;
  for (const { at, sign } of signs.toSorted((a, b) => b.at - a.at || a.order - b.order))
    result = result.slice(0, at) + sign + result.slice(at);
  return result;
}

if (process.argv[1] === import.meta.filename)
  for (const file of globSync('dist/**/*.d.ts')) {
    const path = join(process.cwd(), file);
    writeFileSync(path, withUndefined(path, readFileSync(path, 'utf8')));
  }
