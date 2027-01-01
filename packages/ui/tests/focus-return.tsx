import * as React from 'react';
import { StrictMode, type ReactElement, type ReactNode } from 'react';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { tabStops } from '../src/components/tab-stops.ts';

const { Activity }: Partial<typeof React> = { ...React };
export const canHide = Activity !== undefined;

/** What is in it can be hidden and show again. */
export function Kept({ hidden = false, children }: { hidden?: boolean; children: ReactNode }): ReactElement {
  if (!Activity) throw new Error('No Activity');
  return (
    <StrictMode>
      <Activity mode={hidden ? 'hidden' : 'visible'}>{children}</Activity>
    </StrictMode>
  );
}

const pictures = async (count: number): Promise<void> => {
  for (let at = 0; at < count; at += 1) await new Promise(requestAnimationFrame);
};

const beside = (): HTMLElement | undefined =>
  [...document.querySelectorAll('button')].find(({ textContent }) => textContent === 'Beside the part');

/** What a person does in the part before it is hidden. */
type Use = () => Promise<void>;

/**
 * Hides each part and shows it again, as an application that keeps its last pages. Gives the names of the ones that take the
 * focus then: from nowhere after the person was in the part, or from a button beside it.
 */
export async function takers(
  parts: Partial<Record<string, ReactElement>>,
  uses: Partial<Record<string, Use>> = {},
): Promise<string[]> {
  const found: string[] = [];
  for (const [name, part] of Object.entries(parts)) {
    if (!part) continue;
    const kept = (hidden: boolean): ReactElement => (
      <>
        <button type="button">Beside the part</button>
        <div data-kept="">
          <Kept hidden={hidden}>{part}</Kept>
        </div>
      </>
    );
    const screen = await render(kept(false));
    await pictures(2);
    const place = document.querySelector('[data-kept]');
    if (uses[name]) await uses[name]();
    else if (place && !place.contains(document.activeElement)) tabStops(place, () => true)[0]?.focus();
    for (const from of ['nowhere', 'beside']) {
      await screen.rerender(kept(true));
      await pictures(3);
      if (from === 'beside') beside()?.focus();
      const before = document.activeElement;
      await screen.rerender(kept(false));
      await pictures(3);
      if (document.activeElement !== before) found.push(`${name}, from ${from}`);
    }
    await screen.unmount();
  }
  return found;
}

/** Before the first press of a person, some parts take no focus at all. */
export async function pressOnce(): Promise<void> {
  const screen = await render(<button type="button">Start</button>);
  await userEvent.click(page.getByRole('button', { name: 'Start' }));
  await screen.unmount();
}
