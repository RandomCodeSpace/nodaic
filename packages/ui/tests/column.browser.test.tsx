// The parts of a narrow column: a page with its head, counts that filter, and choices in columns.
import { useRef, useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  IconButton,
  Pane,
  PanePage,
  Rows,
  SearchIcon,
} from '../src/index.ts';
import './column.css';
import { expectNoFaults, setLook } from './setup.ts';

const nothing = (): void => undefined;
const button = (name: string) => page.getByRole('button', { name, exact: true });
const boxOf = (selector: string): DOMRect => {
  const element = document.querySelector(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element.getBoundingClientRect();
};

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(700, 700);
});
afterEach(() => {
  document.documentElement.removeAttribute('dir');
});

/** The page takes the place of its opener, or stands beside it. */
function Column({ stays = false }: { stays?: boolean }): ReactElement {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const own = (
    <Button ref={opener} onClick={() => setOpen(true)}>
      All agents
    </Button>
  );
  return (
    <Pane label="Work" className="column-pane">
      {open && !stays ? null : own}
      {open ? (
        <PanePage
          title="Agents"
          opener={stays ? undefined : opener}
          onBack={() => setOpen(false)}
          tools={
            <IconButton label="Search" size="small">
              <SearchIcon />
            </IconButton>
          }
        >
          <p>The content</p>
        </PanePage>
      ) : null}
    </Pane>
  );
}
const pageWith = (content: ReactElement): ReactElement => (
  <Pane label="Work" className="column-pane">
    <PanePage title="Agents" onBack={nothing}>
      {content}
    </PanePage>
  </Pane>
);
const pageBody = (): Element | null => document.querySelector('.nd-pane-body');

describe('a page in a column', () => {
  test.each([false, true])('takes the focus, and gives it back to its opener (stays: %s)', async (stays) => {
    await render(<Column stays={stays} />);
    await userEvent.click(button('All agents'));
    await expect.element(button('Back')).toHaveFocus();
    await expect.element(page.getByRole('region', { name: 'Agents' })).toBeVisible();
    await expect.element(page.getByRole('heading', { name: 'Agents', level: 2 })).toBeVisible();
    await expectNoFaults();
    await userEvent.keyboard('{Enter}');
    await expect.element(button('All agents')).toHaveFocus();
  });

  test('a focus outside of the page stays there', async () => {
    const screen = await render(
      <>
        <Button>Outside</Button>
        <PanePage title="Agents" onBack={nothing}>
          Text
        </PanePage>
      </>,
    );
    await userEvent.click(button('Outside'));
    await screen.rerender(<Button>Outside</Button>);
    await expect.element(button('Outside')).toHaveFocus();
  });

  test('its head is 44 px high and stays, while a list below it scrolls and draws only what is near', async () => {
    await render(
      <Pane label="Work" className="column-pane">
        <PanePage title="Agents" onBack={nothing}>
          <Rows
            label="Agents"
            rows={Array.from({ length: 500 }, (_, at) => ({ id: String(at), title: `Agent ${String(at)}` }))}
          />
        </PanePage>
      </Pane>,
    );
    expect(boxOf('.nd-pane-head').height).toBe(44);
    const { top } = boxOf('.nd-pane-head');
    expect(document.querySelectorAll('.nd-items-row').length).toBeLessThan(60);
    expect(boxOf('.nd-items').bottom).toBeLessThanOrEqual(boxOf('.nd-side-pane').bottom);
    document.querySelector('.nd-items')?.scrollTo(0, 2000);
    await expect.poll(() => document.querySelector('.nd-pane-head')?.hasAttribute('data-edge')).toBe(true);
    expect(boxOf('.nd-pane-head').top).toBe(top);
  });

  test('a long text without a control is a stop of the Tab key, so that the keys scroll it', async () => {
    const screen = await render(pageWith(<p>{'A long text. '.repeat(400)}</p>));
    await expect.poll(() => pageBody()?.getAttribute('tabindex')).toBe('0');
    await screen.rerender(pageWith(<p>Short</p>));
    await expect.poll(() => pageBody()?.hasAttribute('tabindex')).toBe(false);
  });
});
