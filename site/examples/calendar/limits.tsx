import { Calendar } from '@nodaic/dates';
import type { ReactElement } from 'react';

function weekend(day: string): boolean {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return weekday === 0 || weekday === 6;
}

export default function Working(): ReactElement {
  return (
    <Calendar
      aria-label="Day of the maintenance"
      defaultValue="2027-01-05"
      min="2027-01-04"
      max="2027-01-29"
      unavailable={weekend}
    />
  );
}
