import './setup.ts';
import type { ReactElement } from 'react';
import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Card, Row, StateIcon, TerminalIcon, type Tone } from '../src/index.ts';

const tones: readonly Tone[] = ['work', 'success', 'danger', 'attention', 'neutral'];
const icons = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.nd-state-icon')];
const point = (icon: Element | undefined): CSSStyleDeclaration => {
  if (!icon) throw new Error('No icon with a state');
  return getComputedStyle(icon, '::after');
};
const first = (text: string): string => /^(?:rgba?|color)\([^)]*\)/.exec(text)?.[0] ?? '';
/** The colors of the point, of the row and of the surface, from the front. */
const colors = (icon: Element | undefined): string[] => {
  const { backgroundImage, backgroundColor } = point(icon);
  const [front = '', over = ''] = backgroundImage.split('linear-gradient(').slice(1);
  return [first(front), first(over), backgroundColor];
};

function Agent({ name, chosen = false }: { name: string; chosen?: boolean }): ReactElement {
  return (
    <Row
      onClick={() => undefined}
      chosen={chosen}
      mark={<StateIcon icon={<TerminalIcon />} tone="success" />}
    >
      {name}
    </Row>
  );
}

function groundOf(icon: Element | undefined): string {
  const row = icon?.closest('.nd-row');
  return row ? getComputedStyle(row).backgroundColor : '';
}

describe('an icon with a state', () => {
  test('has its point at the lower corner, 4 px outside, for each size of the icon', async () => {
    await render(
      <>
        {['14px', '16px', '20px'].map((size) => (
          <StateIcon key={size} icon={<svg width={size} height={size} viewBox="0 0 1 1" />} tone="work" />
        ))}
      </>,
    );
    expect(icons().map((icon) => icon.getBoundingClientRect().width)).toEqual([14, 16, 20]);
    for (const icon of icons()) {
      const { width, height, paddingTop, insetBlockEnd, insetInlineEnd, borderRadius } = point(icon);
      // 8 px, and 2 px around it in the color of the ground
      expect([width, height, paddingTop, insetBlockEnd, insetInlineEnd, borderRadius]).toEqual([
        '12px',
        '12px',
        '2px',
        '-6px',
        '-6px',
        '50%',
      ]);
    }
  });

  test('has one color for each state, stands still, and is not a layer', async () => {
    await render(
      <>
        {tones.map((tone) => (
          <StateIcon key={tone} icon={<TerminalIcon />} tone={tone} />
        ))}
      </>,
    );
    expect(new Set(icons().map((icon) => colors(icon)[0])).size).toBe(tones.length);
    expect(document.getAnimations()).toEqual([]);
    for (const icon of icons())
      for (const style of [getComputedStyle(icon), point(icon)])
        expect([style.opacity, style.overflow, style.maskImage, style.transform, style.filter]).toEqual([
          '1',
          'visible',
          'none',
          'none',
          'none',
        ]);
  });

  test('has the ground of its row around the point: at rest, below the pointer, chosen and on a card', async () => {
    await render(
      <>
        <Agent name="One" />
        <Agent name="Two" chosen />
        <Card title="Agents">
          <Agent name="Three" />
        </Card>
      </>,
    );
    // The pointer lies where the last test left it.
    if (matchMedia('(hover: hover)').matches)
      await userEvent.hover(document.documentElement, {
        position: { x: innerWidth - 2, y: innerHeight - 2 },
      });
    const [rest, chosen, card] = icons();
    expect(colors(rest)[1]).toBe('rgba(0, 0, 0, 0)');
    expect(colors(chosen)[1]).toBe(groundOf(chosen));
    const around = document.querySelector('.nd-card');
    expect(colors(card)[2]).toBe(around ? getComputedStyle(around).backgroundColor : '');
    if (!matchMedia('(hover: hover)').matches) return;
    await userEvent.hover(page.getByRole('button', { name: 'One' }));
    await expect.poll(() => groundOf(rest)).not.toBe('rgba(0, 0, 0, 0)');
    expect(colors(rest)[1]).toBe(groundOf(rest));
  });

  test('says its state only with a label', async () => {
    await render(
      <>
        <StateIcon icon={<TerminalIcon />} tone="danger" label="Failed" />
        <StateIcon icon={<TerminalIcon />} tone="danger" />
      </>,
    );
    await expect.element(page.getByRole('img', { name: 'Failed' })).toBeInTheDocument();
    expect(icons()[1]?.getAttribute('aria-hidden')).toBe('true');
  });
});
