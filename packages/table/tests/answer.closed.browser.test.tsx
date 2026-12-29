import { useEffect, useState, type ReactElement } from 'react';
import { expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { PortalContext } from '../../ui/src/components/portal-context.ts';
import { testClosed } from '../../ui/tests/closed.tsx';
import { AnswerTable } from '../src/answer/index.ts';
import { PathCell, StateCell } from '../src/cells.ts';
import { heads, many, runColumns, runs } from './answer-examples.tsx';
import './answer-setup.ts';

/** The menu is in the part that the test looks at. */
function Open({ column }: { column: string }): ReactElement {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    host?.querySelector<HTMLElement>(`[aria-label="Sort and filter: ${column}"]`)?.click();
  }, [host, column]);
  return (
    <div ref={setHost}>
      <PortalContext.Provider value={host}>
        <AnswerTable caption="Files" columns={heads} rows={many(8)} />
      </PortalContext.Provider>
    </div>
  );
}

test.each(['File', 'Size', 'Result'])('the attack includes the menu of %s', async (column) => {
  const { container } = await render(<Open column={column} />);
  await expect.poll(() => container.querySelector('.nd-answer-menu')).not.toBeNull();
  await userEvent.keyboard('{Escape}');
});

testClosed({
  AnswerTable: <AnswerTable caption="Files" columns={heads} rows={many(5)} />,
  'many rows': <AnswerTable caption="Files" columns={heads} rows={many(120)} />,
  fields: (
    <AnswerTable
      caption="Runs"
      columns={runColumns}
      rows={runs}
      rowKey="id"
      current="b"
      onCurrentChange={() => undefined}
    />
  ),
  StateCell: <StateCell state="failed">Failed</StateCell>,
  PathCell: <PathCell path="src/lib/total.ts" />,
  'menu of texts': <Open column="File" />,
  'menu of numbers': <Open column="Size" />,
  'menu of choices': <Open column="Result" />,
});
