// Each open window has a shade of its own, for all that is below it. The newest window is the last one in the page, so the page
// is below two shades if there are two windows, and the lower window is below one. No shade changes when an upper window opens
// or closes, so the ground does not jump.

export function shadeOf(popup: HTMLElement): HTMLElement | null {
  return popup.parentElement?.querySelector<HTMLElement>(':scope > .nd-backdrop') ?? null;
}

/** A window beside its control needs no shade of its own: the page stays as it is. */
export function clearShade(shade: HTMLElement, clear: boolean): void {
  if (shade.hasAttribute('data-clear') !== clear) shade.toggleAttribute('data-clear', clear);
}
