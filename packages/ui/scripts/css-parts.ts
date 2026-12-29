// Finds what each CSS file of one component needs. It reads this from the sources: the classes that a component gives to
// its elements, and the components that it uses.
import { existsSync, globSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { parseSync } from 'oxc-parser';
import { parse } from 'postcss';

const source = join(import.meta.dirname, '../src');
const folder = join(source, 'components');

export interface CssPart {
  /** `button` for `button.css` */
  name: string;
  /** The source with its own rules. A file such as `drawer.css` only names others. */
  source: string | undefined;
  /** The classes with rules in it */
  classes: string[];
  /** The other files that it needs. `base` is not here, because each file needs it. */
  needs: string[];
  /** The components that an application uses with this file */
  components: string[];
}

interface Module {
  classes: Set<string>;
  tone: boolean;
  /** The files that it imports, and if it uses a component of them */
  imports: Map<string, boolean>;
}

/** `IconButton` is `icon-button`. */
export const fileName = (component: string): string =>
  component.replaceAll(/(?<=[a-z])(?=[A-Z])/g, '-').toLowerCase();

const isComponent = (name: string): boolean => /^[A-Z]\w*[a-z]/.test(name);

function readModule(file: string): Module {
  const text = readFileSync(join(folder, file), 'utf8');
  const { module, program } = parseSync(file, text);
  const imports = new Map<string, boolean>();
  for (const { moduleRequest, entries } of module.staticImports) {
    const from = moduleRequest.value;
    const used = entries.filter((entry) => !entry.isType);
    if (!from.startsWith('./') || (used.length === 0 && entries.length > 0)) continue;
    imports.set(
      from.slice(2),
      used.some(({ importName: { name } }) => name === null || isComponent(name)),
    );
  }
  const classes = new Set<string>();
  const walk = (node: unknown): void => {
    if (typeof node !== 'object' || node === null) return;
    if ('type' in node && node.type === 'Literal' && 'value' in node && typeof node.value === 'string')
      for (const [name] of node.value.matchAll(/(?<![\w-])nd-[\w-]+/g)) classes.add(name);
    Object.values(node).forEach(walk);
  };
  walk(program);
  return { classes, tone: text.includes('data-tone'), imports };
}

function add(to: Map<string, Set<string>>, key: string, file: string): void {
  to.set(key, (to.get(key) ?? new Set()).add(file));
}

/** The file with the rules of each class. A different file can also name the class, for example in a selector. */
function findOwners(sheets: readonly string[]): Map<string, string> {
  const named = new Map<string, Set<string>>();
  const own = new Map<string, Set<string>>();
  for (const file of sheets)
    parse(readFileSync(join(folder, `${file}.css`), 'utf8')).walkRules((rule) => {
      for (const [, name = ''] of rule.selector.matchAll(/\.(nd-[\w-]+)/g)) add(named, name, file);
      if (rule.parent?.type === 'atrule')
        for (const selector of rule.selectors)
          if (/^\.nd-[\w-]+$/.test(selector)) add(own, selector.slice(1), file);
    });
  const owners = new Map<string, string>();
  for (const [name, all] of named) {
    if (name === 'nd-part')
      throw new Error(
        `"nd-part" is for an element without a rule, but it has one in ${[...all].join(', ')}.`,
      );
    const files = all.size > 1 ? (own.get(name) ?? all) : all;
    const [file] = files;
    if (files.size !== 1 || file === undefined)
      throw new Error(`The class ${name} has its rules in more than one file: ${[...files].join(', ')}.`);
    owners.set(name, file);
  }
  return owners;
}

const link = (names: readonly string[]): string => names.map((name) => `@import './${name}.css';`).join('\n');

/**
 * The files in `css`, with their names. Each file names what it needs with `@import`, and a build tool takes a file that
 * more files need only one time. A component of a family also has a file with its own name.
 */
export function cssFiles(compile: (file: string, classes: readonly string[]) => string): Map<string, string> {
  const styles = join(source, 'styles');
  const files = new Map([
    ['base.css', compile(join(styles, 'base.css'), ['nd-part'])],
    ['page.css', compile(join(styles, 'page.css'), [])],
    ['tone.css', compile(join(styles, 'tone.css'), [])],
  ]);
  const parts = cssParts();
  for (const { name, source: file, classes, needs } of parts) {
    const imports = link(['base', ...needs]);
    if (file === undefined) {
      files.set(`${name}.css`, `${imports}\n`);
      continue;
    }
    // `@import` must come before each rule, but the order of the layers can be before it.
    const css = compile(file, classes);
    const end = css.indexOf(';') + 1;
    files.set(`${name}.css`, `${css.slice(0, end)}\n${imports}\n${css.slice(end)}`);
  }
  for (const { name, components } of parts)
    for (const file of components.map(fileName))
      if (!file.endsWith('-icon') && !files.has(`${file}.css`)) files.set(`${file}.css`, `${link([name])}\n`);
  return files;
}

export function cssParts(): CssPart[] {
  const sheets = globSync('*.css', { cwd: folder }).map((file) => basename(file, '.css'));
  const owners = findOwners(sheets);
  const modules = new Map(globSync('*.{ts,tsx}', { cwd: folder }).map((file) => [file, readModule(file)]));
  const index = readFileSync(join(source, 'index.ts'), 'utf8');

  const components = new Map<string, string[]>();
  for (const file of modules.keys()) {
    // `export *`, or a list of names
    const line = index.split('\n').find((each) => each.endsWith(`from './components/${file}';`));
    if (line === undefined) continue;
    const text = readFileSync(join(folder, file), 'utf8');
    const names = [...text.matchAll(/^export (?:const|function) ([A-Z]\w*[a-z]\w*)/gm)]
      .map(([, name = '']) => name)
      .filter((name) => line.startsWith('export *') || new RegExp(`\\b${name}\\b`).test(line));
    if (names.length > 0) components.set(basename(file, '.tsx'), names);
  }

  const names = [...new Set([...sheets, ...components.keys()])].toSorted();
  const needsOf = (part: string): string[] => {
    const needs = new Set<string>();
    const seen = new Set<string>();
    const read = (file: string): void => {
      const module = modules.get(file);
      if (!module || seen.has(file)) return;
      seen.add(file);
      if (module.tone) needs.add('tone');
      for (const name of module.classes) {
        const owner = owners.get(name);
        if (owner !== undefined) needs.add(owner);
        else if (name !== 'nd-part')
          throw new Error(
            `The class ${name} in ${file} has no rule. Use "nd-part" for an element without a rule.`,
          );
      }
      for (const [next, uses] of module.imports) {
        const other = basename(next, '.tsx');
        if (!components.has(other)) read(next);
        // A hook or a value of a different component has no elements.
        else if (uses) needs.add(other);
      }
    };
    if (components.has(part)) read(`${part}.tsx`);
    needs.delete(part);
    return [...needs].toSorted();
  };

  return names.map((name) => {
    const file = join(folder, `${name}.css`);
    return {
      name,
      source: existsSync(file) ? file : undefined,
      classes: [...owners]
        .filter(([, owner]) => owner === name)
        .map(([each]) => each)
        .toSorted(),
      needs: needsOf(name),
      components: components.get(name) ?? [],
    };
  });
}

/** The place of the table in `site/docs/styles.md` */
export const tableInPage = /^\| File \|.*(?:\n\|.*)+/m;

/** The table in the documentation: the files with more than one component. The others have the name of the component. */
export function familyTable(): string {
  const rows = cssParts()
    .filter(({ components }) => components.length > 1)
    .map(({ name, components }) => {
      const icons = components.filter((each) => each.endsWith('Icon'));
      const list = icons.length > 1 ? ['All icons'] : components.map((each) => `\`${each}\``);
      return `| \`${name}.css\` | ${list.join(', ')} |`;
    });
  return ['| File | Components |', '| --- | --- |', ...rows].join('\n');
}
