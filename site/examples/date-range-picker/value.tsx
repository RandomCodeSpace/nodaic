import { DateRangePicker, type DateRange } from '@nodaic/dates';
import { Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

function days({ start, end }: DateRange): number {
  return (Date.parse(end) - Date.parse(start)) / 86_400_000 + 1;
}

export default function Holiday(): ReactElement {
  const [range, setRange] = useState<DateRange | null>({ start: '2027-02-08', end: '2027-02-12' });
  return (
    <>
      <DateRangePicker label="Holiday" value={range} onValueChange={setRange} />
      <Text>{range ? `${String(days(range))} days` : 'No days'}</Text>
    </>
  );
}
