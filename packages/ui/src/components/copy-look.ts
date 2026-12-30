function set(element: HTMLElement, name: string, value: string | undefined): void {
  if (value === undefined) element.removeAttribute(name);
  // The same value again would tell each observer.
  else if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

/** Gives an element at the end of the page the look, the scheme, the motion, the direction and the language of a part. */
export function copyLook(part: Element, to: HTMLElement): void {
  const { colorScheme, direction } = getComputedStyle(part);
  const dark = colorScheme.includes('dark');
  set(to, 'data-nd-look', part.closest<HTMLElement>('[data-nd-look]')?.dataset['ndLook']);
  // The scheme can come from an outer theme, from the bar of Transit or from the page.
  set(to, 'data-nd-scheme', dark ? (colorScheme.includes('light') ? 'system' : 'dark') : 'light');
  set(to, 'data-nd-motion', part.closest<HTMLElement>('[data-nd-motion]')?.dataset['ndMotion']);
  set(to, 'dir', direction);
  set(to, 'lang', part.closest<HTMLElement>('[lang]')?.lang);
}
