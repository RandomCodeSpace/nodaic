/**
 * Puts a text into the clipboard. A page without a secure address, for example a tool in a local network, has no
 * `navigator.clipboard`. There, the browser copies the selection of a text area. It stands beside the button for a
 * moment, because a dialog gives the focus to nothing outside of it.
 */
export async function copyText(text: string, button: HTMLElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copySelection(text, button);
  }
}

function copySelection(text: string, button: HTMLElement): boolean {
  const area = document.createElement('textarea');
  area.value = text;
  // The keyboard of a phone must not open.
  area.readOnly = true;
  area.setAttribute('aria-hidden', 'true');
  // A size of 16 px, because Safari zooms into a smaller one.
  Object.assign(area.style, { position: 'fixed', inset: '0 auto auto 0', opacity: '0', fontSize: '16px' });
  button.after(area);
  try {
    area.focus({ preventScroll: true });
    area.select();
    // It is old, but there is no other way without a secure address.
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    area.remove();
    button.focus({ preventScroll: true });
  }
}
