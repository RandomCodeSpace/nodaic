import type { ReactNode } from 'react';

/** The head of a window or a popover: its title, and something small at the end of the line, before the close button. */
export function WindowHead({ title, aside }: { title: ReactNode; aside: ReactNode }): ReactNode {
  if (!title || aside === undefined || aside === null || aside === false || aside === '') return title;
  return (
    <div className="nd-window-head nd">
      {title}
      <div className="nd-window-aside nd">{aside}</div>
    </div>
  );
}
