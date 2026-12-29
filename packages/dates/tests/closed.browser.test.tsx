import { useEffect, useState } from 'react';
import { expect, test } from 'vitest';
import { render } from 'vitest-browser-react';
import { PortalContext } from '../../ui/src/components/portal-context.ts';
import { testClosed } from '../../ui/tests/closed.tsx';
import {
  Calendar,
  DatesTranslation,
  DatePicker,
  TimeInput,
  DateRangePicker,
  defaultShortcuts,
} from '../src/index.ts';
import { parts, today } from './examples.tsx';
import './setup.ts';

function Open({ range }: { range: boolean }) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    host?.querySelector<HTMLElement>('.nd-date-button')?.click();
  }, [host]);
  return (
    <div ref={setHost}>
      <PortalContext.Provider value={host}>
        {range ? (
          <DateRangePicker
            today={today}
            shortcuts={defaultShortcuts}
            label="Days"
            defaultValue={{ start: '2026-12-21', end: today }}
          />
        ) : (
          <DatePicker today={today} aria-label="Day" />
        )}
      </PortalContext.Provider>
    </div>
  );
}
test.each([false, true])('the attack includes the open calendar, range %s', async (range) => {
  const { container } = await render(<Open range={range} />);
  expect(container.querySelector('.nd-date-popup .nd-day-button')).not.toBeNull();
});
testClosed({
  ...parts,
  DatesTranslation: (
    <DatesTranslation words={{}}>
      <Calendar today={today} />
    </DatesTranslation>
  ),
  DatePicker: <DatePicker aria-label="Day" />,
  TimeInput: <TimeInput aria-label="Time" />,
  single: <Open range={false} />,
  range: <Open range />,
});
