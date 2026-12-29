/** The attribute of a button that opens a menu. Its value is the name of the entry, a space and the key. */
export const buttonAttribute = 'data-nd-menu';
/** The attribute of an area with a context menu. */
export const areaAttribute = 'data-nd-area';
/** An area has it while its context menu is open. */
export const openAttribute = 'data-nd-area-open';

/** What a button gets from its menu. */
export interface MenuButton {
  [buttonAttribute]: string;
  'aria-haspopup': 'menu';
  'aria-expanded': false;
}

/** The listeners of the page find the button with the attribute, and change `aria-expanded`. */
export function buttonProps(value: string): MenuButton {
  return { [buttonAttribute]: value, 'aria-haspopup': 'menu', 'aria-expanded': false };
}
