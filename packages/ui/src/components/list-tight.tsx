'use client';

import type { ForwardedRef, PointerEvent, ReactElement } from 'react';
import type { NativeProps } from './native-props.ts';

interface TightListProps extends NativeProps<'ul'> {
  tag: 'ul' | 'ol';
  listRef: ForwardedRef<HTMLUListElement & HTMLOListElement>;
}

/** The list of a `List` with `compact="tight"`. The pointer over a detail that is cut shows all of its words. */
export function TightList({ tag: Tag, listRef, onPointerOver, ...rest }: TightListProps): ReactElement {
  return (
    <Tag
      {...rest}
      ref={listRef}
      onPointerOver={(event) => {
        onPointerOver?.(event);
        nameCut(event);
      }}
    />
  );
}

/** One listener for all rows, because a list of files can have thousands of them. */
function nameCut({ target }: PointerEvent): void {
  const detail = target instanceof Element ? target.closest<HTMLElement>('.nd-list-text') : null;
  if (!detail) return;
  if (detail.scrollWidth > detail.clientWidth) detail.title = detail.textContent;
  else detail.removeAttribute('title');
}
