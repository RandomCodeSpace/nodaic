/**
 * Makes a function that gives the place where a screen reader hears a short text about a control. There is one for all
 * controls, and it moves to the part that the control is in.
 */
export function liveRegion(className: string): (control: Element) => { region: HTMLElement; fresh: boolean } {
  let last: HTMLElement | undefined;
  return (control) => {
    const root = control.getRootNode();
    // A dialog and a popover hide what is outside of them from a screen reader, or stand above it.
    const parent =
      control.closest('dialog, [popover], [data-base-ui-portal]') ??
      (root instanceof ShadowRoot ? root : document.body);
    if (last?.isConnected && last.parentNode === parent) return { region: last, fresh: false };
    last?.remove();
    const region = document.createElement('div');
    region.className = className;
    region.setAttribute('role', 'status');
    // A modal dialog that opens later leaves an element with this attribute alone.
    region.setAttribute('data-base-ui-portal', '');
    parent.append(region);
    last = region;
    return { region, fresh: true };
  };
}

/** A screen reader must see a new region for this time before the first text. */
export const beforeFirst = 100;
