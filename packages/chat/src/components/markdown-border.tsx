'use client';

import { Link } from '@nodaic/ui';
import type { ReactElement, ReactNode } from 'react';
import { Border } from './border.tsx';
import { useMarkdownWords } from './markdown-words.tsx';

/** A rule of the application can have a fault. Then only this block or this line says so. */
export function MarkdownBorder({
  of,
  isBlock = false,
  inButton = false,
  children,
}: {
  of: readonly unknown[];
  isBlock?: boolean;
  /** Nothing in it is a button. */
  inButton?: boolean;
  children: ReactNode;
}): ReactElement {
  const { notShown, tryAgain } = useMarkdownWords();
  return (
    <Border
      of={of}
      renderFault={(again) => {
        const words = (
          <>
            <span className="nd-markdown-detail nd">{notShown}</span>
            {inButton ? null : (
              <>
                {' '}
                <Link onClick={again}>{tryAgain}</Link>
              </>
            )}
          </>
        );
        return isBlock ? <p>{words}</p> : words;
      }}
    >
      {children}
    </Border>
  );
}
