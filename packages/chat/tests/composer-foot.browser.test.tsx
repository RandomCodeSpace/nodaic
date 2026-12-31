// The message field in the foot of a panel that has the full width.
import { Button, Pane, PaneFoot } from '@nodaic/ui';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Composer } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

const label = 'Message';
const send = (): undefined => undefined;
const Foot = ({
  field,
  note = '36 files not committed',
}: {
  field: ReactElement;
  note?: string;
}): ReactElement => (
  <Pane label="Changes">
    <PaneFoot fills note={note} start={field}>
      <Button>Send 1 comment</Button>
      <Button variant="primary">Publish…</Button>
    </PaneFoot>
  </Pane>
);
const box = (selector: string): DOMRect => {
  const element = document.querySelector(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element.getBoundingClientRect();
};
const publish = (): DOMRect =>
  page.getByRole('button', { name: 'Publish…' }).element().getBoundingClientRect();
const noteIsCut = (): boolean => {
  const note = document.querySelector('.nd-pane-note');
  return !note || note.scrollWidth > note.clientWidth;
};

beforeEach(() => setLook('paper', 'light'));
afterEach(async () => {
  document.documentElement.removeAttribute('dir');
  await page.viewport(1024, 768);
});

describe('a message field in the foot of a panel', () => {
  // The widths of the content beside a sidebar, in a window of 1280, 1440 and 1920 px.
  test.each([1232, 1120, 1600])('is one line of 44 px and takes the free room of %i px', async (width) => {
    await page.viewport(width, 700);
    const screen = await render(<Foot field={<Composer inline label={label} onSend={send} />} />);
    const own = box('.nd-composer');
    expect(own.height).toBe(44);
    expect(box('.nd-pane-foot').height).toBe(61);
    expect(own.left - box('.nd-pane-foot').left).toBe(12);
    expect(box('.nd-pane-note').left - own.right).toBeCloseTo(12, 0);
    expect(noteIsCut()).toBe(false);
    const { width: button, top } = publish();
    expect(top + 16).toBeCloseTo(own.top + 22, 0);
    // The text has four lines: the buttons stay at the last one, and keep their width.
    await screen.rerender(
      <Foot
        field={
          <Composer inline label={label} onSend={send} value={'one\ntwo\nthree\nfour'} onValueChange={send} />
        }
      />,
    );
    await expect.poll(() => box('.nd-composer').height).toBeGreaterThan(80);
    const high = box('.nd-composer');
    expect(high.width).toBeCloseTo(own.width, 0);
    expect(publish().width).toBe(button);
    expect(publish().bottom).toBeCloseTo(high.bottom - 6, 0);
    expect(noteIsCut()).toBe(false);
    await expectNoFaults();
  });

  test('keeps the buttons at its last line while an answer runs, and with a question', async () => {
    await page.viewport(1120, 700);
    const live = { state: 'Thinking', time: '15s' };
    const screen = await render(
      <Foot field={<Composer inline label={label} onSend={send} live={live} running onStop={send} />} />,
    );
    const { width, bottom } = box('.nd-composer');
    const right = publish();
    expect(right.bottom).toBeCloseTo(bottom - 6, 0);
    const ask = {
      id: 'folder',
      question: <p>May the agent write to the folder &quot;public&quot;?</p>,
      no: <Button>Deny</Button>,
      yes: <Button type="submit">Allow once</Button>,
    };
    await screen.rerender(
      <Foot field={<Composer inline label={label} onSend={send} live={live} ask={ask} />} />,
    );
    await expect.poll(() => box('.nd-composer').height).toBeGreaterThan(80);
    expect(box('.nd-composer').width).toBeCloseTo(width, 0);
    // The foot grows up, so its last line stays.
    expect(box('.nd-composer').bottom - publish().bottom).toBeCloseTo(bottom - right.bottom, 0);
    expect([publish().left, publish().width]).toEqual([right.left, right.width]);
    await expectNoFaults();
  });

  test('the note gives way before the field has less than 31rem', async () => {
    const sizes: [number, number][] = [];
    for (const width of [1000, 800, 700, 620]) {
      await page.viewport(width, 700);
      const screen = await render(<Foot field={<Composer inline label={label} onSend={send} />} />);
      sizes.push([Math.round(box('.nd-composer').width), Math.round(box('.nd-pane-note').width)]);
      expect(box('.nd-composer').height).toBe(44);
      expect(box('.nd-pane-foot').height).toBe(61);
      expect(publish().right).toBeCloseTo(width - 12, 0);
      await screen.unmount();
    }
    const [wide, small, narrow, least] = sizes;
    expect(wide?.[0]).toBeGreaterThan(496);
    expect(wide?.[1]).toBeGreaterThan(120);
    expect(small?.[0]).toBe(496);
    expect(small?.[1]).toBeLessThan(120);
    expect(narrow?.[1]).toBe(0);
    expect(least?.[1]).toBe(0);
    expect(narrow?.[0]).toBeGreaterThan(400);
  });

  test('a long note leaves the field the room for one line while an answer runs', async () => {
    await page.viewport(1000, 700);
    const live = { state: 'Thinking', time: '15s' };
    await render(
      <Foot
        note={'36 Dateien sind noch nicht gespeichert, und niemand sonst sieht sie '.repeat(2)}
        field={<Composer inline label={label} onSend={send} live={live} running onStop={send} />}
      />,
    );
    expect(box('.nd-composer').width).toBe(496);
    expect(box('.nd-composer').height).toBe(44);
  });

  test('has a line of its own in a narrow column', async () => {
    await page.viewport(390, 700);
    await render(<Foot field={<Composer inline label={label} onSend={send} />} />);
    expect(box('.nd-composer').width).toBeGreaterThan(350);
    expect(publish().top).toBeGreaterThan(box('.nd-composer').bottom);
    // The note stands beside the buttons there.
    expect(box('.nd-pane-note').top).toBeGreaterThan(box('.nd-composer').bottom);
    expect(box('.nd-pane-note').width).toBeGreaterThan(80);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
  });
});
