import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import type { Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface ListBase extends NativeProps<'ul'> {
  /**
   * The width of the column for the marks. `word` has room for a word such as "High", so that all titles start at one
   * place. `number` shows the number of each row, for example for steps, and makes an ordered list.
   */
  marks?: 'icon' | 'word' | 'number';
}

type ListForm =
  | {
      /** Low rows without lines, with a title of normal weight. */
      compact?: boolean | undefined;
      /** Thin lines between the rows, for a compact list in a text. A list that is not compact has them always. */
      lines?: boolean | undefined;
      dense?: false | undefined;
    }
  | {
      compact?: false | undefined;
      lines?: false | undefined;
      /** Rows with a line between them and little space, for a long list that a person looks through. */
      dense?: boolean | undefined;
    };

export type ListProps = ListBase & ListForm;

/** Rows of the same kind. Put `ListItem` in it. */
export const List = withRef(function List(
  { compact = false, lines = false, dense = false, marks = 'icon', className, ...rest }: ListProps,
  ref: ForwardedRef<HTMLUListElement>,
): ReactElement {
  // Both elements have the same attributes here.
  const Tag = marks === 'number' ? 'ol' : 'ul';
  return (
    <Tag
      {...rest}
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a list with an order has the type of the other one
      ref={ref as ForwardedRef<HTMLUListElement & HTMLOListElement>}
      className={cx('nd-list', className)}
      data-compact={compact ? '' : undefined}
      data-dense={dense && !compact ? '' : undefined}
      data-lines={lines ? '' : undefined}
      data-marks={marks === 'word' || marks === 'number' ? marks : undefined}
    />
  );
});

export interface ListItemProps<Heading extends ReactNode = ReactNode> extends Omit<
  NativeProps<'li'>,
  'title'
> {
  title: Title<Heading>;
  /** A mark before the text, for example an `Avatar` or an icon. */
  mark?: ReactNode;
  /** Buttons or a state at the end of the row. */
  actions?: ReactNode;
  /** This is the present or the new one. It has a line at its start, so it is clear also without its color. */
  chosen?: boolean;
}

/** One row. Its children are the text below the title. */
export const ListItem = withRef(function ListItem<Heading extends ReactNode>(
  { title, mark, actions, chosen = false, className, children, ...rest }: ListItemProps<Heading>,
  ref: ForwardedRef<HTMLLIElement>,
): ReactElement {
  return (
    <li
      {...rest}
      ref={ref}
      aria-current={chosen || undefined}
      className={cx('nd-list-item', className)}
      data-chosen={chosen ? '' : undefined}
    >
      {mark === undefined ? null : <div className="nd-list-mark nd">{mark}</div>}
      <div className="nd-list-body nd">
        <div className="nd-list-title nd">{title}</div>
        {children === undefined ? null : <div className="nd-list-text nd">{children}</div>}
      </div>
      {actions === undefined ? null : <div className="nd-list-actions nd">{actions}</div>}
    </li>
  );
});
