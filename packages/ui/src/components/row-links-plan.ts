// The lanes of `RowLinks`. They need only the order of the rows, so the server knows the width of the gutter too.

import { oneOf } from './one-of.ts';

/** `warning` says that something can go wrong. Say it in the row too. */
export type RowLinkTone = 'neutral' | 'info' | 'warning';

/** The last one is above the others. */
export const linkTones: readonly RowLinkTone[] = ['neutral', 'info', 'warning'];

export interface PlannedLink {
  /** The places of the two rows in `rows` */
  readonly from: number;
  readonly to: number;
  readonly tone: RowLinkTone;
  /** The lane, and 0 is beside the rows. Without one, only the ends show, and the pointer shows the line. */
  readonly lane: number | undefined;
}

export interface LinkPlan {
  /** The place of each row in `rows`, by its key */
  readonly order: ReadonlyMap<string, number>;
  readonly rows: number;
  readonly links: readonly PlannedLink[];
  readonly lanes: number;
  /** The links of each row */
  readonly ofRow: ReadonlyMap<number, readonly PlannedLink[]>;
  /** A line starts at these rows, and a different one ends there. */
  readonly both: ReadonlySet<number>;
}

interface GivenLink {
  readonly from: string | number;
  readonly to: string | number;
  readonly tone?: RowLinkTone | undefined;
}

export const mostLanes = 5;

/** Links with the same start or the same end. They share one line, and it is still clear where each one goes. */
interface Bundle {
  links: PlannedLink[];
  first: number;
  last: number;
}

function add<Key, Value>(map: Map<Key, Value[]>, key: Key, value: Value): void {
  const known = map.get(key);
  if (known) known.push(value);
  else map.set(key, [value]);
}

/** Leaves out what nobody can draw: a row that is gone, a link to itself and a second equal link. */
function clean(places: ReadonlyMap<string, number>, links: readonly GivenLink[]): PlannedLink[] {
  const result = new Map<string, PlannedLink>();
  for (const link of links) {
    const from = places.get(String(link.from));
    const to = places.get(String(link.to));
    if (from === undefined || to === undefined || from === to) continue;
    const tone = oneOf(link.tone ?? 'neutral', linkTones, 'neutral');
    const old = result.get(`${String(from)} ${String(to)}`);
    if (!old || linkTones.indexOf(tone) > linkTones.indexOf(old.tone))
      result.set(`${String(from)} ${String(to)}`, { from, to, tone, lane: undefined });
  }
  return [...result.values()];
}

/** The largest groups first, so that there are few of them. */
function bundle(links: readonly PlannedLink[]): Bundle[] {
  const groups = new Map<string, PlannedLink[]>();
  // If two groups are equal, the one with the same start is first.
  for (const link of links) add(groups, `from ${String(link.from)}`, link);
  for (const link of links) add(groups, `to ${String(link.to)}`, link);
  const free = new Set(links);
  const bundles: Bundle[] = [];
  for (const group of [...groups.values()].toSorted((a, b) => b.length - a.length)) {
    const members = group.filter((link) => free.has(link));
    if (members.length === 0) continue;
    for (const link of members) free.delete(link);
    // In a row, a line ends above the place where the next one starts.
    const places = members.flatMap(({ from, to }) => [from * 2 + 1, to * 2]);
    bundles.push({ links: members, first: Math.min(...places), last: Math.max(...places) });
  }
  return bundles;
}

/** Short lines are beside the rows, so that few lines cross. The longest ones have no lane if there are too many. */
export function planLinks(rows: readonly (string | number)[], given: readonly GivenLink[]): LinkPlan {
  const order = new Map<string, number>();
  for (const [index, row] of rows.entries()) if (!order.has(String(row))) order.set(String(row), index);
  const lanes: Bundle[][] = [];
  const links: PlannedLink[] = [];
  const bundles = bundle(clean(order, given)).toSorted(
    (a, b) => a.last - a.first - (b.last - b.first) || a.first - b.first,
  );
  for (const one of bundles) {
    let lane = lanes.findIndex((others) =>
      others.every((other) => other.last < one.first || other.first > one.last),
    );
    if (lane < 0) lane = lanes.length;
    if (lane < mostLanes) (lanes[lane] ??= []).push(one);
    for (const link of one.links) links.push({ ...link, lane: lane < mostLanes ? lane : undefined });
  }
  const ofRow = new Map<number, PlannedLink[]>();
  for (const link of links) {
    add(ofRow, link.from, link);
    add(ofRow, link.to, link);
  }
  const starts = new Set(links.map(({ from }) => from));
  const both = new Set(links.map(({ to }) => to).filter((to) => starts.has(to)));
  return { order, rows: rows.length, links, lanes: lanes.length, ofRow, both };
}

// The drawing. All numbers are for a letter size of 16 px, from the end of the gutter to its start.

const lane = 7;
/** The space between a row and the point of an arrow. A row with a mark of its own has the line directly beside the mark. */
const space = { rings: 7, own: 1.5 };
const arrow = 6;
const ring = 3;
/** The room for the arrows and the rings */
const ends = 15;
const corner = 5;
/** From the middle of the line to a start or an end, if a row has both */
const shift = 4.5;

export function gutterOf(lanes: number): number {
  return lanes * lane + ends;
}

export interface Drawing {
  readonly tone: RowLinkTone;
  /** The lines with round corners, and with corners of 45 degrees. The look shows one of them. */
  readonly curve: string;
  readonly metro: string;
  readonly arrows: string;
  readonly rings: string;
}

const text = (value: number): string => String(Math.round(value * 10) / 10);

/** The lines for some links, one path for each tone. `places` has the middle of the first line of each row. */
export function drawLinks(
  plan: LinkPlan,
  links: readonly PlannedLink[],
  places: readonly (number | undefined)[],
  /** The size of one unit in the page */
  unit: number,
  /** Also the lines without a lane */
  complete: boolean,
  /** Each line starts at a ring. Without it, the line goes to the start of the row. */
  withRings: boolean,
): readonly Drawing[] {
  const end = gutterOf(plan.lanes);
  const x = (from: number): string => text((end - from) * unit);
  const near = withRings ? space.rings : space.own;
  return linkTones.flatMap((tone) => {
    let curve = '';
    let metro = '';
    const arrows = new Set<string>();
    const rings = new Set<string>();
    for (const link of links) {
      const start = places[link.from];
      const goal = places[link.to];
      if (link.tone !== tone || start === undefined || goal === undefined) continue;
      const y1 = start + (plan.both.has(link.from) ? shift * unit : 0);
      const y2 = goal - (plan.both.has(link.to) ? shift * unit : 0);
      const tip = x(near);
      const base = x(near + arrow);
      arrows.add(`M${tip} ${text(y2)}L${base} ${text(y2 - 4 * unit)}V${text(y2 + 4 * unit)}Z`);
      const size = text(ring * unit);
      const width = text(ring * unit * 2);
      if (withRings)
        rings.add(
          `M${x(near)} ${text(y1)}a${size} ${size} 0 1 1 -${width} 0a${size} ${size} 0 1 1 ${width} 0Z`,
        );
      if (link.lane === undefined && !complete) continue;
      const at = ends + lane / 2 + (link.lane ?? plan.lanes - 1) * lane;
      const way = Math.sign(y2 - y1) || 1;
      const bend = Math.min(corner * unit, Math.abs(y2 - y1) / 2);
      const side = text((end - at) * unit);
      const inner = text((end - at) * unit + bend);
      const leave = text(y1 + way * bend);
      const reach = text(y2 - way * bend);
      const first = `M${x(withRings ? near + ring * 2 : near)} ${text(y1)}H${inner}`;
      const last = `H${base}`;
      curve += `${first}Q${side} ${text(y1)} ${side} ${leave}V${reach}Q${side} ${text(y2)} ${inner} ${text(y2)}${last}`;
      metro += `${first}L${side} ${leave}V${reach}L${inner} ${text(y2)}${last}`;
    }
    if (arrows.size === 0) return [];
    return [{ tone, curve, metro, arrows: [...arrows].join(''), rings: [...rings].join('') }];
  });
}
