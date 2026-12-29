import { DateRangePicker, defaultShortcuts, lastDays } from '@nodaic/dates';
import type { ReactElement } from 'react';

const shortcuts = [...defaultShortcuts, lastDays(90, 'Last quarter year')];

export default function Usage(): ReactElement {
  return <DateRangePicker label="Usage of build minutes" shortcuts={shortcuts} />;
}
