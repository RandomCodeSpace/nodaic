// The size of the CSS that a browser gets, for the style calculation. `bench/README.md` explains the numbers.
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { readBudgets, writeBudgets } from '../../../bench/budget-file.ts';
import { compare } from '../../../bench/budget.ts';
import { compileCss } from '../../../scripts/build-css.ts';
import { countCss } from '../../../scripts/keyed-css.ts';

const packages = join(import.meta.dirname, '../..');
const files = {
  ui: 'ui/src/styles/index.css',
  'ui, paper': 'ui/src/looks/paper.css',
  'ui, transit': 'ui/src/looks/transit.css',
  chat: 'chat/src/styles.css',
  table: 'table/src/styles.css',
  'table, answer': 'table/src/answer/answer.css',
  'table, cells': 'table/src/cells.css',
  dates: 'dates/src/styles.css',
  graph: 'graph/src/styles.css',
};

test('counts what a browser must look at', () => {
  const css =
    '.a,.b p{color:red}.a:has(.b){color:red}[c]:hover{color:red}:where(.a,.b)>:where(.c,p){color:red}';
  expect(countCss(`${css}@keyframes d{0%{color:red}}@media print{:where(.a){color:red}}`)).toEqual({
    rules: 5,
    selectors: 6,
    has: 1,
    general: 3,
  });
});

test('a budget says what is more, what is less and what is not there', () => {
  const found = { A: { elements: 4 }, B: { elements: 2, listeners: 1 }, C: { elements: 1 } };
  expect(compare(found, { A: { elements: 3 }, B: { elements: 3, listeners: 1 }, D: {} })).toEqual([
    'A: 4 elements, and the budget is 3. Make it cheaper.',
    'B: 2 elements, less than the budget of 3. Write the new number: pnpm budgets',
    'C: it has no budget. Write the new number: pnpm budgets',
    'D: it is only in the budget file. Remove the line: pnpm budgets',
  ]);
});

test('no CSS file has more than its budget', { timeout: 30_000 }, () => {
  const found = Object.fromEntries(
    Object.entries(files).map(([name, file]) => [name, countCss(compileCss(join(packages, file)))]),
  );
  if (process.env['VITE_BUDGETS'] === 'write') writeBudgets({ css: found });
  expect(compare(found, readBudgets().css)).toEqual([]);
});
