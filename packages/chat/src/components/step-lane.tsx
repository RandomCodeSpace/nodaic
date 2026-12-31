'use client';

import { toneOrNone, useLayoutEffect } from '@nodaic/ui/internal';
import { useRef, type ReactElement, type ReactNode, type RefObject } from 'react';
import { given } from './step-content.ts';
import type { Tone } from '@nodaic/ui';

/** The time that the lanes of a list show. */
export interface StepScale {
  /** From the start of the first step until now, or until the end of the last step, in milliseconds. */
  length: number;
}

/** The line above the rows of a list with a scale. */
export interface StepHead {
  /** What the list has, for example "12 steps". */
  text: ReactNode;
  /** What did not work, for example "2 failed". It stands after the text, in the color of a failure. */
  failed?: ReactNode;
  /** The start of the scale, for example "14:01". */
  from?: ReactNode;
  /** The end of the scale, for example "now". */
  to?: ReactNode;
  /** The complete time, for example "11m". */
  total?: ReactNode;
}

const stateTones: Partial<Record<string, Tone>> = {
  running: 'work',
  waiting: 'attention',
  failed: 'danger',
};

/** Server HTML has no `style` attribute, so a script sets the numbers. The CSS makes the places from them. */
function useNumbers(element: RefObject<HTMLElement | null>, name: string, value: number | undefined): void {
  useLayoutEffect(() => {
    const style = element.current?.style;
    if (value === undefined) style?.removeProperty(name);
    else style?.setProperty(name, String(value));
  }, [element, name, value]);
}

/** The width of a lane in pixels, as in the CSS. */
const laneWidth = 176;

/**
 * One variable on the list moves all bars, so no row draws again. The browser then looks at each element of the list, so a
 * change of less than half a pixel does not go to the page: in a turn of ten minutes, this is each second one of a clock.
 */
export function useScale(list: RefObject<HTMLElement | null>, scale: StepScale | undefined): void {
  // Without a length, a number divided by it has no place.
  const length = scale && Math.max(1, scale.length || 0);
  useLayoutEffect(() => {
    const style = list.current?.style;
    if (length === undefined) {
      style?.removeProperty(lengthName);
      return;
    }
    const old = Number(style?.getPropertyValue(lengthName));
    if (Math.abs(length - old) * laneWidth * 2 >= old) style?.setProperty(lengthName, String(length));
  }, [list, length]);
}
const lengthName = '--nd-lane-length';

/** When a step was at work, as a bar in its row. A screen reader has the state and the time as words. */
export function StepLane({
  at,
  took,
  state,
  tone,
  alone,
}: {
  at: number | undefined;
  took: number | undefined;
  state: string;
  tone: Tone | undefined;
  /** No time comes after it, so it keeps the place of one. */
  alone: boolean;
}): ReactElement {
  const lane = useRef<HTMLSpanElement>(null);
  const goesOn = state === 'running' || state === 'waiting';
  useNumbers(lane, '--nd-lane-at', at);
  // Without this number, the bar goes to the end of the scale.
  useNumbers(lane, '--nd-lane-took', took ?? (goesOn ? undefined : 0));
  return (
    <span
      ref={lane}
      className="nd-lane nd"
      data-tone={toneOrNone(tone) ?? stateTones[state]}
      data-alone={alone ? '' : undefined}
      data-form={state === 'running' || state === 'failed' ? state : undefined}
    />
  );
}

/** The parts of the head. The list gives the element around them. */
export function headParts({ text, failed, from, to, total }: StepHead): ReactElement {
  return (
    <>
      {/* The spaces are for a screen reader: without them, it reads two parts as one word. */}
      <span className="nd-lane-text nd">
        {text}
        {given(failed) ? (
          <>
            , <span className="nd-lane-failed nd">{failed}</span>
          </>
        ) : null}
      </span>{' '}
      <span className="nd-lane-from nd">{from}</span> <span className="nd-lane-to nd">{to}</span>{' '}
      <span className="nd-lane-total nd">{total}</span>
    </>
  );
}
