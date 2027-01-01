import type { ReactElement, ReactNode } from 'react';
import { given } from './given.ts';
import { Explained } from './info-tip.tsx';

/** The ids of the name and of the text of a window, from the id of the window. */
export const titleOf = (id: string): string => `${id}title`;
export const textOf = (id: string): string => `${id}text`;

interface WordsProps {
  /** The id of the window. */
  of: string;
  /** With the class that all parts have. */
  className: string;
  children: ReactNode;
}

/** The visible name of a window or a popover. */
export function WindowTitle({
  of,
  info,
  className,
  children,
}: WordsProps & {
  /** What the name means, in the tip of a small "i" after it. */
  info?: ReactNode;
}): ReactElement {
  const id = titleOf(of);
  if (!given(info))
    return (
      <h2 id={id} className={className}>
        {children}
      </h2>
    );
  return (
    <h2 aria-labelledby={id} className={className}>
      <Explained id={id} info={info}>
        {children}
      </Explained>
    </h2>
  );
}

/** One or two sentences below the name. */
export function WindowText({ of, className, children }: WordsProps): ReactElement {
  return (
    <p id={textOf(of)} className={className}>
      {children}
    </p>
  );
}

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
