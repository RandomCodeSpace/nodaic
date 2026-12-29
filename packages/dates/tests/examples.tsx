import { Field } from '@nodaic/ui';
import type { ReactElement } from 'react';
import { Calendar, DatePicker, DateRangePicker, TimeInput, defaultShortcuts } from '../src/index.ts';

export const today = '2026-12-29';

/** The states of the controls. Each one runs through axe and the content policy. */
export const parts: Record<string, ReactElement> = {
  Calendar: (
    <Calendar
      defaultValue="2026-12-16"
      min="2026-12-05"
      unavailable={(day) => day.endsWith('5')}
      today={today}
    />
  ),
  'Calendar without a value': <Calendar />,
  DatePicker: (
    <Field label="Day" hint="A working day">
      <DatePicker name="day" defaultValue={today} locale="de" />
    </Field>
  ),
  DateRangePicker: (
    <DateRangePicker
      label="Days"
      hint="At most one month"
      defaultValue={{ start: '2026-12-01', end: today }}
      shortcuts={defaultShortcuts}
      today={today}
    />
  ),
  'DateRangePicker with an error': <DateRangePicker label="Days" error="Select the days." />,
  TimeInput: (
    <Field label="Time">
      <TimeInput defaultValue="16:30" step={15} />
    </Field>
  ),
};
