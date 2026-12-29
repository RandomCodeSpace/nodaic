import type { IconProps } from '@nodaic/ui';
import type { ReactElement } from 'react';

/** An icon in the form of the icons of `@nodaic/ui`: 16 units, one line, no fill. */
function icon(name: string, d: string): (props: IconProps) => ReactElement {
  function Icon({ className, ...rest }: IconProps): ReactElement {
    return (
      <svg
        viewBox="0 0 16 16"
        width="16"
        height="16"
        aria-hidden="true"
        focusable="false"
        {...rest}
        className={className ? `nd-icon ${className}` : 'nd-icon'}
      >
        <path d={d} />
      </svg>
    );
  }
  Icon.displayName = name;
  return Icon;
}

export const AgainIcon = icon('AgainIcon', 'M13 8a5 5 0 1 1-1.6-3.7M13 2.5v2.6h-2.6');
export const ArrowDownIcon = icon('ArrowDownIcon', 'M8 3v10M4 9l4 4 4-4');
export const BadIcon = icon(
  'BadIcon',
  'M5.5 9.5l2.3 4a1.4 1.4 0 0 0 1.7-1.4V9.5h3a1 1 0 0 0 1-1.2l-.8-4a1.5 1.5 0 0 0-1.5-1.3H5.5zM5.5 9.5H3V3h2.5',
);
export const GoodIcon = icon(
  'GoodIcon',
  'M5.5 6.5l2.3-4a1.4 1.4 0 0 1 1.7 1.4v2.6h3a1 1 0 0 1 1 1.2l-.8 4a1.5 1.5 0 0 1-1.5 1.3H5.5zM5.5 6.5H3V13h2.5',
);
export const MoreIcon = icon('MoreIcon', 'M3.5 8h.01M8 8h.01M12.5 8h.01');
export const SendIcon = icon('SendIcon', 'M8 13V3M4 7l4-4 4 4');
export const StopIcon = icon('StopIcon', 'M4.5 4.5h7v7h-7z');
