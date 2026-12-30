// All open windows together have one shade. With two, the page gets darker with each window.

const shades = new Set<HTMLElement>();

export function shadeOf(popup: HTMLElement): HTMLElement | null {
  return popup.parentElement?.querySelector<HTMLElement>(':scope > .nd-backdrop') ?? null;
}

/** Only the newest shade is visible, so it also covers the windows below it. A shade with `data-clear` never is. */
function settle(): void {
  let top: HTMLElement | null = null;
  for (const shade of shades)
    if (
      !shade.hasAttribute('data-clear') &&
      // The newest window is the last one in the page.
      (!top || top.compareDocumentPosition(shade) & Node.DOCUMENT_POSITION_FOLLOWING)
    )
      top = shade;
  for (const shade of shades) shade.toggleAttribute('data-below', shade !== top);
}

/** The shade of an open window. The result ends this, when the window starts to close. */
export function addShade(shade: HTMLElement): () => void {
  shades.add(shade);
  settle();
  return () => {
    shades.delete(shade);
    settle();
  };
}

/** A window beside its control needs no shade of its own: the page stays as it is. */
export function clearShade(shade: HTMLElement, clear: boolean): void {
  if (shade.hasAttribute('data-clear') === clear) return;
  shade.toggleAttribute('data-clear', clear);
  settle();
}
