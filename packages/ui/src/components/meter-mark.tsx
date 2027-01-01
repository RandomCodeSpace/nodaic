import type { ReactElement } from 'react';
import type { Tone } from './tone.ts';

interface MeterMarkProps {
  /** Its place on the bar, from 0 to 1. */
  place: number;
  text?: string | undefined;
  tone?: Tone | undefined;
}

/** A line across a bar, with its word below it. Around it must be an element with a position. */
export function MeterMark({ place, text, tone }: MeterMarkProps): ReactElement {
  return (
    <span className="nd-meter-mark nd" aria-hidden="true">
      {/* The width is an SVG attribute. A strict content policy blocks a style attribute, but not this. */}
      <svg
        className="nd-part nd"
        aria-hidden="true"
        focusable="false"
        width={`${String(Math.min(1, Math.max(0, place)) * 100)}%`}
      />
      <span className="nd-meter-pin nd" data-tone={tone}>
        {text ? (
          <span
            className="nd-meter-tip nd"
            data-end={place < 0.2 ? 'start' : place > 0.8 ? 'end' : undefined}
          >
            {text}
          </span>
        ) : null}
      </span>
    </span>
  );
}
