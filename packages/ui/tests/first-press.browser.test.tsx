import { startTransition, useState, type ReactElement } from 'react';
import { beforeEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  CommandPalette,
  ContextMenu,
  HoverCard,
  Menu,
  MenuItem,
  Popover,
  SharedMenu,
  Tooltip,
  useMenu,
} from '../src/index.ts';
import { setLook } from './setup.ts';

// React runs an effect some time after the button is in the page. A person can press it before that.

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(900, 700);
});

const nothing = (): void => undefined;

function Shared(): ReactElement {
  const link = useMenu();
  return (
    <>
      <Button data-first="" {...link.button('a')}>
        More
      </Button>
      <SharedMenu menu={link}>{() => <MenuItem>Copy</MenuItem>}</SharedMenu>
    </>
  );
}

const press = (part: Element): boolean =>
  part.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));
const over = (part: Element): void => {
  for (const type of ['pointerover', 'pointermove'])
    part.dispatchEvent(
      new PointerEvent(type, { bubbles: true, pointerType: 'mouse', clientX: 20, clientY: 20 }),
    );
};

const parts: [string, ReactElement, (part: Element) => void, string][] = [
  [
    'Menu',
    <Menu key="" trigger={<Button data-first="">Actions</Button>}>
      <MenuItem>Copy</MenuItem>
    </Menu>,
    press,
    '[role=menu]',
  ],
  ['SharedMenu', <Shared key="" />, press, '[role=menu]'],
  [
    'ContextMenu',
    <ContextMenu key="" trigger={<p data-first="">Area</p>}>
      <MenuItem>Copy</MenuItem>
    </ContextMenu>,
    (part) => part.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })),
    '[role=menu]',
  ],
  [
    'Popover',
    <Popover key="" title="Text" trigger={<Button data-first="">Open</Button>}>
      Words
    </Popover>,
    press,
    '.nd-popover',
  ],
  [
    'Popover, by the pointer',
    <Popover key="" title="Text" openOnHover trigger={<Button data-first="">Open</Button>}>
      Words
    </Popover>,
    over,
    '.nd-popover',
  ],
  [
    'Tooltip',
    <Tooltip key="" text="More words">
      <Button data-first="">Save</Button>
    </Tooltip>,
    over,
    '[role=tooltip]',
  ],
  [
    'HoverCard',
    <HoverCard key="" href="#a" preview="Words" data-first="">
      Page
    </HoverCard>,
    over,
    '.nd-hover-card',
  ],
  [
    'CommandPalette',
    <CommandPalette
      key=""
      data-first=""
      label="Commands"
      options={[{ id: 'a', label: 'Save', run: nothing }]}
    />,
    () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })),
    '[role=dialog]',
  ],
];

function Later({ children }: { children: ReactElement }): ReactElement {
  const [shown, setShown] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => startTransition(() => setShown(true))}>
        Load
      </button>
      {shown ? children : null}
    </div>
  );
}

test.each(parts)('%s hears the first press directly after it comes', async (_, part, act, selector) => {
  const screen = await render(<Later>{part}</Later>);
  let done = false;
  // It runs after the change of the page, and before the effects of a transition.
  const watch = new MutationObserver(() => {
    const first = document.querySelector('[data-first]');
    if (!first || done) return;
    done = true;
    act(first);
  });
  watch.observe(document.body, { childList: true, subtree: true });
  await screen.getByRole('button', { name: 'Load' }).click();
  await expect.poll(() => done).toBe(true);
  watch.disconnect();
  await expect.poll(() => document.querySelector(selector), { timeout: 3000 }).not.toBeNull();
});
