import { createRef } from 'react';
import { expect, test } from 'vitest';
import { render } from 'vitest-browser-react';
import * as icons from '../src/components/icons.tsx';
import { CircleCheckIcon } from '../src/index.ts';
import './setup.ts';

test.each(['300', '400'])('each drawing in the font of %s has ink and takes one em', async (weight) => {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) throw new Error('No canvas');
  context.font = `${weight} 16px "Nodaic Icons"`;
  const screen = await render(
    <div>
      {Object.entries(icons).map(([name, Icon]) => (
        <Icon key={name} title={name} />
      ))}
    </div>,
  );
  const marks = screen.container.querySelectorAll('.nd-icon');
  expect(marks).toHaveLength(Object.keys(icons).length);
  for (const mark of marks) {
    const metrics = context.measureText(mark.getAttribute('data-icon') ?? '');
    expect(metrics.width, mark.getAttribute('title') ?? '').toBeCloseTo(16);
    expect(metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent).toBeGreaterThan(0);
  }
});

test('a glyph takes one square and adds nothing to the selected text', async () => {
  const ref = createRef<HTMLSpanElement>();
  const screen = await render(
    <strong dir="rtl">
      One
      <CircleCheckIcon ref={ref} />
      Two
    </strong>,
  );
  const icon = ref.current;
  if (!icon) throw new Error('No icon');
  const style = getComputedStyle(icon, '::before');
  expect(style.fontFamily).toContain('Nodaic Icons');
  expect(style.fontWeight).toBe('300');
  expect(style.lineHeight).toBe('16px');
  expect(style.content).not.toBe('none');
  const { width, height } = icon.getBoundingClientRect();
  expect([width, height]).toEqual([16, 16]);
  expect(screen.container.textContent).toBe('OneTwo');
  const selection = window.getSelection();
  selection?.selectAllChildren(screen.container);
  expect(selection?.toString()).toBe('OneTwo');
  selection?.removeAllRanges();
});
