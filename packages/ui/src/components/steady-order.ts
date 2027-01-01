import type { RowItem, RowSection } from './rows-plan.ts';

// A list must not move under the pointer. While a person uses it, and for a moment after that, the rows that they know keep
// their order. A new row comes in at its own place, and a row that is gone goes away at once.

/** How long the order stays after the last use, in milliseconds. */
const pause = 10_000;

/** The order of last time for the items that are still there, in the places that they have now. */
export function holdOrder<Item extends { id: string }>(
  held: readonly { id: string }[],
  now: readonly Item[],
): readonly Item[] {
  const known = new Set(held.map(({ id }) => id));
  const items = new Map(now.map((item) => [item.id, item]));
  const queue = held.flatMap(({ id }) => items.get(id) ?? []);
  let next = 0;
  const order = now.map((item) => (known.has(item.id) ? (queue[next++] ?? item) : item));
  return order.every((item, at) => item === now[at]) ? now : order;
}

interface Branch {
  id: string;
  rows?: readonly Branch[] | undefined;
}

/** The same for the rows in each section, and for the rows below a row. */
export function holdRows<Item extends Branch>(held: readonly Item[], now: readonly Item[]): readonly Item[] {
  const old = new Map(held.map((item) => [item.id, item.rows]));
  const own = now.map((item) => {
    const before = old.get(item.id);
    const rows = before && item.rows && holdRows(before, item.rows);
    return rows === undefined || rows === item.rows ? item : { ...item, rows };
  });
  const order = holdOrder(held, own);
  return order.every((item, at) => item === now[at]) ? now : order;
}

/** A ground says what the rows are together. A person puts a row there or takes it away, so this shows at once. */
const hasGround = ({ look }: RowSection): boolean => look !== undefined;

/** Without a title and a ground, its rows stand alone in the list. Each new list can cut them into other sections. */
const isLoose = (section: RowSection): boolean =>
  section.title === '' && !hasGround(section) && section.open !== false;

/** What has a place of its own in the list: a section, or a row that stands alone. */
interface Part {
  id: string;
  /** Of a row, it is the one that the data has it in. */
  section: RowSection;
  row?: RowItem | undefined;
}

const partId = ({ id }: RowSection): string => `section ${id}`;
const rowId = ({ id }: RowItem): string => `row ${id}`;

/** Gives the rows that stand alone their sections again. */
function joinParts(parts: readonly Part[]): readonly RowSection[] {
  const used = new Set(parts.flatMap(({ row, section }) => (row ? [] : [section.id])));
  const sections: RowSection[] = [];
  let rows: RowItem[] | undefined;
  for (const { row, section } of parts) {
    if (!row) {
      rows = undefined;
      sections.push(section);
    } else if (rows) rows.push(row);
    else {
      rows = [row];
      const id = used.has(section.id) ? `${section.id} ${row.id}` : section.id;
      used.add(id);
      sections.push({ id, title: '', rows });
    }
  }
  return sections;
}

/**
 * The same for a complete list. The sections keep their places, and a row that the data has in a different section now stays
 * where it was. Two kinds of rows go to their new place at once: one that joins or leaves a ground, and a `free` one, because
 * an action took it away or brought it back.
 */
export function holdSections(
  held: readonly RowSection[],
  now: readonly RowSection[],
  free: readonly { id: string }[],
): readonly RowSection[] {
  const old = new Map(held.map((section) => [section.id, section]));
  const holdInside = (section: RowSection): RowSection => {
    const rows = holdRows(old.get(section.id)?.rows ?? [], section.rows);
    return rows === section.rows ? section : { ...section, rows };
  };
  if (held.length === 1 && now.length === 1 && old.has(now[0]?.id ?? '')) return now.map(holdInside);

  const isFree = new Set(free.map(({ id }) => id));
  const homes = new Map<string, RowSection>();
  for (const section of held)
    if (!hasGround(section)) for (const { id } of section.rows) if (!isFree.has(id)) homes.set(id, section);
  const present = new Map(now.map((section) => [section.id, section]));
  /** Where the row was, if it must stay there. */
  const homeOf = ({ id }: RowItem, section: RowSection): RowSection | undefined => {
    const home = homes.get(id);
    if (!home || home.id === section.id || hasGround(section)) return undefined;
    if (isLoose(home)) return isLoose(section) ? undefined : home;
    const same = present.get(home.id);
    return same && (hasGround(same) || isLoose(same)) ? undefined : home;
  };

  const parts: Part[] = [];
  const back = new Map<RowSection, RowItem[]>();
  for (const section of now) {
    const alone: RowItem[] = [];
    const own: RowItem[] = [];
    for (const row of section.rows) {
      const home = homeOf(row, section);
      if (home && !isLoose(home)) back.set(home, [...(back.get(home) ?? []), row]);
      else if (home || isLoose(section)) alone.push(row);
      else own.push(row);
    }
    if (!isLoose(section)) parts.push({ id: partId(section), section: { ...section, rows: own } });
    for (const row of alone) parts.push({ id: rowId(row), section, row });
  }
  // The title of a section that the data does not have any more stays as long as it has rows.
  for (const home of back.keys())
    if (!present.has(home.id)) parts.push({ id: partId(home), section: { ...home, rows: [] } });

  const rowsBefore = new Map(held.filter(isLoose).flatMap(({ rows }) => rows.map((row) => [row.id, row])));
  for (const part of parts) {
    const { row, section } = part;
    if (row) {
      const before = rowsBefore.get(row.id);
      part.row = before ? holdRows([before], [row])[0] : row;
    } else {
      const before = old.get(section.id);
      const more = before && back.get(before);
      part.section = holdInside(more ? { ...section, rows: [...section.rows, ...more] } : section);
    }
  }
  const places = held.flatMap((section) =>
    isLoose(section)
      ? section.rows.filter(({ id }) => !isFree.has(id)).map((row) => ({ id: rowId(row) }))
      : [{ id: partId(section) }],
  );
  return joinParts(holdOrder(places, parts));
}

/** Tells when a person starts to use a list, and when they stopped. The pointer or the focus in it is a use. */
export function watchUse(list: HTMLElement, change: (inUse: boolean) => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let inUse = false;
  let over = false;
  const look = (): void => {
    timer = undefined;
    if (over || list.contains(document.activeElement)) return;
    inUse = false;
    change(false);
  };
  const use = (event: Event): void => {
    if (event.type === 'pointerenter') over = true;
    if (event.type === 'pointerleave') over = false;
    if (!inUse) change(true);
    inUse = true;
    clearTimeout(timer);
    timer = setTimeout(look, pause);
  };
  const names = ['pointerenter', 'pointerleave', 'focusin', 'focusout', 'keydown', 'scroll'];
  for (const name of names) list.addEventListener(name, use, { passive: true });
  return () => {
    clearTimeout(timer);
    for (const name of names) list.removeEventListener(name, use);
  };
}
