// Draws each closed value of each component. `values.setup.ts` finds them in the source.
import { cloneElement, type ReactElement } from 'react';
import { afterEach, describe, expect, inject, onTestFinished, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { inside, parts } from './parts.tsx';
import { expectNoFaults, setLook } from './setup.ts';
import { drawn as afterPictures } from './finger.ts';

const values = inject('values');

/** The example of a component with one property more, in what it needs around it. */
function draw(name: string, props: object): ReactElement {
  const [part, around] = inside[name] ?? [
    Object.entries(parts).find(([key]) => key === name)?.[1],
    (given: ReactElement) => given,
  ];
  if (!part) throw new Error(`No example of ${name}`);
  const drawn = cloneElement(part, props);
  // A row of a list needs its list.
  return around('as' in props && props.as === 'li' ? <ul>{drawn}</ul> : drawn);
}

const shown = [
  'display',
  'color',
  'background-color',
  'border-top-color',
  'box-shadow',
  'font-size',
  'font-weight',
  'gap',
  'width',
  'height',
  'flex-direction',
  'grid-template-columns',
  'fill',
  'stroke',
];

/** What the user sees: the design of each element of Nodaic in the page, also in a popup. */
function look(): string[] {
  return [...document.querySelectorAll('[class^="nd-"], [class*=" nd-"]')].map((element) => {
    const style = getComputedStyle(element);
    return `${element.getAttribute('class') ?? ''}: ${shown.map((name) => style.getPropertyValue(name)).join(' | ')}`;
  });
}

/** Shows the end of each movement at once. */
function settle(): void {
  // A window gives the focus to its first button, and the line and the color of the focus depend on the last key.
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  for (const animation of document.getAnimations()) {
    if (animation.effect?.getTiming().iterations === Infinity) animation.cancel();
    else animation.finish();
  }
}

afterEach(() => vi.restoreAllMocks());

test('the list has the components with closed values', () => {
  expect(Object.keys(values).length).toBeGreaterThan(35);
  expect(new Set(values['Button']?.['variant'])).toEqual(
    new Set(['primary', 'secondary', 'quiet', 'danger', 'link']),
  );
  expect(values['Heading']?.['level']).toEqual([1, 2, 3, 4, 5, 6]);
});

describe.each([
  ['paper', 'light'],
  ['transit', 'dark'],
])('%s %s', (name, scheme) => {
  test.each(Object.entries(values))('%s draws each value', async (component, properties) => {
    await page.viewport(1000, 700);
    setLook(name, scheme);
    for (const [property, all] of Object.entries(properties)) {
      for (const value of all) {
        const screen = await render(draw(component, { [property]: value }));
        settle();
        const html = new XMLSerializer().serializeToString(document.body);
        expect(html, `${property}=${String(value)}`).not.toMatch(/="[^"]*\b(?:undefined|NaN)\b/);
        await expectNoFaults();
        await screen.unmount();
      }
    }
  });
});

test.each(Object.entries(values))(
  '%s has its normal look with a value that does not exist',
  async (component, properties) => {
    setLook('paper', 'light');
    // The mouse can still be where a different test left it, and an element below it has its hover color.
    document.documentElement.style.pointerEvents = 'none';
    onTestFinished(() => {
      document.documentElement.style.pointerEvents = '';
    });
    // React can say something about a wrong attribute.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (const property of Object.keys(properties)) {
      const screen = await render(draw(component, { [property]: undefined }));
      if (component === 'Workspace') await afterPictures(4);
      settle();
      const normal = look();
      await screen.unmount();
      const wrong = await render(draw(component, { [property]: 'wrong' }));
      if (component === 'Workspace') await afterPictures(4);
      settle();
      expect(look(), property).toEqual(normal);
      await wrong.unmount();
    }
  },
);
