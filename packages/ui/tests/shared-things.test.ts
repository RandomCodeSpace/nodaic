import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSync, Visitor } from 'oxc-parser';
import { expect, test } from 'vitest';

const packages = join(import.meta.dirname, '../..');

/**
 * The values of a file that get a new function in a place with values of its own. JavaScript gives all functions of one
 * scope the same memory. So a value that lives as long as the page, for example an observer for all tables, would hold the
 * first table, with the complete view around it, also after the view is gone.
 */
function holds(name: string, code: string): string[] {
  const { program, errors } = parseSync(name, code);
  if (errors.length > 0) throw new Error(`${name}: ${errors[0]?.message ?? ''}`);
  const values = new Set(
    program.body.flatMap((line) =>
      line.type === 'VariableDeclaration' && line.kind === 'let'
        ? line.declarations.flatMap(({ id }) => (id.type === 'Identifier' ? [id.name] : []))
        : [],
    ),
  );
  if (values.size === 0) return [];
  const found: string[] = [];
  /** For each function around the present place: if it has values of its own. */
  const around: boolean[] = [];
  /** The value that gets something now. */
  const gets: string[] = [];
  let calls = 0;
  const enter = (own: { params: readonly unknown[]; start: number }): void => {
    const to = gets.at(-1);
    if (to && calls === 0 && around.some(Boolean))
      found.push(`${name}: ${to} in line ${String(code.slice(0, own.start).split('\n').length)}`);
    around.push(own.params.length > 0);
    // What is made in this function later belongs to a run of it.
    gets.push('');
  };
  const leave = (): void => {
    around.pop();
    gets.pop();
  };
  new Visitor({
    FunctionDeclaration: enter,
    'FunctionDeclaration:exit': leave,
    FunctionExpression: enter,
    'FunctionExpression:exit': leave,
    ArrowFunctionExpression: enter,
    'ArrowFunctionExpression:exit': leave,
    VariableDeclaration: () => {
      if (around.length > 0) around[around.length - 1] = true;
    },
    AssignmentExpression: ({ left }) => {
      gets.push(left.type === 'Identifier' && values.has(left.name) ? left.name : '');
    },
    'AssignmentExpression:exit': () => void gets.pop(),
    // A call lets go of its function when it ran, for example `setTimeout` or `map`.
    CallExpression: () => void (calls += 1),
    'CallExpression:exit': () => void (calls -= 1),
  }).visit(program);
  return found;
}

test('nothing that lives as long as the page is made in a place that knows an element', () => {
  const inEffect = `
    let sizes;
    let timer;
    function useIt(box) {
      const element = box.current;
      sizes ??= new ResizeObserver(() => update());
      timer = setTimeout(() => update(element), 100);
    }`;
  expect(holds('a.ts', inEffect)).toEqual(['a.ts: sizes in line 6']);
  const alone = `
    let sizes;
    function watch() {
      sizes ??= new ResizeObserver((entries) => { for (const one of entries) update(one); });
      return sizes;
    }`;
  expect(holds('a.ts', alone)).toEqual([]);

  const files = globSync('{ui,chat,table,dates,graph}/src/**/*.{ts,tsx}', { cwd: packages });
  expect(files.length).toBeGreaterThan(100);
  expect(files.flatMap((file) => holds(file, readFileSync(join(packages, file), 'utf8')))).toEqual([]);
});
