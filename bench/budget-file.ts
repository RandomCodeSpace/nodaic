// Reads and writes `budgets.json`, for the two tests of the budgets.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildPage } from './build.ts';
import type { Budget, BudgetFile } from './budget.ts';

const path = join(import.meta.dirname, 'budgets.json');

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only the function below writes it
export const readBudgets = (): BudgetFile => JSON.parse(readFileSync(path, 'utf8')) as BudgetFile;

/** One line for each name, in the order of the alphabet. */
const lines = (budget: Budget): string =>
  Object.entries(budget)
    .toSorted(([a], [b]) => (a < b ? -1 : 1))
    .map(([name, line]) => {
      const values = Object.entries(line).filter(([, value]) => value !== 0);
      const text = values.map(([kind, value]) => `${JSON.stringify(kind)}: ${String(value)}`).join(', ');
      return `    ${JSON.stringify(name)}: ${text ? `{ ${text} }` : '{}'}`;
    })
    .join(',\n');

export function writeBudgets(part: Partial<BudgetFile>): void {
  const { components, css } = { ...readBudgets(), ...part };
  writeFileSync(
    path,
    `{\n  "components": {\n${lines(components)}\n  },\n  "css": {\n${lines(css)}\n  }\n}\n`,
  );
}

/** For the test in the browser, which has no files. */
export const budgetCommands = {
  readBudgets: () => readBudgets().components,
  writeBudgets: (_: unknown, components: Budget) => writeBudgets({ components }),
  budgetPage: async () => {
    const files = await buildPage('budget-page.tsx');
    return { script: String(files.get('page.js')), style: String(files.get('page.css')) };
  },
};
