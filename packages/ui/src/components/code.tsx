import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import { SoftBreak } from './soft-break.tsx';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface CodeProps extends NativeProps<'code'> {
  /** Without a ground and with small letters, for a value that stands alone, for example the path below a name. */
  plain?: boolean | undefined;
}

/** A name or a value of a program, in a line of text. */
export const Code = withRef(function Code(
  { plain = false, className, children, ...rest }: CodeProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  return (
    <code {...rest} ref={ref} className={cx('nd-code', className)} data-plain={plain ? '' : undefined}>
      {typeof children === 'string' && children.includes('/') ? atSlashes(children) : children}
    </code>
  );
});

/** A long path breaks after a slash, and not in the middle of a name. */
function atSlashes(text: string): ReactNode[] {
  let at = 0;
  return text.split(/(?<=\/)(?=[^/])/).flatMap((part) => {
    const start = at;
    at += part.length;
    // The place of a part in the text is its name.
    return start === 0 ? [part] : [<SoftBreak key={start} />, part];
  });
}
