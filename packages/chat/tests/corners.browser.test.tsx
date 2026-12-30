import type { ReactNode } from 'react';
import { beforeEach, describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button, Row, Segmented } from '@nodaic/ui';
import { parts as uiParts } from '../../ui/tests/parts.tsx';
import { Message } from '../src/index.ts';
import { parts as chatParts } from './parts.tsx';
import { setLook } from './setup.ts';

const formOf = (element: Element | null, pseudo?: string): string =>
  getComputedStyle(element ?? document.body, pseudo).getPropertyValue('corner-top-left-shape');
const isRound = (form: string): boolean => /^(?:|round|superellipse\(1\))$/.test(form);
const isSeen = (color: string): boolean => !/^rgba\(.*, 0\)$|\/ 0\)$|^transparent$/.test(color);

/** What has the form of a corner: a ground, a border, a shadow, a line around it, or a cut. */
function draws(element: Element): boolean {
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
    style.outlineStyle !== 'none' ||
    style.overflowX !== 'visible' ||
    // A field cuts its text itself, and not each browser says it.
    element.matches('img, video, canvas, iframe, input, textarea')
  );
}

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1200, 900);
});

// WHY: a browser draws a corner with a form of its own as a path, also for a part that draws nothing. In a long
// conversation of an application, the forms that nobody saw were 12 of the 78 ms of the paint in a scroll (Chromium without a
// graphics card). If this test
// fails, a part has a form at rest and draws nothing there. See `scripts/corners.ts`.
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
});
