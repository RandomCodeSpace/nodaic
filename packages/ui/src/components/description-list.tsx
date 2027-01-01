import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import { given } from './given.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface Description {
  key: string;
  /** It can start with a `MeterColor`, if a meter shows the value too. */
  label: ReactNode;
  value: ReactNode;
  /** A quiet word before the value, for example "47 calls". */
  detail?: ReactNode;
}

interface DescriptionListBase extends Omit<NativeProps<'dl'>, 'children'> {
  items: readonly Description[];
}

type DescriptionListForm =
  | {
      /**
       * `horizontal` puts the value beside the name, if there is room. `between` puts it at the end of the line, in low rows, for
       * example for numbers in a column.
       */
      orientation?: 'horizontal' | 'vertical';
      /** Small names in a column that is as wide as the longest one, without lines. */
      compact?: boolean;
    }
  | { orientation: 'between'; compact?: undefined };

export type DescriptionListProps = DescriptionListBase & DescriptionListForm;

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
          <dd className="nd-part nd">
            {given(item.detail) ? (
              <>
                <span className="nd-description-detail nd">{item.detail}</span>{' '}
              </>
            ) : null}
            {orientation === 'between' ? (
              <span className="nd-description-value nd">{item.value}</span>
            ) : (
              item.value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
  // The list looks at the width of its place.
  return compact ? <div className="nd-description-place nd">{list}</div> : list;
});
