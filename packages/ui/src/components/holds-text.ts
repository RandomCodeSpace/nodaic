/** A field with a text that a person can lose, for example in a part that closes with Escape. */
export function holdsText(target: EventTarget | null): boolean {
  if (target instanceof HTMLTextAreaElement) return !target.readOnly && target.value !== '';
  if (target instanceof HTMLInputElement)
    return !target.readOnly && !/^(?:checkbox|radio|range|color)$/.test(target.type) && target.value !== '';
  return target instanceof HTMLElement && target.isContentEditable && target.textContent.trim() !== '';
}
