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

/**
 * Copies a text that comes later. Call it in the press itself: Safari permits a copy only there, so the clipboard gets
 * the promise and not the text. The result is false if the text does not come, or if the browser refuses.
 */
export async function copyLater(text: Promise<string>, button: HTMLElement): Promise<boolean> {
  try {
    const blob = text.then((value) => new Blob([value], { type: 'text/plain' }));
    // The browser can refuse before it looks at the promise. Then nobody else would look at a fault in it.
    blob.catch(() => undefined);
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
    return true;
  } catch {
    // The text did not come, or the browser has no such clipboard. It can still take a text that is there.
    return text.then(
      (value) => copyText(value, button),
      () => false,
    );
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
  const { activeElement } = document;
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
    // The user can be at a different place when a text comes late.
    const back = activeElement instanceof HTMLElement && activeElement !== document.body;
    (back ? activeElement : button).focus({ preventScroll: true });
  }
}
