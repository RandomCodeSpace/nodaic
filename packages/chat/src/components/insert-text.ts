/** Puts a text into a text area, as if the user wrote it. Then the user can also undo it. React gets an `input` event. */
export function insertText(area: HTMLTextAreaElement, text: string, from: number, to: number): void {
  area.focus({ preventScroll: true });
  area.setSelectionRange(from, to);
  // It is old, but it is the only way that keeps the list of changes of the browser.
  if (document.execCommand(text === '' ? 'delete' : 'insertText', false, text)) return;
  area.setRangeText(text, from, to, 'end');
  area.dispatchEvent(new Event('input', { bubbles: true }));
}
