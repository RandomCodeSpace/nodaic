import { DateRangePicker, type DateRange } from '@nodaic/dates';
import { useState, type ReactElement } from 'react';

export default function Export(): ReactElement {
  const [range, setRange] = useState<DateRange | null>({ start: '2026-01-01', end: '2026-12-31' });
  const tooLong = range !== null && Date.parse(range.end) - Date.parse(range.start) > 90 * 86_400_000;
  return (
    <DateRangePicker
      label="Period of the export"
      hint="At most 90 days."
      error={tooLong ? 'Select a shorter period.' : undefined}
      value={range}
      onValueChange={setRange}
    />
  );
}
