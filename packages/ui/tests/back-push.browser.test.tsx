// A popup closes and takes its entry out of the history. The application goes to a new page while this move is on its way.
import { useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, server } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { BackProvider, Button, Menu, MenuItem, useBackButton } from '../src/index.ts';
import { wait } from './popups.tsx';
import './setup.ts';

const start = location.href;
const push = (href: string): void => history.pushState({ router: 2 }, '', href);
const link = (href: string): void => {
  location.hash = href;
};

type Go = (href: string) => void;
interface Way {
  href: string;
  go: Go;
  time: number;
}

/** In the same moment as the closing, or a short time after it */
const later = ({ href, go, time }: Way): void => {
  if (time < 0) go(href);
  else setTimeout(() => go(href), time);
};

function WithMenu(way: Way): ReactElement {
  return (
    <BackProvider always>
      <Menu trigger={<Button>Open</Button>}>
        <MenuItem onClick={() => later(way)}>Next page</MenuItem>
      </Menu>
    </BackProvider>
  );
}

/** Without a `BackProvider` */
function WithPart(way: Way): ReactElement {
  const [shown, setShown] = useState(false);
  useBackButton(shown, () => setShown(false));
  if (!shown) return <Button onClick={() => setShown(true)}>Open</Button>;
  return (
    <Button
      role="menuitem"
      onClick={() => {
        setShown(false);
        later(way);
      }}
    >
      Next page
    </Button>
  );
}

/** The browser has it on the window itself. */
const own = Object.getOwnPropertyDescriptor(window, 'navigation');
const heard = vi.fn<(event: Event) => void>();
beforeEach(async () => {
  await page.viewport(390, 700);
  history.pushState({ router: 1 }, '');
  heard.mockClear();
  window.addEventListener('popstate', heard);
  window.addEventListener('hashchange', heard);
});
afterEach(() => {
  window.removeEventListener('popstate', heard);
  window.removeEventListener('hashchange', heard);
  if (own) Object.defineProperty(window, 'navigation', own);
  // The next test starts at this address also after a fault.
  if (location.href !== start) history.pushState(null, '', start);
});

describe.each([
  ['a menu', WithMenu],
  ['a part with `useBackButton`', WithPart],
])('%s that closes', (_, Part) => {
  // Each Chromium that can show our styles has `navigation`. Safari and Firefox got it later.
  describe.each(server.browser === 'chromium' ? ['with'] : ['with', 'without'])('%s `navigation`', (has) => {
    test.each<[string, string, Go, number, number]>([
      ['in the same moment', '?next', push, -1, 0],
      ['after 0 ms', '?next', push, 0, 0],
      ['after 5 ms', '?next', push, 5, 0],
      ['after 30 ms', '?next', push, 30, 0],
      ['with a part of the address, after 0 ms', '#next', push, 0, 0],
      ['with a part of the address, after 5 ms', '#next', push, 5, 0],
      // The router hears this one from the browser: one `hashchange`, and one `popstate` in most browsers.
      ['with a link, after 0 ms', '#next', link, 0, 1],
      ['with a link, after 5 ms', '#next', link, 5, 1],
    ])('keeps a new page: %s', async (__, href, go, time, hashes) => {
      if (has === 'without')
        Object.defineProperty(window, 'navigation', { value: undefined, configurable: true });
      expect(window.navigation !== undefined).toBe(has === 'with');
      await render(<Part href={href} go={go} time={time} />);
      await page.getByRole('button', { name: 'Open' }).click();
      await page.getByRole('menuitem', { name: 'Next page' }).click();
      await wait(500);
      expect(location.href).toBe(new URL(href, start).href);
      expect(history.state).toEqual(go === push ? { router: 2 } : null);
      const types = heard.mock.calls.map(([{ type }]) => type);
      expect(types.filter((type) => type === 'hashchange')).toHaveLength(hashes);
      if (hashes === 0) expect(types).toEqual([]);

      history.back();
      await wait(300);
      expect(location.href).toBe(start);
      expect(history.state).toMatchObject({ router: 1 });
      expect(heard).toHaveBeenCalled();
    });
  });
});
