import type { ComponentProps, ReactElement } from 'react';

export type IconProps = Omit<ComponentProps<'svg'>, 'children'>;

/** An icon is decoration. The control that holds it must have a text or an `aria-label`. */
// The next line lets a bundler remove an icon that nobody uses.
/* @__NO_SIDE_EFFECTS__ */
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

export const ArrowLeftIcon = icon('ArrowLeftIcon', 'M13 8H3M7 4L3 8l4 4');
export const ArrowRightIcon = icon('ArrowRightIcon', 'M3 8h10M9 4l4 4-4 4');
export const ArrowDownIcon = icon('ArrowDownIcon', 'M8 3v10M4 9l4 4 4-4');
export const ArrowUpIcon = icon('ArrowUpIcon', 'M8 13V3M4 7l4-4 4 4');
export const CheckIcon = icon('CheckIcon', 'M3.2 8.4l3.2 3.2 6.4-7.2');
export const ChevronDownIcon = icon('ChevronDownIcon', 'M4 6l4 4 4-4');
export const ChevronRightIcon = icon('ChevronRightIcon', 'M6 4l4 4-4 4');
export const CloseIcon = icon('CloseIcon', 'M4 4l8 8M12 4l-8 8');
export const CopyIcon = icon('CopyIcon', 'M6 6h7v7H6zM10 3.5V3H3v7h.5');
export const ExternalIcon = icon('ExternalIcon', 'M6 4H3v9h9v-3M9 3h4v4M13 3L7.5 8.5');
export const EditIcon = icon('EditIcon', 'M3 13l.6-2.8 7-7a1.4 1.4 0 0 1 2.2 2.2l-7 7zM9.4 4.4l2.2 2.2');
export const EyeIcon = icon(
  'EyeIcon',
  'M1.5 8c3.5-5.6 9.5-5.6 13 0-3.5 5.6-9.5 5.6-13 0zM10 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
);
export const EyeOffIcon = icon(
  'EyeOffIcon',
  'M6 4.2c3-1 6.3.3 8.5 3.8-.6 1-1.3 1.8-2.1 2.4M10 11.8c-3 1-6.3-.3-8.5-3.8.6-1 1.3-1.8 2.1-2.4M2.5 2.5l11 11',
);
export const FileIcon = icon('FileIcon', 'M9 2H4v12h8V5zM9 2v3h3');
export const MenuIcon = icon('MenuIcon', 'M2.5 4.5h11M2.5 8h11M2.5 11.5h11');
export const MoonIcon = icon('MoonIcon', 'M13 9.6A5.5 5.5 0 0 1 6.4 3a5.5 5.5 0 1 0 6.6 6.6z');
export const MinusIcon = icon('MinusIcon', 'M3.5 8h9');
export const PlusIcon = icon('PlusIcon', 'M3.5 8h9M8 3.5v9');
export const SearchIcon = icon('SearchIcon', 'M11.5 7a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0zM10.5 10.5L14 14');
export const SunIcon = icon(
  'SunIcon',
  'M10.5 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM8 1.5V3M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1',
);
export const SystemIcon = icon('SystemIcon', 'M2.5 3.5h11v7h-11zM6 13.5h4M8 10.5v3');
export const UploadIcon = icon('UploadIcon', 'M8 10.5V3M5 5.8L8 2.8l3 3M2.5 10.5v3h11v-3');
