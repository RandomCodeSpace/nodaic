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

interface QrCodeBase<Label extends string> extends Omit<
  NativeProps<'div'>,
  'children' | 'aria-label' | 'role'
> {
  /** What the code is for, for example "Open this page on your phone". A screen reader reads it. */
  label: Name<Label>;
}

type QrCodeValue<Value extends string> =
  | {
      /** What a phone reads, for example an address. */
      value: Name<Value>;
      /**
       * 160, 224 or 320 pixels. A longer value needs a larger code: at most about 180, 450 or 1,000 letters.
       *
       * `fill` is as wide as its place, for a very long value and a photo of the screen: at most 4,296 capital letters and
       * numbers, or about 2,950 other letters. In a place that is too narrow, a text says so.
       */
      size?: 'small' | 'medium' | 'large' | 'fill';
      columns?: never;
    }
  | {
      /** Some codes on one white ground, for one photo. Each one has its own empty space. */
      value: readonly string[];
      size: 'fill';
      /** The codes in one line. A narrow place has fewer. Without it, the codes make nearly a square. */
      columns?: number;
    };

export type QrCodeProps<Value extends string = string, Label extends string = string> = QrCodeBase<Label> &
  QrCodeValue<Value>;

/**
 * The largest version for each size. A version has 4 squares more on each side than the one before it. So a square is
 * never smaller than 2.5 pixels, and the camera of a phone can read it from a screen.
 */
const largest = { small: 9, medium: 16, large: 25, fill: 40 } as const;

/** A smaller square of `fill`, in pixels of CSS, is lost in a photo of a complete screen. The page of `QrCode` has the reason. */
const least = 2;

/** The standard asks for 4 empty squares around the code. */
const quiet = 4;

type Squares = readonly (readonly boolean[])[];

/** The squares of each code, or undefined if a value is too long. All codes have the same number of squares. */
function encodeAll(values: readonly string[], width: keyof typeof largest): Squares[] | undefined {
  // The level M repairs 15% of the code, and L repairs 7%. With `fill`, larger squares help more than a repair. If a
  // higher level fits in the same number of squares, the code gets it.
  const make = (value: string, minVersion: number): ReturnType<typeof encode> =>
    encode(value, {
      ecc: width === 'fill' ? 'L' : 'M',
      boostEcc: true,
      minVersion,
      maxVersion: largest[width],
      border: 0,
    });
  try {
    const codes = values.map((value) => make(value, 1));
    const version = Math.max(...codes.map((code) => code.version));
    return codes.map((code, at) => (code.version === version ? code : make(values[at] ?? '', version)).data);
  } catch {
    // The library throws for a value that is too long.
    return undefined;
  }
}

/**
 * Between two codes, each one has its own empty squares. If they shared them, the codes would look crowded, and a program could
 * take two codes for one.
 */
const apart = 2 * quiet;

/** The number of squares of the complete drawing, with the empty space around and `between` the codes. */
function sizeOf(codes: readonly Squares[], columns: number, between: number): { wide: number; high: number } {
  const step = (codes[0]?.length ?? 0) + between;
  const ends = 2 * quiet - between;
  return { wide: ends + columns * step, high: ends + Math.ceil(codes.length / columns) * step };
}

/** Each line of dark squares is one part of the path. */
function draw(codes: readonly Squares[], columns: number, between: number): string {
  let path = '';
  for (const [at, data] of codes.entries()) {
    const step = data.length + between;
    const left = quiet + (at % columns) * step;
    const top = quiet + Math.floor(at / columns) * step;
    for (const [y, row] of data.entries())
      for (let x = 0; x < row.length; x += 1) {
        if (!row[x]) continue;
        const start = x;
        while (row[x + 1]) x += 1;
        path += `M${String(left + start)} ${String(top + y)}h${String(x + 1 - start)}v1H${String(left + start)}z`;
      }
  }
  return path;
}

/** The part of the drawing that the place shows. With `fill`, each square has a whole number of pixels of the screen. */
interface View {
  columns: number;
  /** The empty squares between two codes */
  between: number;
  /** Where it starts. It is below zero, because the quiet zone gets the rest. */
  start: number;
  wide: number;
  high: number;
  /** The width in pixels of CSS. */
  width?: number;
}

/** With the wished columns or fewer, so that the squares are large enough. */
function viewOf(
  codes: readonly Squares[],
  wished: number,
  screen: ReturnType<typeof useScreenWidth>,
): View | undefined {
  if (!screen) return { columns: wished, between: apart, start: 0, ...sizeOf(codes, wished, apart) };
  const { pixels, ratio } = screen;
  for (let columns = wished; columns > 0; columns -= 1) {
    const square = Math.floor(pixels / sizeOf(codes, columns, quiet).wide);
    if (square < least * ratio) continue;
    // Large squares help a photo more than empty space. So the space never costs a pixel of each square.
    let between = apart;
    while (between > quiet && sizeOf(codes, columns, between).wide * square > pixels) between -= 1;
    const { wide, high } = sizeOf(codes, columns, between);
    const before = Math.floor((pixels - square * wide) / 2);
    return {
      columns,
      between,
      start: -before / square,
      wide: pixels / square,
      high: high + (2 * before) / square,
      width: pixels / ratio,
    };
  }
  return undefined;
}

/** A code that the camera of a phone reads. It is dark on light in each look and scheme, because many cameras need that. */
export const QrCode = withRef(function QrCode<Value extends string, Label extends string>(
  { value, label, size = 'medium', columns, className, ...rest }: QrCodeProps<Value, Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useWords();
  const width = oneOf(size, ['small', 'medium', 'large', 'fill'] as const, 'medium');
  const several = typeof value !== 'string';
  // A new array with the same values draws nothing again.
  const key = JSON.stringify(value);
  const codes = useMemo(() => {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it comes from the line above
    const values = JSON.parse(key) as string | string[];
    return encodeAll(typeof values === 'string' ? [values] : values, width);
  }, [key, width]);
  const box = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(box, ref);
  const drawing = useRef<SVGSVGElement>(null);
  const screen = useScreenWidth(box, width === 'fill');
  const count = codes?.length ?? 0;
  const wished = Math.max(1, Math.min(count, Math.floor(columns ?? Math.ceil(Math.sqrt(count)))));
  const view = codes && viewOf(codes, wished, screen);
  const across = view?.columns;
  const between = view?.between;
  const path = useMemo(
    () => (codes && across !== undefined && between !== undefined ? draw(codes, across, between) : undefined),
    [codes, across, between],
  );
  const exact = view?.width;
  useLayoutEffect(() => {
    // A strict content policy blocks a style attribute, but not this.
    if (exact !== undefined) drawing.current?.style.setProperty('--nd-qr-width', `${String(exact)}px`);
  }, [exact]);
  return (
    <div
      {...rest}
      ref={joined}
      className={cx('nd-qr-code', className)}
      data-size={width}
      data-several={several ? '' : undefined}
    >
      {view ? (
        <svg
          ref={drawing}
          className="nd-part nd"
          viewBox={[view.start, view.start, view.wide, view.high].join(' ')}
          role="img"
          aria-label={label}
        >
          {/* A printer leaves out the background of a page, but not this. */}
          <rect className="nd-qr-light nd" x={view.start} y={view.start} width="100%" height="100%" />
          <path className="nd-qr-dark nd" d={path} />
        </svg>
      ) : (
        <p className="nd-qr-fault nd">{codes ? words.qrNoRoom : words.qrTooLong}</p>
      )}
    </div>
  );
});
