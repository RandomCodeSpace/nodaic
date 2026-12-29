import { DateRangePicker } from '@nodaic/dates';
import type { ReactElement } from 'react';

export default function Period(): ReactElement {
  return (
    <DateRangePicker label="Period of the report" defaultValue={{ start: '2026-12-01', end: '2026-12-31' }} />
  );
}
