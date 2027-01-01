// All combinations of the parts of a row, and what lies on what in it.
import type { ReactElement } from 'react';
import { CloseIcon, Progress, Row, type RowProps } from '../src/index.ts';

const nothing = (): void => undefined;
const icon = <CloseIcon />;
const fold = { expanded: false, onExpandedChange: nothing };
const own = { ...fold, onClick: nothing, foldLabel: 'Fold' };

/** Each part, with its choices. The first choice is "without it". */
const parts: Record<string, Record<string, object>> = {
  detail: { '': {}, detail: { detail: 'Ada, Grace' } },
  end: { '': {}, end: { end: '2 h' } },
  detailEnd: { '': {}, detailEnd: { detailEnd: 'Done' } },
  more: { '': {}, more: { more: { text: '+3', label: '+3 people' } } },
  actions: {
    '': {},
    '1 action': { actions: [{ label: 'Copy', icon, onClick: nothing }] },
    '2 actions': {
      actions: [
        { label: 'Copy', icon, onClick: nothing },
        { label: 'Move', icon, onClick: nothing },
      ],
    },
  },
  arrow: { '': {}, arrow: { arrow: true } },
  fold: {
    '': { onClick: nothing },
    'fold start': { ...own, foldPlace: 'start' },
    'fold end': { ...own, foldPlace: 'end' },
    'whole fold start': { ...fold, foldPlace: 'start' },
    'whole fold end': { ...fold, foldPlace: 'end' },
  },
  center: { '': {}, center: { center: true } },
  below: { '': {}, below: { below: <Progress label="Work" value={40} /> } },
};

export interface Kind {
  name: string;
  props: object;
}

export const kinds: Kind[] = Object.values(parts).reduce<Kind[]>(
  (all, choices) =>
    all.flatMap(({ name, props }) =>
      Object.entries(choices).map(([choice, more]) => ({
        name: [name, choice].filter(Boolean).join(', '),
        props: { ...props, ...more },
      })),
    ),
  [{ name: '', props: {} }],
);

export function Rows({ of, ...rest }: { of: readonly Kind[]; actionsShow?: 'always' }): ReactElement {
  return (
    <>
      {of.map(({ name, props }) => (
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the combinations are correct, but the type cannot see it
        <Row key={name} {...({ ...rest, ...props } as unknown as RowProps)}>
          Review of the complete plan
        </Row>
      ))}
    </>
  );
}

interface Part {
  name: string;
  box: { left: number; right: number; top: number; bottom: number };
}

/** What a person sees in a row. The small space of a button around its mark is not in it. */
export function seen(row: Element): Part[] {
  const all = row.querySelectorAll(
    '.nd-row-title, .nd-row-detail, .nd-row-end, .nd-row-below, :is(.nd-row-fold, .nd-row-mark, .nd-row-arrow, .nd-row-toggle, .nd-row-actions) .nd-icon, .nd-row-more > button',
  );
  const found: Part[] = [];
  for (const element of all) {
    const holder = element.closest('.nd-row-end, .nd-row-actions') ?? element;
    if (getComputedStyle(holder).opacity === '0' || getComputedStyle(element).visibility === 'hidden')
      continue;
    let box: Part['box'] = element.getBoundingClientRect();
    // The words alone, without the place that an end keeps for the actions, and without the space in a button
    if (element.matches('.nd-row-end, button')) {
      const text = [...element.childNodes].find((node) => node instanceof Text);
      if (!text) continue;
      const range = document.createRange();
      range.selectNodeContents(text);
      const words = range.getBoundingClientRect();
      box = {
        left: Math.max(words.left, box.left),
        right: Math.min(words.right, box.right),
        top: words.top,
        bottom: words.bottom,
      };
    }
    const place =
      element.closest('.nd-row-fold, .nd-row-arrow, .nd-row-toggle, .nd-row-actions, .nd-row-more') ??
      element;
    found.push({ name: place.className.replace(/ ?\bnd$/, ''), box });
  }
  return found;
}

/** The parts that lie on each other, or that touch. The lines of a text have some free space above and below the letters. */
export function crossed(all: readonly Part[]): string[] {
  return all.flatMap(({ name, box }, at) =>
    all
      .slice(at + 1)
      .filter(
        ({ box: other }) =>
          Math.min(box.right, other.right) - Math.max(box.left, other.left) > -2 &&
          Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) > 4,
      )
      .map((other) => `${name} / ${other.name}`),
  );
}

/** The buttons whose areas for a finger lie on each other. Each area is 44 px or more. */
export function crossedAreas(row: Element): string[] {
  const areas = [...row.querySelectorAll('.nd-row-actions > *, .nd-row-more > button, .nd-row-toggle')].map(
    (button) => {
      const { left, top, width, height } = button.getBoundingClientRect();
      const [x, y] = [left + width / 2, top + height / 2];
      const [wide, high] = [Math.max(width, 44) / 2, Math.max(height, 44) / 2];
      const name = button.getAttribute('aria-label') ?? '';
      return { name, left: x - wide, right: x + wide, top: y - high, bottom: y + high };
    },
  );
  return areas.flatMap((area, at) =>
    areas
      .slice(at + 1)
      .filter(
        (other) =>
          Math.min(area.right, other.right) - Math.max(area.left, other.left) > 1 &&
          Math.min(area.bottom, other.bottom) - Math.max(area.top, other.top) > 1,
      )
      .map((other) => `area of ${area.name} / ${other.name}`),
  );
}
