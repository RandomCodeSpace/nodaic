import { useEffect, useState } from 'react';
import { beforeAll, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { PortalContext } from '../../ui/src/components/portal-context.ts';
import { testClosed } from '../../ui/tests/closed.tsx';
import { Menu, MenuItem } from '@nodaic/ui';
import { DataTable, TableTranslation } from '../src/index.ts';
import { parts, base } from './examples.tsx';
import './setup.ts';

// Keep the actual portal inside the part that testClosed inspects.
function Open({ button }: { button: string }) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!host) return;
    host.querySelector<HTMLElement>('.nd-data-open')?.click();
    Array.from(host.querySelectorAll('button'))
      .find((b) => b.textContent === button || b.getAttribute('aria-label') === button)
      ?.click();
  }, [host, button]);
  return (
    <div ref={setHost}>
      <PortalContext.Provider value={host}>
        <DataTable
          {...base}
          detail={() => 'Details'}
          actions={() => [{ label: 'Delete', onSelect: () => undefined }]}
          defaultPageSize={3}
        />
      </PortalContext.Provider>
    </div>
  );
}
// The code of an open menu loads later. After this, a press opens a menu at once.
beforeAll(async () => {
  const screen = await render(
    <Menu defaultOpen trigger={<button type="button">Menu</button>}>
      <MenuItem>First</MenuItem>
    </Menu>,
  );
  await vi.waitFor(() => {
    if (!document.querySelector('.nd-menu-item')) throw new Error('No menu');
  });
  await screen.unmount();
});

const panels = ['Columns', 'Filters', 'Actions for Ada'];
test.each(panels)('the attack includes %s', async (button) => {
  const { container } = await render(<Open button={button} />);
  expect(container.querySelector('.nd-data-detail')).not.toBeNull();
  expect(container.querySelector('.nd-data-float, .nd-data-menu')).not.toBeNull();
});
testClosed({
  ...parts,
  DataTable: <DataTable {...base} />,
  TableTranslation: (
    <TableTranslation words={{}}>
      <DataTable {...base} />
    </TableTranslation>
  ),
  ...Object.fromEntries(panels.map((button) => [button, <Open key={button} button={button} />])),
});
