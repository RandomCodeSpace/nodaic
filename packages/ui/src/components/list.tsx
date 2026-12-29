import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

/** Rows of the same kind. Put `ListItem` in it. */
export const List = withRef(function List(
  { className, ...rest }: NativeProps<'ul'>,
  ref: ForwardedRef<HTMLUListElement>,
): ReactElement {
  return <ul {...rest} ref={ref} className={cx('nd-list', className)} />;
});

export interface ListItemProps extends Omit<NativeProps<'li'>, 'title'> {
  title: ReactNode;
  /** A mark before the text, for example an `Avatar` or an icon. */
  mark?: ReactNode;
  /** Buttons or a state at the end of the row. */
  actions?: ReactNode;
}

/** One row. Its children are the text below the title. */
export const ListItem = withRef(function ListItem(
  { title, mark, actions, className, children, ...rest }: ListItemProps,
  ref: ForwardedRef<HTMLLIElement>,
): ReactElement {
  return (
    <li {...rest} ref={ref} className={cx('nd-list-item', className)}>
      {mark === undefined ? null : <div className="nd-list-mark">{mark}</div>}
      <div className="nd-list-body">
        <div className="nd-list-title">{title}</div>
        {children === undefined ? null : <div className="nd-list-text">{children}</div>}
      </div>
      {actions === undefined ? null : <div className="nd-list-actions">{actions}</div>}
    </li>
  );
});
