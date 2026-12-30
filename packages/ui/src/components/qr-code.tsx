'use client';

import { useMemo, type ForwardedRef, type ReactElement } from 'react';
import { encode } from 'uqr';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface QrCodeProps<Value extends string = string, Label extends string = string> extends Omit<
  NativeProps<'div'>,
  'children' | 'aria-label' | 'role'
> {
  /** What a phone reads, for example an address. */
  value: Name<Value>;
  /** What the code is for, for example "Open this page on your phone". A screen reader reads it. */
  label: Name<Label>;
  /** 160, 224 or 320 pixels. A longer value needs a larger code: at most about 180, 450 or 1,000 letters. */
  size?: 'small' | 'medium' | 'large';
}

/**
 * The largest version for each size. A version has 4 squares more on each side than the one before it. So a square is
 * never smaller than 2.5 pixels, and the camera of a phone can read it from a screen.
 */
const largest = { small: 9, medium: 16, large: 25 } as const;

/** The standard asks for 4 empty squares around the code. */
const quiet = 4;

/** Each line of dark squares is one part of the path. */
function draw(value: string, maxVersion: number): { path: string; size: number } | undefined {
  try {
    // The level M repairs 15% of the code. If a higher level fits in the same size, the code gets it.
    const { data, size } = encode(value, { ecc: 'M', boostEcc: true, maxVersion, border: quiet });
    let path = '';
    for (const [y, row] of data.entries())
      for (let x = 0; x < size; x += 1) {
        if (!row[x]) continue;
        const start = x;
        while (row[x + 1]) x += 1;
        path += `M${String(start)} ${String(y)}h${String(x + 1 - start)}v1H${String(start)}z`;
      }
    return { path, size };
  } catch {
    // The value is too long for this size.
    return undefined;
  }
}

/** A code that the camera of a phone reads. It is dark on light in each look and scheme, because many cameras need that. */
export const QrCode = withRef(function QrCode<Value extends string, Label extends string>(
  { value, label, size = 'medium', className, ...rest }: QrCodeProps<Value, Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useWords();
  const width = oneOf(size, ['small', 'medium', 'large'] as const, 'medium');
  const code = useMemo(() => draw(value, largest[width]), [value, width]);
  return (
    <div {...rest} ref={ref} className={cx('nd-qr-code', className)} data-size={width}>
      {code ? (
        <svg
          className="nd-part nd"
          viewBox={`0 0 ${String(code.size)} ${String(code.size)}`}
          role="img"
          aria-label={label}
        >
          {/* A printer leaves out the background of a page, but not this. */}
          <rect className="nd-qr-light nd" width="100%" height="100%" />
          <path className="nd-qr-dark nd" d={code.path} />
        </svg>
      ) : (
        <p className="nd-qr-fault nd">{words.qrTooLong}</p>
      )}
    </div>
  );
});
