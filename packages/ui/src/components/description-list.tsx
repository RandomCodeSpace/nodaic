import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface Description {
  key: string;
  label: ReactNode;
  value: ReactNode;
}

export interface DescriptionListProps extends Omit<NativeProps<'dl'>, 'children'> {
  items: readonly Description[];
  /** `horizontal` puts the value beside the name, if there is room. */
  orientation?: 'horizontal' | 'vertical';
  /** Small names in a column that is as wide as the longest one, without lines. */
  compact?: boolean;
}

/** Names and their values, for example the details of one record. */
export const DescriptionList = withRef(function DescriptionList(
  { items, orientation = 'horizontal', compact = false, className, ...rest }: DescriptionListProps,
  ref: ForwardedRef<HTMLDListElement>,
): ReactElement {
  const list = (
    <dl
      {...rest}
      ref={ref}
      className={cx('nd-description-list', className)}
      data-orientation={orientation}
      data-compact={compact ? '' : undefined}
    >
      {items.map((item) => (
        <div className="nd-part nd" key={item.key}>
          <dt className="nd-part nd">{item.label}</dt>
          <dd className="nd-part nd">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
  // The list looks at the width of its place.
  return compact ? <div className="nd-description-place nd">{list}</div> : list;
});
