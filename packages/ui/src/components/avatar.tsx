'use client';

import { Children, useEffect, useRef, useState, type ForwardedRef, type ReactElement } from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';
import type { NativeProps } from './native-props.ts';

export type AvatarSize = 's' | 'm' | 'l';

export interface AvatarProps<Label extends string = string> extends Omit<NativeProps<'span'>, 'children'> {
  /** The name of the person or the thing. It gives the initials and the text for a screen reader. */
  name: Name<Label>;
  /** The address of the picture. If it fails, the initials show. */
  src?: string | undefined;
  size?: AvatarSize;
}

export const Avatar = withRef(function Avatar<Label extends string>(
  { name, src, size = 'm', className, ...rest }: AvatarProps<Label>,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const image = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState<string>();
  const show = Boolean(src) && src !== failed;
  // The picture of server HTML can fail before the page starts. Then no error event comes.
  useEffect(() => {
    const element = image.current;
    if (element?.complete) element.decode().catch(() => setFailed(src));
  }, [src]);
  return (
    <span
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the element also holds initials
      role="img"
      aria-label={name}
      {...rest}
      ref={ref}
      className={cx('nd-avatar', className)}
      data-size={size}
    >
      {show ? (
        <img className="nd-part nd" ref={image} src={src} alt="" onError={() => setFailed(src)} />
      ) : (
        initials(name)
      )}
    </span>
  );
});

function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  const ends = words.length > 1 ? [words[0], words.at(-1)] : words;
  // The `u` flag keeps a letter of two code units in one piece.
  return ends.map((word = '') => /./u.exec(word)?.[0].toUpperCase()).join('');
}

export interface AvatarGroupProps<Label extends string = string> extends NativeProps<'div'> {
  /** The name of the group, for example "Members". */
  label: Name<Label>;
  /** The most pictures to show. A number stands for the others. */
  max?: number;
  /** The size of all pictures of the group. */
  size?: AvatarSize;
}

export const AvatarGroup = withRef(function AvatarGroup<Label extends string>(
  { label, max, size, className, children, ...rest }: AvatarGroupProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useWords();
  const all = Children.toArray(children);
  const shown = max === undefined ? all : all.slice(0, max);
  const others = all.length - shown.length;
  return (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` is for form controls
      role="group"
      aria-label={label}
      {...rest}
      ref={ref}
      className={cx('nd-avatar-group', className)}
      data-size={size}
    >
      {shown}
      {others > 0 ? (
        <span
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- it is a text, not a picture
          role="img"
          aria-label={`${String(others)} ${words.more}`}
          className="nd-avatar nd"
          data-size={size ?? 'm'}
        >
          +{others}
        </span>
      ) : null}
    </div>
  );
});
