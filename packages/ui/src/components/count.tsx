import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import type { Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface CountProps extends NativeProps<'span'> {
  /** At 0, nothing shows. */
  count?: number;
  /** A higher number shows as this number and a plus sign. */
  max?: number;
  /** A dot without a number. */
  dot?: boolean;
  /** What the mark means, for a screen reader, for example "3 new messages". */
  label: string;
  tone?: Tone;
}

/** A number or a dot on an icon or a button. Without children, it stands alone. */
export const Count = withRef(function Count(
  { count, max = 99, dot = false, label, tone = 'danger', className, children, ...rest }: CountProps,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const shown = dot ? count !== 0 : count !== undefined && count > 0;
  return (
    <span {...rest} ref={ref} className={cx('nd-count', className)} data-on={children ? true : undefined}>
      {children}
      {shown ? (
        <>
          <span className="nd-count-mark" data-tone={tone} data-dot={dot || undefined} aria-hidden="true">
            {dot || count === undefined ? null : count > max ? `${String(max)}+` : count}
          </span>
          <span className="nd-hidden">{label}</span>
        </>
      ) : null}
    </span>
  );
});
