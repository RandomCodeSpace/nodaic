import type { ReactElement } from 'react';

/** The width of the largest bar. The smallest one is still a part that a person can see. */
const bar = 44;
const least = 3;
/** A file with more lines has the largest bar too. Else one file of 20,000 lines would make all others look the same. */
const many = 2000;

export interface ChangedBarProps {
  added: number;
  removed: number;
  /** The most lines that one file of the list has */
  largest: number;
}

/** The changed lines of a file as one drawing: added first, then removed. It has no hooks. */
export function ChangedBar({ added, removed, largest }: ChangedBarProps): ReactElement {
  const lines = added + removed;
  const share = Math.min(1, lines / Math.min(many, Math.max(1, largest)));
  const width = lines === 0 ? 0 : Math.max(least, Math.round(bar * Math.sqrt(share)));
  let green = Math.round((width * added) / (lines || 1));
  // One line that is away in 2,000 new ones is still something that a person must see.
  if (added > 0 && removed > 0) green = Math.min(width - 1, Math.max(1, green));
  return (
    <svg
      className="nd-changed-bar nd"
      aria-hidden="true"
      focusable="false"
      width={`${String(bar / 16)}rem`}
      height="0.5rem"
      viewBox={`0 0 ${String(bar)} 8`}
    >
      {green > 0 ? (
        <path className="nd-changed-part nd" data-side="added" d={`M0 0H${String(green)}V8H0z`} />
      ) : null}
      {width > green ? (
        <path
          className="nd-changed-part nd"
          data-side="removed"
          d={`M${String(green)} 0H${String(width)}V8H${String(green)}z`}
        />
      ) : null}
    </svg>
  );
}
