import { isValidElement } from 'react';

// An application gives new objects with each render. These functions find out what is really new, so the application needs
// no memo.

/** The same content, also in new objects. A React element is the same if its type, key and properties are. */
export function sameValue(one: unknown, two: unknown): boolean {
  if (Object.is(one, two)) return true;
  if (isValidElement(one) || isValidElement(two))
    return (
      isValidElement(one) &&
      isValidElement(two) &&
      one.type === two.type &&
      one.key === two.key &&
      sameValue(one.props, two.props)
    );
  if (Array.isArray(one) && Array.isArray(two))
    return one.length === two.length && one.every((value, at) => sameValue(value, two[at]));
  if (one instanceof Date && two instanceof Date) return one.getTime() === two.getTime();
  return isPlain(one) && isPlain(two) && sameFields(one, two);
}

function isPlain(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype;
}

function sameFields(one: Record<string, unknown>, two: Record<string, unknown>): boolean {
  const names = Object.keys(one);
  return names.length === Object.keys(two).length && names.every((name) => sameValue(one[name], two[name]));
}

/** The new list with the old object for each entry that has the same content, so that only real changes draw again. */
export function keepSame<Item extends { id: string }>(
  last: ReadonlyMap<string, Item>,
  next: readonly Item[],
): Item[] {
  return next.map((entry) => {
    const old = last.get(entry.id);
    return old !== undefined && sameValue(old, entry) ? old : entry;
  });
}
