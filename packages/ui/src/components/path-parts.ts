/** One part of a path, and the path up to it. */
export interface PathPart {
  name: string;
  path: string;
}

const separatorOf = (path: string): string => (path.includes('\\') && !path.includes('/') ? '\\' : '/');

/** `/home/ada` has the parts `/`, `home` and `ada`. The first one of `C:\work` is `C:`. */
export function partsOf(path: string): PathPart[] {
  const separator = separatorOf(path);
  const names = path.split(separator).filter((name) => name !== '');
  const parts: PathPart[] = path.startsWith(separator) ? [{ name: separator, path: separator }] : [];
  for (const name of names) {
    const before = parts.at(-1)?.path;
    // `C:` alone means the last folder on this drive.
    const own = /^[A-Za-z]:$/.test(name) && before === undefined ? name + separator : name;
    parts.push({ name, path: before === undefined ? own : joinPath(before, name) });
  }
  return parts;
}

export function joinPath(base: string, name: string): string {
  const separator = separatorOf(base);
  if (base === '') return name;
  return base.endsWith(separator) ? base + name : base + separator + name;
}

/** The path that a person means with a name in `base`: `..` is the folder above, also in `../notes`. */
export function pathTo(base: string, name: string): string {
  let path = base;
  for (const part of name.split(separatorOf(base)))
    if (part === '..') path = partsOf(path).at(-2)?.path ?? path;
    else if (part !== '' && part !== '.') path = joinPath(path, part);
  return path;
}

/** It starts at the root, at the home folder or at a drive, so it does not belong to the path before it. */
export const isWhole = (text: string): boolean => /^(?:[/\\~]|[A-Za-z]:[/\\])/.test(text);

/**
 * How many parts go away at the start, so that the others have room. The last one always stays. `more` is the width of the
 * button that stands for them.
 */
export function awayFor(widths: readonly number[], room: number, more: number): number {
  let left = widths.reduce((sum, width) => sum + width, 0);
  if (left <= room) return 0;
  let away = 0;
  while (away < widths.length - 1 && left + more > room) {
    left -= widths[away] ?? 0;
    away += 1;
  }
  return away;
}
