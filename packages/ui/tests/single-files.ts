// What a test needs to compare the CSS files of single components with the complete file.
import { isValidElement } from 'react';

/** The components in an example. An application loads the file of each component that it uses. */
export function componentsIn(
  value: unknown,
  names: ReadonlyMap<unknown, string>,
  found = new Set<string>(),
): Set<string> {
  if (Array.isArray(value)) for (const each of value) componentsIn(each, names, found);
  else if (isValidElement<Record<string, unknown>>(value)) {
    const name = names.get(value.type);
    if (name !== undefined && !name.endsWith('Translation')) found.add(name);
    componentsIn(Object.values(value.props), names, found);
  } else if (typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype)
    componentsIn(Object.values(value), names, found);
  return found;
}

export const fileOf = (name: string): string =>
  // `StateIcon` is a part around an icon.
  name.endsWith('Icon') && name !== 'StateIcon'
    ? 'icons.css'
    : `${name.replaceAll(/(?<=[a-z])(?=[A-Z])/g, '-').toLowerCase()}.css`;

/**
 * What a build tool makes of the list. Each file is there one time. A name such as `@nodaic/ui/css/button.css` is a file
 * of a different package.
 */
export function joinFiles(list: readonly string[], files: Record<string, string>): string {
  const seen = new Set<string>();
  const add = (file: string): string => {
    if (seen.has(file)) return '';
    seen.add(file);
    const css = files[file];
    if (css === undefined) throw new Error(`No file ${file}`);
    const folder = file.slice(0, file.lastIndexOf('/') + 1);
    return css.replaceAll(/@import '(\.\/)?([^']+)';/g, (_, near: string | undefined, name: string) =>
      add(near ? folder + name : name),
    );
  };
  // The order of the layers comes first in each file, and nothing is before it.
  return list.map(add).join('\n');
}

/** Each element with all its values. */
export function design(selector = '*'): [name: string, values: string[]][] {
  document.getAnimations().forEach((animation) => animation.cancel());
  const result: [string, string[]][] = [];
  for (const element of document.body.querySelectorAll(selector))
    // A picture never has a pseudo-element, but Firefox gives it styles.
    for (const pseudo of element instanceof HTMLImageElement ? [''] : ['', '::before', '::after']) {
      const style = getComputedStyle(element, pseudo);
      // The browser draws a pseudo-element only with this.
      if (pseudo && (style.content === 'none' || style.content === 'normal')) continue;
      const values = [...style]
        .filter((name) => !name.startsWith('--'))
        .map((name) => `${name}: ${style.getPropertyValue(name)}`);
      result.push([
        `${element.tagName.toLowerCase()}.${element.getAttribute('class') ?? ''}${pseudo}`,
        values,
      ]);
    }
  return result;
}

/** What is different now, or an empty text. */
export function changes(wanted: readonly [string, string[]][], free = /^$/): string {
  return design()
    .flatMap(([name, values], index) => {
      const old = new Set(wanted[index]?.[1]);
      const other = values.filter((value) => !old.has(value) && !free.test(value));
      return other.length > 0 ? [`${name}: ${other.join('; ')}`] : [];
    })
    .slice(0, 5)
    .join('\n');
}
