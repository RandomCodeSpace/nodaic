// A message field without a field for a text: only the line of the application.
import { Button, Spacer, Stack, Text } from '@nodaic/ui';
import { beforeEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Composer, type ComposerLive } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

const press = vi.fn<(what: string) => void>();
const bar = (
  <Stack direction="row" gap="xs">
    <Button onClick={() => press('copy')}>Copy</Button>
    <Spacer />
    <Button onClick={() => press('restore')}>Restore</Button>
    <Button type="submit" variant="primary">
      Start
    </Button>
  </Stack>
);
const words = <Text>This conversation takes no messages.</Text>;
const works: ComposerLive = { state: 'Working', time: '3m' };
const box = (selector: string): DOMRect => {
  const element = document.querySelector(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element.getBoundingClientRect();
};
const place = (name: string): DOMRect => page.getByRole('button', { name }).element().getBoundingClientRect();

beforeEach(async () => {
  press.mockClear();
  setLook('paper', 'light');
  await page.viewport(900, 600);
});

test.each([900, 390])('its line has the complete width and one height, %i px', async (width) => {
  await page.viewport(width, 600);
  const screen = await render(<Composer field={false} bar={bar} />);
  const line = matchMedia('(pointer: coarse)').matches ? 56 : 44;
  const inPlace = (): void => {
    const form = box('.nd-composer');
    expect(place('Copy').left - form.left).toBeLessThan(10);
    expect(form.right - place('Start').right).toBeLessThan(10);
    expect(form.bottom - place('Start').bottom).toBeCloseTo(6, 0);
  };
  expect(box('.nd-composer').height).toBe(line);
  inPlace();
  await expect.element(page.getByRole('textbox')).not.toBeInTheDocument();
  await expectNoFaults();
  for (const inline of [false, true])
    for (const live of [undefined, works])
      for (const above of [undefined, words]) {
        const props = { inline, live, above };
        await screen.rerender(<Composer field={false} bar={bar} {...props} />);
        inPlace();
        if (live) expect(box('.nd-live').width).toBe(box('.nd-composer').width);
        if (above) expect(box('.nd-composer-above').bottom).toBeLessThanOrEqual(place('Copy').top);
        if (live || above) expect(box('.nd-composer').height).toBeGreaterThan(line + 20);
        else expect(box('.nd-composer').height).toBe(line);
      }
  await expectNoFaults();
});

test('its buttons work at once, and it is no question', async () => {
  const send = vi.fn<(text: string) => void>();
  const screen = await render(
    <Composer field={false} bar={bar} above={words} defaultValue="My draft" maxLength={3} onSend={send} />,
  );
  for (const name of ['Copy', 'Restore', 'Start'])
    page
      .getByRole('button', { name })
      .element()
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
  expect(press.mock.calls).toEqual([['copy'], ['restore']]);
  expect(send.mock.calls).toEqual([['']]);
  expect(document.querySelector('.nd-composer [role=group]')).toBeNull();
  await expect.element(page.getByText('This question is new.', { exact: false })).not.toBeInTheDocument();
  // The draft is there again with the field.
  await screen.rerender(<Composer defaultValue="" onSend={send} />);
  await expect.element(page.getByRole('textbox')).toHaveValue('My draft');
});
