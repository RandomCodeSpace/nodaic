import { useState, type ReactElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button, Link, Menu, MenuItem, MenuSubmenu, Reader, Row, Segmented } from '@nodaic/ui';
import { parts as uiParts } from '../../ui/tests/parts.tsx';
import { mount, movement, names as popups, open } from '../../ui/tests/popups.tsx';
import { Message } from '../src/index.ts';
import { parts as chatParts } from './parts.tsx';
import { setLook } from './setup.ts';

const formOf = (element: Element | null, pseudo?: string): string =>
  getComputedStyle(element ?? document.body, pseudo).getPropertyValue('corner-top-left-shape');
const isRound = (form: string): boolean => /^(?:|round|superellipse\(1\))$/.test(form);
const isSeen = (color: string): boolean => !/^rgba\(.*, 0\)$|\/ 0\)$|^transparent$/.test(color);

/** A ground, a border, a shadow or a line around it */
function paints(element: Element): boolean {
  const style = getComputedStyle(element);
  const hasBorder = ['top', 'right', 'bottom', 'left'].some(
    (side) =>
      Number.parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0 &&
      isSeen(style.getPropertyValue(`border-${side}-color`)),
  );
  return (
    hasBorder ||
    isSeen(style.backgroundColor) ||
    style.backgroundImage !== 'none' ||
    style.boxShadow !== 'none' ||
    style.outlineStyle !== 'none'
  );
}

const cuts = (element: Element): boolean =>
  getComputedStyle(element).overflowX !== 'visible' || element.matches('img, video, canvas, iframe');

/** What has the form of a corner. A field cuts its text itself, and not each browser says it. */
const draws = (element: Element): boolean =>
  paints(element) || cuts(element) || element.matches('input, textarea');

/**
 * What draws something with a corner of the look, and has a normal corner. A radius of the look is for its own form, so such
 * a corner looks too round.
 */
const lost = (): string[] => {
  const probe = document.createElement('div');
  document.body.append(probe);
  const sizes = ['xs', 's', 'm', 'l', 'xl', 'table', 'bubble', 'window'].map(
    (size) => `var(--nd-radius-${size})`,
  );
  // The last one is a row of a menu: `popup.css`.
  const radii = new Set(
    [...sizes, 'calc(var(--nd-radius-l) - 0.25rem)'].map((size) => {
      probe.style.borderRadius = size;
      return getComputedStyle(probe).borderTopLeftRadius;
    }),
  );
  probe.remove();
  radii.delete('0px');
  return [...document.body.querySelectorAll('.nd')]
    .filter((element) => {
      if (!element.checkVisibility() || !isRound(formOf(element))) return false;
      // A quiet button cuts its content, but the content never comes to a corner.
      const isCut = cuts(element) && !element.matches("input, textarea, [data-variant='quiet']");
      return (paints(element) || isCut) && radii.has(getComputedStyle(element).borderTopLeftRadius);
    })
    .map(({ className }) => className);
};

function Plan(): ReactElement {
  const [control, setControl] = useState<Element | null>(null);
  return (
    <>
      <Button variant="quiet" onClick={(event) => setControl(event.currentTarget)}>
        Open the plan
      </Button>
      <Reader open={control !== null} anchor={control} title="Plan" onOpenChange={() => setControl(null)}>
        Text
      </Reader>
    </>
  );
}

// A ground that goes away shows for a moment longer than its corner.
afterEach(() => movement(''));
beforeEach(async () => {
  movement('0s');
  setLook('paper', 'light');
  await page.viewport(1200, 900);
});

// WHY: a browser draws a corner with a form of its own as a path, also for a part that draws nothing. In a long
// conversation of an application, the forms that nobody saw were 12 of the 78 ms of the paint in a scroll (Chromium without a
// graphics card). If this test fails, a part has a form at rest and draws nothing there. See `scripts/corners.ts`.
describe.runIf(CSS.supports('corner-shape', 'squircle'))('the form of a corner', () => {
  const names = new Set(['BackProvider', 'Translation']);
  const all: [string, ReactNode][] = Object.entries({ ...uiParts, ...chatParts }).filter(
    ([name]) => !names.has(name),
  );

  test.each(all)('costs no time where nobody sees it: %s', async (_, part) => {
    await render(<div>{part}</div>);
    const idle = [...document.body.querySelectorAll('.nd')].filter(
      (element) =>
        !isRound(formOf(element)) &&
        getComputedStyle(element).borderTopLeftRadius !== '0px' &&
        // A quiet button cuts its content, but the content never comes to a corner. The few in a field have a form.
        (!draws(element) ||
          (element.matches("[data-variant='quiet']:not(.nd-frame *)") &&
            !isSeen(getComputedStyle(element).backgroundColor))),
    );
    expect(idle.map(({ className }) => className)).toEqual([]);
  });

  test('comes with the pointer, the focus and the choice', async () => {
    await render(
      <>
        <Button variant="quiet">Copy</Button>
        <Segmented
          label="Size"
          defaultValue="a"
          options={[
            { value: 'a', label: 'One' },
            { value: 'b', label: 'Two' },
          ]}
        />
      </>,
    );
    await userEvent.hover(document.body, { position: { x: 600, y: 500 } });
    const button = page.getByRole('button', { name: 'Copy' });
    expect(isRound(formOf(button.element()))).toBe(true);
    await button.hover();
    expect(isRound(formOf(button.element()))).toBe(false);
    await userEvent.hover(document.body, { position: { x: 600, y: 500 } });
    await userEvent.tab();
    await expect.element(button).toHaveFocus();
    expect(isRound(formOf(button.element()))).toBe(false);
    const segments = [...document.querySelectorAll('.nd-segment')].map((each) => isRound(formOf(each)));
    expect(segments).toEqual([false, true]);
  });

  test('comes with the light of a jump', async () => {
    await render(
      <>
        <Message id="message" from="assistant">
          Text
        </Message>
        <Row id="row">Row</Row>
      </>,
    );
    for (const element of document.querySelectorAll('.nd-message, .nd-row')) {
      expect(isRound(formOf(element))).toBe(true);
      element.setAttribute('data-nd-flash', 'still');
      expect(isRound(formOf(element, '::after'))).toBe(false);
    }
  });

  // WHY: the build sees each file alone. If the radius of a part comes from one file, and its ground from a different one, it
  // cannot know that the corner needs its form. Then write `corner-shape: var(--nd-corner)` beside the ground.
  test.each(all)('is there where somebody sees it, also with the focus: %s', async (_, part) => {
    const screen = await render(<div>{part}</div>);
    expect(lost()).toEqual([]);
    for (const control of screen.container.querySelectorAll<HTMLElement>('button, a, input, [tabindex]')) {
      control.focus({ focusVisible: true });
      expect(lost()).toEqual([]);
    }
  });

  test.each(popups.flatMap((name) => [1200, 390].map((width) => [name, width] as const)))(
    'is there in an open part: %s, %i px',
    async (name, width) => {
      await page.viewport(width, 800);
      await mount(name, {});
      await open(name);
      expect(lost()).toEqual([]);
    },
  );

  test.each([1200, 390])(
    'is there in a menu with a submenu, and on a control above the shade: %i px',
    async (width) => {
      await page.viewport(width, 800);
      const screen = await render(
        <>
          <Menu trigger={<Button variant="quiet">More</Button>}>
            <MenuItem>Copy</MenuItem>
            <MenuSubmenu label="Move to">
              <MenuItem>Inbox</MenuItem>
            </MenuSubmenu>
          </Menu>
          <Plan />
        </>,
      );
      await screen.getByRole('button', { name: 'More' }).click();
      await expect.element(page.getByRole('menuitem', { name: 'Copy' })).toBeVisible();
      expect(lost()).toEqual([]);
      await page.getByRole('menuitem', { name: 'Move to' }).click();
      await expect.element(page.getByRole('menuitem', { name: 'Inbox' })).toBeVisible();
      expect(lost()).toEqual([]);
      await userEvent.keyboard('{Escape}{Escape}');
      await expect.poll(() => document.querySelector('[role="menu"]')).toBeNull();
      await screen.getByRole('button', { name: 'Open the plan' }).click();
      await expect.element(page.getByRole('dialog', { name: 'Plan' })).toBeVisible();
      if (width === 1200) expect(document.querySelector('[data-nd-lifted="quiet"]')).not.toBeNull();
      expect(lost()).toEqual([]);
    },
  );

  test('a link has a corner only with the focus, so a long name that is cut keeps all of its line', async () => {
    await render(<Link href="#a">A long name</Link>);
    const link = page.getByRole('link').element();
    expect(getComputedStyle(link).borderTopLeftRadius).toBe('0px');
    await userEvent.tab();
    expect(getComputedStyle(link).borderTopLeftRadius).not.toBe('0px');
    expect(isRound(formOf(link))).toBe(false);
  });
});
