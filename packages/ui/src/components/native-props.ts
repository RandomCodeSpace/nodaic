import type { ComponentProps } from 'react';

/**
 * What an application cannot set. The design comes from the look, so there is no style and no color. HTML as a text can
 * bring a script into the page. The last ones are from the time before CSS.
 */
export const closed = [
  'style',
  'color',
  'dangerouslySetInnerHTML',
  'contentEditable',
  'suppressContentEditableWarning',
  'bgcolor',
  'border',
  'cellPadding',
  'cellSpacing',
  'frame',
  'rules',
  'valign',
] as const;

/** React permits these on each element, but only an input has them. A component with a value has its own ones. */
type Input = 'checked' | 'defaultChecked' | 'defaultValue';

/** Attributes for data in a page (RDFa and others). React gives some of them no type. `align` is old too, but some components have an own one. */
type Old =
  | 'align'
  | 'about'
  | 'autoSave'
  | 'content'
  | 'datatype'
  | 'inlist'
  | 'prefix'
  | 'property'
  | 'resource'
  | 'rev'
  | 'results'
  | 'security'
  | 'typeof'
  | 'unselectable'
  | 'vocab';

/**
 * The attributes of an HTML element that a component of Nodaic also takes, for example `id`, `aria-label`, `onClick`
 * and `data-…`. A `className` can change only the layout: the place, the size and the margin.
 */
export type NativeProps<Tag extends keyof React.JSX.IntrinsicElements> = Omit<
  ComponentProps<Tag>,
  (typeof closed)[number] | Old | Input | 'download'
> &
  (Tag extends 'a' ? { download?: string | boolean | undefined } : unknown);
