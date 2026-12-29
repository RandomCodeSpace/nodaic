import type { ReactElement } from 'react';

/** The icon of Nodaic in the colors of the page. `public/icon.svg` has the same form. */
export default function Mark(): ReactElement {
  return (
    <svg viewBox="0 0 32 32" width="24" height="24" fill="currentColor" aria-hidden="true">
      <path d="M2 18V8a6 6 0 0 1 6-6h16a6 6 0 0 1 3.476 1.11L17.192 13.394A7 7 0 0 0 6.072 18z" />
      <path d="M2 20h4.072A7 7 0 0 0 12 25.928V30H8a6 6 0 0 1-6-6z" />
      <path d="M14 30v-4.072a7 7 0 0 0 4.606-11.12L28.89 4.524A6 6 0 0 1 30 8v16a6 6 0 0 1-6 6z" />
      <circle cx="13" cy="19" r="5" fill="var(--nd-accent)" />
    </svg>
  );
}
