'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  version,
  type ForwardedRef,
  type ReactElement,
} from 'react';
import { cx } from './cx.ts';
import { ImageIcon } from './icons.tsx';
import type { NativeProps } from './native-props.ts';
import { useStarted } from './use-started.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

type Native = NativeProps<'img'>;

/** The attributes of an `img` that go to the picture, and not to the button around it. */
export interface PictureAttributes {
  /** What a foreign address gets to know about the page. With `no-referrer`, it is nothing. */
  referrerPolicy?: Native['referrerPolicy'];
  /** How the browser asks a foreign address for the picture. */
  crossOrigin?: Native['crossOrigin'];
  /** The same picture in other sizes. */
  srcSet?: Native['srcSet'];
  /** How wide the picture is in the page, for `srcSet`. */
  sizes?: Native['sizes'];
  /** Without it, the picture loads when it comes near the window. */
  loading?: Native['loading'];
  decoding?: Native['decoding'];
  fetchPriority?: Native['fetchPriority'];
  onLoad?: Native['onLoad'];
  onError?: Native['onError'];
}

export interface PictureProps extends PictureAttributes {
  src: string;
  /** What the picture shows. It is also the name of the button, and the text if the picture cannot load. */
  alt: string;
  /** The size of the picture in pixels. Without both, its place has a fixed form until the picture is there. */
  width?: number | undefined;
  height?: number | undefined;
}

/** Takes the picture and its attributes out of the properties. The rest is for the button. */
export function splitPicture<Props extends PictureProps>(
  props: Props,
): [PictureProps, Omit<Props, keyof PictureProps>] {
  const {
    src,
    alt,
    width,
    height,
    crossOrigin,
    referrerPolicy,
    sizes,
    srcSet,
    decoding,
    fetchPriority,
    loading,
    onError,
    onLoad,
    ...rest
  } = props;
  const source = { crossOrigin, referrerPolicy, sizes, srcSet };
  const load = { decoding, fetchPriority, loading, onError, onLoad };
  return [{ src, alt, width, height, ...source, ...load }, rest];
}

interface PictureButtonProps extends Omit<NativeProps<'button'>, 'children'> {
  picture: PictureProps;
  /** `strip` is a thumbnail in a row, all with one height. `small` is the complete picture, but not large. */
  size?: 'strip' | 'small' | undefined;
}

/** React 18 knows only the name in small letters. */
const priority = Number.parseInt(version) >= 19 ? 'fetchPriority' : 'fetchpriority';

interface Size {
  width: number;
  height: number;
}

/** The room of a small picture, in pixels. */
const room = { width: 256, height: 120 };

/** A picture of a text is at most this high, in pixels. */
const mostHigh = 480;
/** A picture that is not higher than this stays in its line of text, for example an icon or a badge. */
const mostInLine = 40;
/** A picture that is this many times as high as wide would be a strip, so only its start shows. */
const mostForm = 3;

/** The sizes of the pictures that were there. A list that draws one again gives it its place at once. */
const sizes = new Map<string, Size>();

function remember(src: string, size: Size): void {
  // An address can be the picture itself.
  if (src.length > 2000) return;
  sizes.set(src, size);
  const [first] = sizes.keys();
  if (sizes.size > 1000 && first !== undefined) sizes.delete(first);
}

/**
 * The size of a small picture in its own form. It never becomes larger than it is. The height is exact, or the place would
 * change by a part of a pixel when the picture comes.
 */
function fit({ width, height }: Size, most: Size): Size {
  const wide = Math.max(1, Math.round(Math.min(width, most.width, (most.height * width) / height)));
  return { width: wide, height: Number(((wide * height) / width).toFixed(3)) };
}

/** The place of a picture in a text. The styles make a wide one as narrow as the text. */
function placeOf(size: Size): Size & { form?: 'line' | 'start' } {
  if (size.height <= mostInLine) return { ...size, form: 'line' };
  if (size.height > mostHigh && size.height > size.width * mostForm) return { ...size, form: 'start' };
  return fit(size, { width: size.width, height: mostHigh });
}

/** A picture that a press opens. Its place has its size before the picture is there. */
export const PictureButton = withRef(function PictureButton(
  { picture, size, className, ...rest }: PictureButtonProps,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const { src, alt, width, height, fetchPriority, onError, onLoad, ...attributes } = picture;
  const words = useWords();
  const image = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const isStarted = useStarted();
  /** The real size of a picture that is there. The application can have none, or a wrong one. */
  const [own, setOwn] = useState<(Size & { src: string }) | null>(null);
  const sized = width !== undefined && height !== undefined && width > 0 && height > 0;
  const asks = size === 'small' || (size === undefined && !sized);
  const measure = useCallback(
    ({ naturalWidth, naturalHeight }: HTMLImageElement): void => {
      if (!asks || naturalWidth === 0) return;
      const real = { width: naturalWidth, height: naturalHeight };
      remember(src, real);
      setOwn({ src, ...real });
    },
    [src, asks],
  );
  // A picture in server HTML can fail before the page starts.
  useEffect(() => {
    const { current } = image;
    if (!current?.complete) return;
    if (current.naturalWidth === 0) setFailed(src);
    else measure(current);
  }, [src, measure]);
  const name = alt || words.image;
  const there = asks && own?.src === src ? own : undefined;
  // The HTML of a server knows no size of an earlier picture.
  const known = sized ? { width, height } : (there ?? (asks && isStarted ? sizes.get(src) : undefined));
  const text = known && size === undefined ? placeOf(known) : undefined;
  const place = known && size === 'small' ? fit(known, room) : (text ?? known);

  // The original can still be there, so the press stays, and also the focus.
  if (failed === src)
    return (
      <button
        type="button"
        {...rest}
        ref={ref}
        className={cx('nd-prose-image', className)}
        data-size={size}
        data-failed=""
        aria-haspopup={rest['aria-haspopup'] ?? 'dialog'}
        aria-label={words.imageFailed(rest['aria-label'] ?? name)}
      >
        <ImageIcon />
        <span className="nd-prose-image-name nd">{name}</span>
      </button>
    );
  return (
    <button
      type="button"
      {...rest}
      ref={ref}
      className={cx('nd-prose-image', className)}
      data-size={size}
      data-sized={place ? '' : undefined}
      data-form={text?.form}
      data-there={there && size === 'small' ? '' : undefined}
      aria-haspopup={rest['aria-haspopup'] ?? 'dialog'}
    >
      <img
        loading="lazy"
        decoding="async"
        // These come before the address, or an old browser starts without them.
        {...given(attributes)}
        {...(fetchPriority === undefined ? {} : { [priority]: fetchPriority })}
        ref={image}
        className="nd-part nd"
        src={src}
        alt={name}
        width={place?.width}
        height={place?.height}
        onLoad={(event) => {
          onLoad?.(event);
          measure(event.currentTarget);
        }}
        onError={(event) => {
          onError?.(event);
          setFailed(src);
        }}
      />
    </button>
  );
});

/** Without the ones that are undefined, so that they do not take the normal value away. */
function given<Values extends object>(values: Values): Partial<Values> {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it has some of the same entries
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== undefined),
  ) as Partial<Values>;
}
