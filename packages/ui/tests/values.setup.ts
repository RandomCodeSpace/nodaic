// Reads the closed values of all components from their source, so that a new value or a new component is in the tests
// without a change here.
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { TestProject } from 'vitest/node';
import { compileCss } from '../../../scripts/build-css.ts';
import { chat, cssFiles } from '../../../scripts/css-parts.ts';
import { properties, type Property } from './props.ts';

declare module 'vitest' {
  interface ProvidedContext {
    /** The component, the property and its values. */
    values: Record<string, Record<string, (string | number)[]>>;
    /** The files in `css`, and `styles.css`, as the build makes them */
    css: Record<string, string>;
    /** The same for `@nodaic/chat`. The files of `@nodaic/ui` have their complete names. */
    chatCss: Record<string, string>;
  }
}

const folder = join(import.meta.dirname, '../src/components');

/** The own properties of each component that an application can use. */
export function allProperties(): Map<string, Property[]> {
  const index = readFileSync(join(folder, '../index.ts'), 'utf8');
  const result = new Map<string, Property[]>();
  for (const file of globSync('*.tsx', { cwd: folder })) {
    const [, given] = new RegExp(`export (\\*|\\{[^}]*\\}) from './components/${file}'`).exec(index) ?? [];
    if (given === undefined) continue;
    const text = readFileSync(join(folder, file), 'utf8');
    for (const [, name = ''] of text.matchAll(/^export (?:type|interface) ([A-Z]\w*)Props\b/gm))
      if (
        new RegExp(`^export (?:const|function) ${name}\\b`, 'm').test(text) &&
        (given === '*' || new RegExp(`(?<!type )\\b${name}\\b`).test(given))
      )
        result.set(name, own(join(folder, file), `${name}Props`));
  }
  return result;
}

function own(file: string, type: string): Property[] {
  try {
    return properties(file, type);
  } catch (error) {
    // Some components have only the attributes of their element.
    if (error instanceof Error && error.message.startsWith('Link to a props interface')) return [];
    throw error;
  }
}

/** The name without the mark of a required property. */
export function nameOf(property: Property): string {
  return property.name.replace(' (required)', '');
}

/** The values of a closed set, or nothing for a property of another type. */
export function valuesOf({ type }: Property): (string | number)[] {
  const parts = type.split(' | ');
  if (!parts.every((part) => /^(?:'[^']*'|\d+)$/.test(part))) return [];
  return parts.map((part) => (part.startsWith("'") ? part.slice(1, -1) : Number(part)));
}

export default function setup(project: TestProject): void {
  const values: Record<string, Record<string, (string | number)[]>> = {};
  for (const [name, rows] of allProperties()) {
    const closed = rows
      .map((row) => [nameOf(row), valuesOf(row)] as const)
      .filter(([, all]) => all.length > 0);
    if (closed.length > 0) values[name] = Object.fromEntries(closed);
  }
  project.provide('values', values);
  const css = cssFiles(compileCss);
  const complete = compileCss(join(folder, '../styles/index.css'));
  project.provide('css', { ...Object.fromEntries(css), 'styles.css': complete });
  project.provide('chatCss', {
    ...Object.fromEntries(cssFiles(compileCss, chat)),
    'styles.css': compileCss(join(folder, '../../../chat/src/styles.css')),
    ...Object.fromEntries([...css].map(([name, text]) => [`@nodaic/ui/css/${name}`, text])),
    '@nodaic/ui/styles.css': complete,
  });
}
