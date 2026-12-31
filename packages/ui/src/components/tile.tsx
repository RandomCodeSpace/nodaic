'use client';

import { useEffect, useRef, useState, type ForwardedRef, type ReactElement } from 'react';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import { withRef } from './with-ref.ts';

export interface TileProps extends Omit<NativeProps<'span'>, 'children'> {
  /** The address of a picture. If it fails, the `icon` or the `text` shows. */
  src?: string | undefined;
  icon?: ReactElement;
  /** One or two letters, or an emoji. */
  text?: string;
  /** A color of data. */
  series?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  /** 16, 18, 24 or 32 pixels. */
  size?: 'xs' | 's' | 'm' | 'l';
  /** The picture did not load. */
  onImageError?: () => void;
  /** A new number loads the picture again. */
  attempt?: number;
}

/**
 * A square mark for a thing, for example a project. It is only decoration, so put it beside the name. For a person, use
 * `Avatar`.
 */
export const Tile = withRef(function Tile(
  { src, icon, text, series, size = 'm', onImageError, attempt = 0, className, ...rest }: TileProps,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const image = useRef<HTMLImageElement>(null);
  const picture = src ? `${String(attempt)} ${src}` : undefined;
  const [failed, setFailed] = useState<string>();
  const report = useRef(onImageError);
  useEffect(() => {
    report.current = onImageError;
  });
  useEffect(() => {
    if (failed !== undefined) report.current?.();
  }, [failed]);
  // The picture of server HTML can fail before the page starts. Then no error event comes.
  useEffect(() => {
    const element = image.current;
    if (element?.complete) element.decode().catch(() => setFailed(picture));
  }, [picture]);
  return (
    <span
      {...rest}
      ref={ref}
      aria-hidden="true"
      className={cx('nd-tile', className)}
      data-size={oneOf(size, ['xs', 's', 'm', 'l'], 'm')}
      data-series={series}
      data-long={text !== undefined && text.length > 2 ? '' : undefined}
    >
      {picture !== undefined && picture !== failed ? (
        <img
          key={picture}
          className="nd-part nd"
          ref={image}
          src={src}
          alt=""
          onError={() => setFailed(picture)}
        />
      ) : (
        (icon ?? text)
      )}
    </span>
  );
});
