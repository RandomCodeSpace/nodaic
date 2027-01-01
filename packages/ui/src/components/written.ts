// Which words of a person are in a window and nowhere else. The window hears all its fields with one handler, and looks at
// their values only when somebody closes it.

const fields =
  'textarea, input:not([type]), input:is([type=text], [type=email], [type=url], [type=tel], [type=number], [type=password])';

/** A field with free text. The words of a search or of a filter are not the work of a person. */
export function fieldOf(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof HTMLElement) || target.closest('[role=combobox], [role=search]')) return null;
  if (target.isContentEditable) return target;
  return target.matches(fields) ? target : null;
}

function valueOf(field: HTMLElement): string {
  // Only to compare it: a picture in a text is work too.
  // oxlint-disable-next-line no-restricted-properties -- it reads the markup and never writes it
  const markup = (): string => field.innerHTML;
  return field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ? field.value : markup();
}

export interface Written {
  /** The focus is in a field. It has its first value now. */
  see: (target: EventTarget) => void;
  /** The person wrote something. */
  write: (target: EventTarget) => void;
  /** The application gets the words of a form. If it then changes a field itself, for example clears it, they are saved. */
  send: (form: Node) => void;
  /** The fields of a form have their first values again. */
  reset: (form: Node) => void;
  /** Does a field have words that are not saved? */
  isThere: (root: Element) => boolean;
  /** The last field that the person wrote in. */
  last: () => HTMLElement | undefined;
}

export function watchWritten(): Written {
  const first = new WeakMap<HTMLElement, string>();
  const sent = new WeakMap<HTMLElement, string>();
  const written = new Set<HTMLElement>();
  return {
    see: (target) => {
      const field = fieldOf(target);
      // The application can still give it a value, as long as the person wrote nothing.
      if (field && !written.has(field)) first.set(field, valueOf(field));
    },
    write: (target) => {
      const field = fieldOf(target);
      if (!field) return;
      // The last one is at the end.
      written.delete(field);
      written.add(field);
      sent.delete(field);
      if (!first.has(field)) first.set(field, 'defaultValue' in field ? String(field.defaultValue) : '');
    },
    send: (form) => {
      for (const field of written) if (form.contains(field)) sent.set(field, valueOf(field));
    },
    reset: (form) => {
      for (const field of written) if (form.contains(field)) written.delete(field);
    },
    isThere: (root) =>
      [...written].some((field) => {
        const value = valueOf(field);
        return root.contains(field) && value !== first.get(field) && value === (sent.get(field) ?? value);
      }),
    last: () => [...written].findLast((field) => field.isConnected),
  };
}
