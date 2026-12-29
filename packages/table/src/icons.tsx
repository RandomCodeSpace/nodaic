import type { ReactElement } from 'react';

function icon(d: string): () => ReactElement {
  return function Icon(): ReactElement {
    return (
      <svg
        viewBox="0 0 16 16"
        width="16"
        height="16"
        aria-hidden="true"
        focusable="false"
        className="nd-icon nd"
      >
        <path d={d} />
      </svg>
    );
  };
}

export const MoreIcon = icon(
  'M3 8a.5.5 0 1 0 1 0a.5.5 0 1 0-1 0M7.5 8a.5.5 0 1 0 1 0a.5.5 0 1 0-1 0M12 8a.5.5 0 1 0 1 0a.5.5 0 1 0-1 0',
);
export const UpIcon = icon('M8 12.5v-9M4.5 7L8 3.5 11.5 7');
export const DownIcon = icon('M8 3.5v9M4.5 9L8 12.5 11.5 9');
