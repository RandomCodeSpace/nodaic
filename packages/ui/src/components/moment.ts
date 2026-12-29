/** A moment. A text is in ISO form, for example `2026-03-02T09:14:00Z`. */
export type Moment = Date | number | string;

/** The time in milliseconds, or `NaN` for a text that is no date. */
export function timeOf(moment: Moment): number {
  return new Date(moment).getTime();
}
