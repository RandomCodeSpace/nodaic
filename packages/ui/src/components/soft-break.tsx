import type { ReactElement } from 'react';

/**
 * A place where a line can break, for example after a "/" in a path. TRAP: Chromium uses a `<wbr>` also where the text must
 * stay on one line, and then the words lie over the next line. This one follows `white-space`. A copy and a screen reader
 * have nothing of it.
 */
export function SoftBreak(): ReactElement {
  return <span className="nd-break nd" />;
}
