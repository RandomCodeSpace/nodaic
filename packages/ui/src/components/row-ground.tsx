import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { safeHref } from './safe-href.ts';
import { withRef } from './with-ref.ts';

export interface RowGroundProps extends NativeProps<'div'> {
  /** `li` for a row in a list of your own. */
  as?: 'div' | 'li';
  /** This row is the present or the chosen one. */
  chosen?: boolean;
  /** Nobody can use the row now. The words are pale. Turn the controls in it off too. */
  off?: boolean;
}

/**
 * The ground of one row with columns of your own: a corner, and a color below the pointer, for a press and for the chosen
 * row. The layout comes from your class. For a row with a name, a mark and a fact, use `Row`.
 */
export const RowGround = withRef(function RowGround(
  { as = 'div', chosen = false, off = false, className, ...rest }: RowGroundProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the two elements have the same properties
  const Element = as === 'li' ? ('li' as 'div') : 'div';
  return (
    <Element
      aria-current={chosen || undefined}
      {...rest}
      ref={ref}
      className={cx('nd-row-ground', className)}
      data-chosen={chosen ? '' : undefined}
      data-off={off ? '' : undefined}
    />
  );
});

interface RowPressBase {
  /** The name of the row. It is also the name of the button. */
  children: ReactNode;
}

type RowPressForm =
  /** With an address, it is a link. */
  | (Omit<NativeProps<'a'>, 'children'> & { href: string; disabled?: never })
  | (Omit<NativeProps<'button'>, 'children' | 'type'> & { href?: never });

export type RowPressProps = RowPressBase & RowPressForm;

/** The one button or link of a `RowGround`. A press on each free place of the row goes to it. Use one in a row. */
export const RowPress = withRef(function RowPress(
  { href, className, children, ...rest }: RowPressProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const address = safeHref(href);
  if (href !== undefined)
    return (
      <a
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the union gives the attributes of this element
        {...(rest as NativeProps<'a'>)}
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the element is this one
        ref={ref as ForwardedRef<HTMLAnchorElement>}
        href={address}
        className={cx('nd-row-press', className)}
      >
        {children}
      </a>
    );
  return (
    <button
      type="button"
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the union gives the attributes of this element
      {...(rest as NativeProps<'button'>)}
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the element is this one
      ref={ref as ForwardedRef<HTMLButtonElement>}
      className={cx('nd-row-press', className)}
    >
      {children}
    </button>
  );
});
