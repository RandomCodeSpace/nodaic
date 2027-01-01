// What a budget has, and how a new count compares with it.

export interface Counts {
  elements: number;
  listeners: number;
  observers: number;
  /** The elements that observers watch */
  observed: number;
  /** Reads of a size or a style after a change. Each one makes the browser do its layout early. */
  forced: number;
}

/** What `budget-page.tsx` gives to the test. */
export interface BudgetPage {
  names: string[];
  missing: string[];
  draw: (name: string, number: number) => void;
  count: () => Counts;
  /** Elements with a clip, a group or a place of their own in the drawing. The browser goes through all of them in each picture. */
  pieces: () => number;
  /** Who made the forced reads, and how often */
  forced: () => Record<string, number>;
  /** Each kind of listener that waits now, with its place, and how many there are */
  listeners: () => Record<string, number>;
  /** Draws one of them in an `Activity`, which hides it and shows it again. False if React cannot do it. */
  show: (name: string, isVisible: boolean) => boolean;
  /** Each attribute, text or element that changed since the last call. Not the `style` that React hides a part with. */
  writes: () => string[];
  /** Opens the part of the first control, as a mouse does. False if it has none. */
  press: () => boolean;
  isOpen: () => boolean;
  /** Presses Escape. */
  leave: () => void;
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
      // Base UI reads one time more or less, as its timers come. It has three or more.
      // And one of the 20 can add its listener a moment earlier or later than the others.
      if (Math.abs(is - was) < 0.1 || (kind === 'openReads' && was > 2 && Math.abs(is - was) === 1))
        return [];
      return is > was
        ? [`${name}: ${String(is)} ${kind}, and the budget is ${String(was)}. Make it cheaper.`]
        : [
            `${name}: ${String(is)} ${kind}, less than the budget of ${String(was)}. Write the new number: pnpm budgets`,
          ];
    });
  });
}
