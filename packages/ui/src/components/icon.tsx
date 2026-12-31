import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { withRef } from './with-ref.ts';

export type IconProps = Omit<NativeProps<'span'>, 'children'>;

/** An icon is decoration. The control that holds it must have a text or an `aria-label`. */
/* @__NO_SIDE_EFFECTS__ */
export function icon(name: string, glyph: string) {
  const Icon = withRef<IconProps, HTMLSpanElement>(({ className, ...rest }, ref) => (
    <span {...rest} ref={ref} className={cx('nd-icon', className)} aria-hidden="true" data-icon={glyph} />
  ));
  // With `glyph`, `still.ts` knows an icon.
  return Object.assign(Icon, { displayName: name, glyph });
}
