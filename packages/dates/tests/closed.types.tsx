import {
  Calendar,
  DatePicker,
  DateRangePicker,
  TimeInput,
  isIsoDate,
  type DateRange,
  type IsoDate,
  type Time,
} from '../src/index.ts';

const day: IsoDate = '2026-12-31';
const range: DateRange = { start: day, end: day };
const time: Time = '23:59';
<Calendar value={day} />;
<DatePicker aria-label="Date" min={day} defaultValue={day} />;
<DateRangePicker label="Days" value={range} />;
<TimeInput aria-label="Time" value={time} min="00:00" />;
const input: unknown = day;
if (isIsoDate(input)) <DatePicker aria-label="Date" value={input} />;
// @ts-expect-error A date needs a four digit year first.
<Calendar value="31.12.2026" />;
// @ts-expect-error Single digits need a zero.
<DatePicker aria-label="Date" defaultValue="2026-1-5" />;
// @ts-expect-error A month cannot be 13.
<Calendar today="2026-13-01" />;
// @ts-expect-error The same rule applies to the limits.
<DatePicker aria-label="Date" min="2026-1-05" />;
// @ts-expect-error The end must be an ISO date.
<DateRangePicker label="Days" value={{ start: day, end: 'tomorrow' }} />;
// @ts-expect-error A range needs a visible name.
<DateRangePicker value={range} />;
// @ts-expect-error A null label gives no name.
<DateRangePicker label={null} />;
// @ts-expect-error Invalid hour.
<TimeInput aria-label="Time" value="24:00" />;
// @ts-expect-error Invalid minutes.
<TimeInput aria-label="Time" max="12:60" />;
// @ts-expect-error A controlled calendar has no default.
<Calendar value={day} defaultValue={day} />;
// @ts-expect-error A controlled picker has no default.
<DatePicker aria-label="Date" value={null} defaultValue={day} />;
// @ts-expect-error A controlled range has no default.
<DateRangePicker label="Days" value={range} defaultValue={range} />;
// @ts-expect-error A controlled time has no default.
<TimeInput aria-label="Time" value={time} defaultValue={time} />;
