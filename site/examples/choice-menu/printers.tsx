import { FileIcon, ImageIcon, StarIcon } from '@nodaic/ui';

export const groups = [
  {
    label: 'Second floor',
    hint: 'pages each minute',
    options: [
      { value: 'office', label: 'Office printer', icon: <FileIcon />, mark: <StarIcon />, hint: 30 },
      { value: 'photo', label: 'Photo printer', icon: <ImageIcon />, hint: 4 },
      {
        value: 'label',
        label: 'Label printer',
        icon: <FileIcon />,
        hint: 60,
        note: 'It has one kind of paper.',
      },
    ],
  },
  {
    label: 'Cellar',
    options: [
      { value: 'large', label: 'Large printer', icon: <ImageIcon />, disabled: true, reason: 'No paper' },
    ],
  },
] as const;

export type Printer = (typeof groups)[number]['options'][number]['value'];
export type Quality = 'draft' | 'normal' | 'best';

export const qualities = [
  { value: 'draft', label: 'Draft' },
  { value: 'normal', label: 'Normal', hint: 'Default' },
  { value: 'best', label: 'Best' },
] as const;

export const names = Object.fromEntries(
  groups.flatMap(({ options }) => options.map(({ value, label }) => [value, label])),
);
