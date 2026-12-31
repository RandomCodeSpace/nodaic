import { readFileSync } from 'node:fs';

/** The numbers of one line in the table. */
export type Values = Record<string, number>;
/** `steal` is the part of the time that the virtual machine did not get, in percent. */
export type Result = Values & { steal: number };
export type Results = Record<string, Result>;

/** All time of the processors, and the part that a different virtual machine had. Only Linux tells it. */
function machine(): { all: number; steal: number } {
  try {
    const line = readFileSync('/proc/stat', 'utf8').split('\n', 1)[0] ?? '';
    const times = line.split(/\s+/).slice(1, 9).map(Number);
    return { all: times.reduce((sum, time) => sum + time, 0), steal: times[7] ?? 0 };
  } catch {
    return { all: 0, steal: 0 };
  }
}

const middle = (values: readonly number[]): number =>
  values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

/** Above this part of the time, in percent, the computer had too much other work, and a value is not valid. */
export const mostSteal = 8;
const wanted = 3;
const mostRounds = 7;
/** After this time, no round runs again. One run must stay below a minute. */
const mostTime = 40_000;

/**
 * Three rounds over all names, so that a short trouble does not hit all rounds of one name. The middle value counts. A round
 * with too much steal runs again, but not without an end.
 */
export async function rounds(
  names: readonly string[],
  measure: (name: string) => Promise<Values>,
): Promise<Results> {
  const found = new Map<string, Result[]>(names.map((name) => [name, []]));
  const begin = performance.now();
  for (let round = 0; round < mostRounds; round += 1)
    for (const [name, all] of found) {
      if (all.filter(({ steal }) => steal <= mostSteal).length === wanted) continue;
      if (round >= wanted && performance.now() - begin > mostTime) continue;
      const start = machine();
      const values = await measure(name);
      const end = machine();
      all.push({ ...values, steal: (100 * (end.steal - start.steal)) / Math.max(1, end.all - start.all) });
    }
  const results: Results = {};
  for (const [name, all] of found) {
    const best = all.toSorted((a, b) => a.steal - b.steal).slice(0, wanted);
    const result: Result = { steal: Math.max(...best.map(({ steal }) => steal)) };
    for (const kind of Object.keys(best[0] ?? {}))
      if (kind !== 'steal') result[kind] = middle(best.map((values) => values[kind] ?? 0));
    results[name] = result;
  }
  return results;
}
