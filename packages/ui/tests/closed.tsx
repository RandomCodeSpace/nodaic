import { cloneElement, type ReactElement } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { setLook } from './setup.ts';

// CSS that an application, a reset or a different library can bring. Nothing of it may change the design.
const attacks: Record<string, string> = {
  elements: `
    button, a, input, select, textarea, label, table, th, td, tr, thead, tbody, caption, ul, ol, li, dl, dt, dd, p,
    h1, h2, h3, h4, h5, h6, details, summary, fieldset, legend, dialog, nav, section, article, header, footer, main,
    aside, figure, figcaption, blockquote, code, pre, kbd, mark, small, strong, em, b, i, span, div, svg, img, hr,
    output, progress, meter, time, path, circle {
      color: rgb(255, 0, 0) !important; background: rgb(0, 255, 0) !important; border: 7px dashed rgb(255, 0, 255) !important;
      border-radius: 33px !important; padding: 21px !important; font: italic 900 31px/3 serif !important;
      letter-spacing: 9px !important; text-transform: uppercase !important; text-decoration: line-through !important;
      box-shadow: 0 0 9px 9px rgb(255, 0, 0) !important; fill: rgb(255, 0, 0) !important; stroke: rgb(0, 255, 0) !important;
      text-shadow: 3px 3px rgb(255, 0, 0) !important; list-style: square !important;
    }`,
  // The components are in this element.
  around: `
    .attack {
      color: rgb(255, 0, 0); font: italic 900 31px/3 serif; letter-spacing: 9px; word-spacing: 9px;
      text-transform: uppercase; text-shadow: 3px 3px rgb(255, 0, 0); list-style: square; cursor: crosshair;
      font-variant: small-caps; text-indent: 40px;
    }`,
};

const values = [
  'color',
  'background-color',
  'background-image',
  'border-top-width',
  'border-top-style',
  'border-top-color',
  'border-left-width',
  'border-top-left-radius',
  'box-shadow',
  'font-family',
  'font-size',
  'font-style',
  'font-weight',
  'font-variant-caps',
  'line-height',
  'letter-spacing',
  'word-spacing',
  'text-transform',
  'text-decoration-line',
  'text-shadow',
  'text-indent',
  'padding-top',
  'padding-left',
  'fill',
  'stroke',
  'list-style-type',
  'cursor',
];

/** A part of a sentence takes the color and the size from the text around it. So it must be in a text of Nodaic. */
const inText =
  '.nd-link, .nd-code, .nd-kbd, .nd-highlight, .nd-file-link, .nd-text, .nd-time, .nd-icon, .nd-cell-state, .nd-cell-path';

/** The design of all elements that belong to a component. */
function design(root: Element): Map<Element, string[]> {
  // A color in the middle of its movement is no design. An endless movement, such as a spinner, has no end.
  for (const animation of document.getAnimations())
    if (animation.effect?.getTiming().iterations !== Infinity) animation.finish();
  const result = new Map<Element, string[]>();
  for (const element of root.querySelectorAll('*')) {
    if (!element.closest('[class^="nd-"], [class*=" nd-"]')) continue;
    // What the application gives has the design of the application, for example in a node of a graph. A hidden text has
    // no design.
    if (element.closest('[data-own-content], .nd-hidden') || element.parentElement?.closest('[data-own]'))
      continue;
    const style = getComputedStyle(element);
    result.set(
      element,
      values.map((name) => style.getPropertyValue(name)),
    );
  }
  return result;
}

/**
 * Tests that an application can change only the layout of these components. Each package gives its own parts. `ready`
 * waits for a part that loads its code later.
 */
export function testClosed(
  parts: Partial<Record<string, ReactElement>>,
  ready: (root: Element) => Promise<void> = async () => undefined,
): void {
  // The mouse can still be where a different test left it, and an element below it has its hover color.
  beforeAll(() => {
    document.documentElement.style.pointerEvents = 'none';
  });
  afterEach(() => document.querySelector('#attack')?.remove());

  describe.each([
    ['paper', 'light'],
    ['transit', 'dark'],
  ] as const)('%s', (look, scheme) => {
    beforeEach(async () => {
      await page.viewport(1200, 900);
      setLook(look, scheme);
    });

    test.each(Object.keys(attacks))('CSS cannot change the design: %s', async (attack) => {
      const faults = new Map<string, Set<string>>();
      for (const part of Object.values(parts)) {
        let screen = await render(<div className="attack-place">{part}</div>);
        if (screen.container.firstElementChild?.firstElementChild?.matches(inText)) {
          await screen.unmount();
          screen = await render(
            <div className="attack-place">
              <div className="nd-card nd">{part}</div>
            </div>,
          );
        }
        await ready(screen.container);
        const before = design(screen.container);
        const sheet = document.createElement('style');
        sheet.id = 'attack';
        sheet.textContent = attacks[attack] ?? '';
        document.head.append(sheet);
        screen.container.firstElementChild?.classList.add('attack');
        const after = design(screen.container);
        sheet.remove();
        for (const [element, old] of before) {
          const now = after.get(element) ?? [];
          for (const [index, value] of old.entries()) {
            const name = values[index] ?? '';
            // Only a drawing has a fill and a stroke.
            if (now[index] === value || (/fill|stroke/.test(name) && !(element instanceof SVGElement)))
              continue;
            // The address of a gradient is only in its attribute, and no CSS of ours can know it.
            if (name === 'fill' && element.closest('[fill^="url("]')) continue;
            const where = `${nameOf(element)} in ${nameOf(element.parentElement)}`;
            faults.set(where, (faults.get(where) ?? new Set()).add(name));
          }
        }
        await screen.unmount();
      }
      expect([...faults].map(([where, names]) => `${where}: ${[...names].join(' ')}`).join('\n')).toBe('');
    });

    test('a style, a color and HTML have no effect in JavaScript', async () => {
      const faults: string[] = [];
      const wrong = {
        style: { color: 'red' },
        color: 'red',
        dangerouslySetInnerHTML: { __html: '<b id="bad">x</b>' },
      };
      for (const [name, part] of Object.entries(parts)) {
        if (!part) continue;
        const screen = await render(cloneElement(part, wrong));
        const root = screen.container.firstElementChild;
        if (
          root?.getAttribute('style')?.includes('red') ||
          root?.hasAttribute('color') ||
          document.querySelector('#bad')
        )
          faults.push(name);
        await screen.unmount();
      }
      expect(faults).toEqual([]);
    });
  });
}

function nameOf(element: Element | null): string {
  return `${element?.tagName.toLowerCase() ?? ''}.${element?.getAttribute('class') ?? ''}`;
}
