'use client';

import { useMemo, useRef, type ForwardedRef, type ReactElement } from 'react';
import { encode } from 'uqr';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useScreenWidth } from './whole-pixels.ts';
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
  /**
   * 160, 224 or 320 pixels. A longer value needs a larger code: at most about 180, 450 or 1,000 letters.
   *
   * `fill` is as wide as its place, for a very long value and a photo of the screen: at most 4,296 capital letters and
   * numbers, or about 2,950 other letters. In a place that is too narrow, a text says so.
   */
  size?: 'small' | 'medium' | 'large' | 'fill';
}

/**
 * The largest version for each size. A version has 4 squares more on each side than the one before it. So a square is
 * never smaller than 2.5 pixels, and the camera of a phone can read it from a screen.
 */
const largest = { small: 9, medium: 16, large: 25, fill: 40 } as const;

/** A smaller square of `fill`, in pixels of CSS, is lost in a photo of a complete screen. The page of `QrCode` has the reason. */
const least = 2;

/** The standard asks for 4 empty squares around the code. */
const quiet = 4;

/** Each line of dark squares is one part of the path. */
function draw(value: string, width: keyof typeof largest): { path: string; size: number } | undefined {
  try {
    // The level M repairs 15% of the code, and L repairs 7%. With `fill`, larger squares help more than a repair. If a
    // higher level fits in the same number of squares, the code gets it.
    const { data, size } = encode(value, {
      ecc: width === 'fill' ? 'L' : 'M',
      boostEcc: true,
      maxVersion: largest[width],
      border: quiet,
    });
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

/** The part of the drawing that the place shows. With `fill`, each square has a whole number of pixels of the screen. */
interface View {
  /** Where it starts. It is below zero, because the quiet zone gets the rest. */
  start: number;
  side: number;
  /** The width in pixels of CSS. */
  width?: number;
}

function viewOf(size: number, screen: ReturnType<typeof useScreenWidth>): View | undefined {
  if (!screen) return { start: 0, side: size };
  const { pixels, ratio } = screen;
  const square = Math.floor(pixels / size);
  if (square < least * ratio) return undefined;
  const before = Math.floor((pixels - square * size) / 2);
  return { start: -before / square, side: pixels / square, width: pixels / ratio };
}

/** A code that the camera of a phone reads. It is dark on light in each look and scheme, because many cameras need that. */
export const QrCode = withRef(function QrCode<Value extends string, Label extends string>(
  { value, label, size = 'medium', className, ...rest }: QrCodeProps<Value, Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useWords();
  const width = oneOf(size, ['small', 'medium', 'large', 'fill'] as const, 'medium');
  const code = useMemo(() => draw(value, width), [value, width]);
  const box = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(box, ref);
  const drawing = useRef<SVGSVGElement>(null);
  const screen = useScreenWidth(box, width === 'fill');
  const view = code && viewOf(code.size, screen);
  const exact = view?.width;
  useLayoutEffect(() => {
    // A strict content policy blocks a style attribute, but not this.
    if (exact !== undefined) drawing.current?.style.setProperty('--nd-qr-width', `${String(exact)}px`);
  }, [exact]);
  return (
    <div {...rest} ref={joined} className={cx('nd-qr-code', className)} data-size={width}>
      {code && view ? (
        <svg
          ref={drawing}
          className="nd-part nd"
          viewBox={[view.start, view.start, view.side, view.side].join(' ')}
          role="img"
          aria-label={label}
        >
          {/* A printer leaves out the background of a page, but not this. */}
          <rect className="nd-qr-light nd" x={view.start} y={view.start} width="100%" height="100%" />
          <path className="nd-qr-dark nd" d={code.path} />
        </svg>
      ) : (
        <p className="nd-qr-fault nd">{code ? words.qrNoRoom : words.qrTooLong}</p>
      )}
    </div>
  );
});
