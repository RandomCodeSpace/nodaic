import { elementOf, type PopupAnchor } from './anchor.ts';
import { openAttribute } from './menu-attributes.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

/** An anchor that the user can press. A selected text is no control: a press on it is a press outside. */
export function controlOf(anchor: PopupAnchor | null | undefined): Element | null {
  return anchor instanceof Range ? null : elementOf(anchor);
}

/** While its popup is open, the control looks as a button with an open menu. A `trigger` has this from Base UI. */
export function useOpenControl(shown: boolean, anchor: PopupAnchor | null | undefined): void {
  useLayoutEffect(() => {
    const control = shown ? controlOf(anchor) : null;
    if (!control) return undefined;
    // It is a template text, because a popup does not need the styles of a row.
    const row = control.closest(`.nd-row-main`)?.parentElement;
    const open: [Element, string, string][] = row
      ? [[row, openAttribute, '']]
      : [[control, 'data-popup-open', '']];
    // With `aria-expanded`, the control already says something else, for example that a group is folded.
    if (!row && control.matches('button, a[href], [role="button"]') && !control.hasAttribute('aria-expanded'))
      open.push([control, 'aria-expanded', 'true'], [control, 'aria-haspopup', 'dialog']);
    const own = open.filter(([element, name]) => !element.hasAttribute(name));
    for (const [element, name, value] of own) element.setAttribute(name, value);
    return () => {
      for (const [element, name] of own) element.removeAttribute(name);
    };
  }, [shown, anchor]);
}
