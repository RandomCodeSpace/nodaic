// What a budget has, and how a new count compares with it.

export interface Counts {
  elements: number;
  listeners: number;
  observers: number;
  /** The elements that observers watch */
  observed: number;
}

/** What `budget-page.tsx` gives to the test. */
export interface BudgetPage {
  names: string[];
  missing: string[];
  draw: (name: string, number: number) => void;
  count: () => Counts;
  /** From now on, `work` tells what runs. */
  rest: () => void;
  work: () => string[];
}

/** The numbers of one line in the file. A number that is not there is 0. */
export type Line = Record<string, number>;
export type Budget = Record<string, Line>;

export interface BudgetFile {
  /** For one more of 20, and `shared` listeners that the first one adds */
  components: Budget;
  css: Budget;
}

/** One line for each number that is not the one of the budget. */
export function compare(found: Budget, budget: Budget): string[] {
  const names = [...new Set([...Object.keys(found), ...Object.keys(budget)])].toSorted();
  return names.flatMap((name) => {
    const now = found[name];
    const limit = budget[name];
    if (!now) return [`${name}: it is only in the budget file. Remove the line: pnpm budgets`];
    if (!limit) return [`${name}: it has no budget. Write the new number: pnpm budgets`];
    return [...new Set([...Object.keys(now), ...Object.keys(limit)])].flatMap((kind) => {
      const is = now[kind] ?? 0;
      const was = limit[kind] ?? 0;
      if (is === was) return [];
      return is > was
        ? [`${name}: ${String(is)} ${kind}, and the budget is ${String(was)}. Make it cheaper.`]
        : [
            `${name}: ${String(is)} ${kind}, less than the budget of ${String(was)}. Write the new number: pnpm budgets`,
          ];
    });
  });
}
