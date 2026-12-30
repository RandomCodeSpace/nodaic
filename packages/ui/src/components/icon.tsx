import type { ReactElement } from 'react';
import type { NativeProps } from './native-props.ts';

export type IconProps = Omit<NativeProps<'svg'>, 'children'>;

/** An icon is decoration. The control that holds it must have a text or an `aria-label`. */
// The next line lets a bundler remove an icon that nobody uses.
/* @__NO_SIDE_EFFECTS__ */
export function icon(name: string, d: string, thin = false): (props: IconProps) => ReactElement {
  function Icon({ className, ...rest }: IconProps): ReactElement {
    return (
      <svg
        viewBox="0 0 16 16"
        width="16"
        height="16"
        aria-hidden="true"
        focusable="false"
        {...rest}
        data-thin={thin ? '' : undefined}
        className={className ? `nd-icon nd ${className}` : 'nd-icon nd'}
      >
        <path d={d} />
      </svg>
    );
  }
  Icon.displayName = name;
  return Icon;
}
