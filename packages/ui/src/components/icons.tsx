import { icon } from './icon.tsx';

export type { IconProps } from './icon.tsx';

/*
 * With its line, a square icon is 13 px wide and high in its 16 px, a circle too. A tall or a wide one is narrower on one side.
 * Without this, one icon beside another looks a size smaller.
 */
export const AlertIcon = icon('AlertIcon', 'M8 2.5L14 13H2zM8 6.5v3M8 11.3v.1');
export const ArrowLeftIcon = icon('ArrowLeftIcon', 'M13 8H3M7 4L3 8l4 4');
export const ArrowRightIcon = icon('ArrowRightIcon', 'M3 8h10M9 4l4 4-4 4');
export const ArrowDownIcon = icon('ArrowDownIcon', 'M8 3v10M4 9l4 4 4-4');
export const ArrowUpIcon = icon('ArrowUpIcon', 'M8 13V3M4 7l4-4 4 4');
export const CheckIcon = icon('CheckIcon', 'M3.2 8.4l3.2 3.2 6.4-7.2');
export const ChevronDownIcon = icon('ChevronDownIcon', 'M4 6l4 4 4-4');
export const ChevronRightIcon = icon('ChevronRightIcon', 'M6 4l4 4-4 4');
export const CloseIcon = icon('CloseIcon', 'M4 4l8 8M12 4l-8 8');
export const CopyIcon = icon('CopyIcon', 'M6 6h8v8H6zM10 3.5V2H2v8h1.5');
export const ExternalIcon = icon('ExternalIcon', 'M6.5 3.5H2V14h10.5V9.5M9.5 2H14v4.5M14 2L8 8');
export const EditIcon = icon(
  'EditIcon',
  'M2.3 13.7l.7-3.2 7.9-7.9a1.8 1.8 0 0 1 2.5 2.5L5.5 13zM9.6 3.9l2.5 2.5',
);
export const EyeIcon = icon(
  'EyeIcon',
  'M1.5 8c3.5-5.6 9.5-5.6 13 0-3.5 5.6-9.5 5.6-13 0zM10 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
);
export const EyeOffIcon = icon(
  'EyeOffIcon',
  'M6 4.2c3-1 6.3.3 8.5 3.8-.6 1-1.3 1.8-2.1 2.4M10 11.8c-3 1-6.3-.3-8.5-3.8.6-1 1.3-1.8 2.1-2.4M2.5 2.5l11 11',
);
export const FileIcon = icon('FileIcon', 'M9 2H4v12h8V5zM9 2v3h3');
export const ImageIcon = icon(
  'ImageIcon',
  'M2 3h12v10H2zM2 11.2l3.6-3.6 2.8 2.8 2.2-2.2 3.4 3.4M10.8 5.8h.01',
);
/** The mark of a `Tooltip` that only explains. Its line is thin. */
export const InfoIcon = icon('InfoIcon', 'M14 8A6 6 0 1 1 2 8a6 6 0 0 1 12 0zM8 7.4v3.4M8 5.1v.1', true);
export const MenuIcon = icon('MenuIcon', 'M2.5 4.5h11M2.5 8h11M2.5 11.5h11');
export const MoonIcon = icon('MoonIcon', 'M13 9.6A5.5 5.5 0 0 1 6.4 3a5.5 5.5 0 1 0 6.6 6.6z');
/** The mark of a menu with more actions */
export const MoreIcon = icon(
  'MoreIcon',
  'M4.15 8a.65.65 0 1 1-1.3 0 .65.65 0 0 1 1.3 0zM8.65 8a.65.65 0 1 1-1.3 0 .65.65 0 0 1 1.3 0zM13.15 8a.65.65 0 1 1-1.3 0 .65.65 0 0 1 1.3 0z',
);
export const MinusIcon = icon('MinusIcon', 'M3.5 8h9');
export const PlusIcon = icon('PlusIcon', 'M3.5 8h9M8 3.5v9');
export const SearchIcon = icon('SearchIcon', 'M11.5 7a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0zM10.5 10.5L14 14');
export const SunIcon = icon(
  'SunIcon',
  'M10.5 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM8 1.5V3M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1',
);
export const SystemIcon = icon('SystemIcon', 'M2 3h12v7.5H2zM5.5 13.5h5M8 10.5v3');
export const UploadIcon = icon('UploadIcon', 'M8 10.5v-8M4.8 5.7L8 2.5l3.2 3.2M2 10.5v3h12v-3');
