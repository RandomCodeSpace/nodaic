import { useEffect, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { Spinner } from './spinner.tsx';

/** A mark for a shorter time would only flash. */
const lateness = 300;

/** Shows at the pressed control that its large view loads. The control stays in use: a second press asks again. */
export function WaitMark({ of: find }: { of: () => HTMLElement | null | undefined }): ReactElement | null {
  const [control, setControl] = useState<HTMLElement>();
  const [start] = useState(() => find);
  useEffect(() => {
    const timer = setTimeout(() => setControl(start() ?? undefined), lateness);
    return () => clearTimeout(timer);
  }, [start]);
  const isButton = control?.matches('.nd-button') === true;
  useEffect(() => {
    if (!control) return undefined;
    // With both, a button looks as with `busy`: the point stands over its words.
    const names = isButton ? ['aria-busy', 'data-disabled'] : ['aria-busy'];
    for (const name of names) control.setAttribute(name, 'true');
    return () => {
      for (const name of names) control.removeAttribute(name);
    };
  }, [control, isButton]);
  if (!control) return null;
  return createPortal(
    isButton ? (
      <Spinner className="nd-button-busy nd" />
    ) : (
      <span className="nd-prose-image-wait nd">
        <Spinner />
      </span>
    ),
    control,
  );
}
