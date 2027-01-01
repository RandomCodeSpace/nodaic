// Finds what each CSS file of one component needs. It reads this from the sources: the classes that a component gives to
// its elements, and the components that it uses.
import { existsSync, globSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { parseSync } from 'oxc-parser';
import { parse } from 'postcss';

/** A package with components. */
export interface Place {
  /** Its folder `src` */
  source: string;
  /** The name of the package below it, whose components it uses, for example `@nodaic/ui` */
  below?: { name: string; place: Place };
}

const packages = join(import.meta.dirname, '../packages');
export const ui: Place = { source: join(packages, 'ui/src') };
export const chat: Place = {
  source: join(packages, 'chat/src'),
  below: { name: '@nodaic/ui', place: ui },
};

const folderOf = (place: Place): string => join(place.source, 'components');

export interface CssPart {
  /** `button` for `button.css` */
  name: string;
  /** The source with its own rules. A file such as `drawer.css` only names others. */
  source: string | undefined;
  /** The classes with rules in it */
  classes: string[];
  /** The other files that it needs. `base` is not here, because each file needs it. */
  needs: string[];
  /** The files that it needs of the package below */
  needsBelow: string[];
  /** The components that an application uses with this file */
  components: string[];
}

interface Module {
  classes: Set<string>;
  tone: boolean;
  /** The files that it imports, and if it uses a component of them */
  imports: Map<string, boolean>;
  /** The components that it uses of the package below */
  below: Set<string>;
}

/** `IconButton` is `icon-button`. */
export const fileName = (component: string): string =>
  component.replaceAll(/(?<=[a-z])(?=[A-Z])/g, '-').toLowerCase();

const isComponent = (name: string): boolean => /^[A-Z]\w*[a-z]/.test(name);

/** The components of the package below that the table of an answer uses. The table has its own rules in one file. */
function partsOfAnswer({ below }: Place): Set<string> {
  const folder = join(packages, 'table/src');
  const parts = new Set<string>();
  for (const file of [...globSync('answer/*.tsx', { cwd: folder }), 'cell-parts.tsx'])
    for (const { moduleRequest, entries } of parseSync(file, readFileSync(join(folder, file), 'utf8')).module
      .staticImports)
      if (moduleRequest.value === below?.name)
        for (const { isType, importName } of entries)
          if (!isType && importName.name !== null && isComponent(importName.name)) parts.add(importName.name);
  return parts;
}

function readModule(place: Place, file: string): Module {
  const text = readFileSync(join(folderOf(place), file), 'utf8');
  const { module, program } = parseSync(file, text);
  const imports = new Map<string, boolean>();
  const below = new Set<string>();
  // A part that a page loads late needs its rules from the start.
  for (const { moduleRequest } of module.dynamicImports) {
    const from = text.slice(moduleRequest.start + 1, moduleRequest.end - 1);
    if (from.startsWith('./')) imports.set(from.slice(2), true);
  }
  for (const { moduleRequest, entries } of module.staticImports) {
    const from = moduleRequest.value;
    if (from === '@nodaic/table/answer') for (const name of partsOfAnswer(place)) below.add(name);
    const used = entries.filter((entry) => !entry.isType);
    if (place.below && from.startsWith(place.below.name))
      for (const { importName } of used)
        // A function with rules of its own
        if (importName.name === 'flash') below.add('flash');
        // It draws the same tip as `Tooltip`.
        else if (importName.name === 'ListTip') below.add('Tooltip');
        else if (importName.name !== null && isComponent(importName.name)) below.add(importName.name);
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
  return { classes, tone: text.includes('data-tone'), imports, below };
}

function add(to: Map<string, Set<string>>, key: string, file: string): void {
  to.set(key, (to.get(key) ?? new Set()).add(file));
}

/** The file with the rules of each class. A different file can also name the class, for example in a selector. */
function findOwners(
  place: Place,
  sheets: readonly string[],
  /** The classes that belong to the package below, or to `base.css` */
  outside: ReadonlySet<string>,
): Map<string, string> {
  const folder = folderOf(place);
  const named = new Map<string, Set<string>>();
  const own = new Map<string, Set<string>>();
  for (const file of sheets)
    parse(readFileSync(join(folder, `${file}.css`), 'utf8')).walkRules((rule) => {
      // A rule for all elements but some does not belong to those.
      const without = rule.selector.replaceAll(/:not\([^()]*\)/g, '');
      for (const [, name = ''] of without.matchAll(/\.(nd-[\w-]+)/g)) add(named, name, file);
      if (rule.parent?.type === 'atrule')
        for (const selector of rule.selectors)
          if (/^\.nd-[\w-]+$/.test(selector)) add(own, selector.slice(1), file);
    });
  const owners = new Map<string, string>();
  for (const [name, all] of named) {
    if (outside.has(name)) continue;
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

const link = (names: readonly string[], from = '.'): string =>
  names.map((name) => `@import '${from}/${name}.css';`).join('\n');

/** `@import` must come before each rule, but the order of the layers can be before it. */
function withImports(css: string, imports: string): string {
  const end = css.indexOf(';') + 1;
  return `${css.slice(0, end)}\n${imports}\n${css.slice(end)}`;
}

/**
 * The files in `css`, with their names. Each file names what it needs with `@import`, and a build tool takes a file that
 * more files need only one time. A component of a family also has a file with its own name.
 */
export function cssFiles(compile: (file: string) => string, place: Place = ui): Map<string, string> {
  const { source, below } = place;
  const files = new Map<string, string>();
  const from = below ? `${below.name}/css` : '';
  if (below) files.set('base.css', withImports(compile(join(source, 'base.css')), link(['base'], from)));
  else
    for (const name of ['base', 'page', 'tone'])
      files.set(`${name}.css`, compile(join(source, 'styles', `${name}.css`)));
  const parts = cssParts(place);
  for (const { name, source: file, needs, needsBelow } of parts) {
    const imports = [link(['base', ...needs]), link(needsBelow, from)].filter(Boolean).join('\n');
    if (file === undefined) {
      files.set(`${name}.css`, `${imports}\n`);
      continue;
    }
    files.set(`${name}.css`, withImports(compile(file), imports));
  }
  for (const { name, components } of parts)
    for (const file of components.map(fileName))
      if (!file.endsWith('-icon') && !files.has(`${file}.css`)) files.set(`${file}.css`, `${link([name])}\n`);
  return files;
}

/** The file for a component or for a class of the package below */
function findBelow(place: Place): { component: (name: string) => string; owner: Map<string, string> } {
  const { below } = place;
  if (!below) return { component: (name) => name, owner: new Map() };
  const parts = cssParts(below.place);
  /** The file of a component that only the packages of Nodaic use. No entry for applications names it. */
  const inside = (name: string): string | undefined =>
    globSync('*.tsx', { cwd: folderOf(below.place) }).find((file) =>
      readFileSync(join(folderOf(below.place), file), 'utf8').includes(`export function ${name}(`),
    );
  return {
    component: (name) => {
      const part =
        parts.find((each) => each.components.includes(name) || each.name === fileName(name)) ??
        parts.find((each) => `${each.name}.tsx` === inside(name));
      if (!part) throw new Error(`No CSS file for ${name} of ${below.name}.`);
      return part.name;
    },
    owner: new Map(parts.flatMap((part) => part.classes.map((each) => [each, part.name]))),
  };
}

/** The classes of `base.css`, which each file needs. */
function classesOfBase({ source, below }: Place): Set<string> {
  const css = readFileSync(join(source, below ? 'base.css' : 'styles/base.css'), 'utf8');
  return new Set([...css.matchAll(/\.(nd-[\w-]+)/g)].map(([, name = '']) => name));
}

export function cssParts(place: Place = ui): CssPart[] {
  const folder = folderOf(place);
  const lower = findBelow(place);
  const base = classesOfBase(place);
  const sheets = globSync('*.css', { cwd: folder }).map((file) => basename(file, '.css'));
  const owners = findOwners(place, sheets, new Set([...lower.owner.keys(), ...base]));
  const modules = new Map(
    globSync('*.{ts,tsx}', { cwd: folder }).map((file) => [file, readModule(place, file)]),
  );
  // Each entry of the package that has components
  const index = globSync('{index,markdown,next}.ts', { cwd: place.source })
    .map((file) => readFileSync(join(place.source, file), 'utf8'))
    .join('\n');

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
  const needsOf = (part: string): Pick<CssPart, 'needs' | 'needsBelow'> => {
    const needs = new Set<string>();
    const needsBelow = new Set<string>();
    const seen = new Set<string>();
    const read = (file: string): void => {
      const module = modules.get(file);
      if (!module || seen.has(file)) return;
      seen.add(file);
      // `flash.ts` works with an attribute, so no class leads to its rules in `flash.css`.
      const own = basename(file, '.ts');
      if (sheets.includes(own) && ![...owners.values()].includes(own)) needs.add(own);
      if (module.tone) (place.below ? needsBelow : needs).add('tone');
      for (const name of module.below) needsBelow.add(lower.component(name));
      for (const name of module.classes) {
        const owner = owners.get(name);
        const outside = lower.owner.get(name);
        if (owner !== undefined) needs.add(owner);
        else if (outside !== undefined) needsBelow.add(outside);
        else if (name !== 'nd-part' && !base.has(name))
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
    return { needs: [...needs].toSorted(), needsBelow: [...needsBelow].toSorted() };
  };

  return names.map((name) => {
    const file = join(folder, `${name}.css`);
    const { needs, needsBelow } = needsOf(name);
    return {
      name,
      source: existsSync(file) ? file : undefined,
      classes: [...owners]
        .filter(([, owner]) => owner === name)
        .map(([each]) => each)
        .toSorted(),
      needs,
      needsBelow,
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

/** One line for each style file of a package */
function listOfNeeds(place: Place): string {
  return cssParts(place)
    .map(({ name, needs, needsBelow }) => {
      const all = ['base', ...needs, ...needsBelow.map((each) => `ui/${each}`)];
      return `    ${/^\w+$/.test(name) ? name : `'${name}'`}: '${all.join(' ')}',`;
    })
    .concat(place.below ? [`    base: 'ui/base',`] : [])
    .join('\n');
}

/**
 * The text of `packages/ui/src/style-files.ts`: what each style file needs. `ui/tone` is a file of the package below. A
 * file without rules only names others, as in `css`.
 */
export function styleFilesModule(): string {
  return `// \`pnpm --dir packages/ui css-table\` writes this file, and a test compares it with the sources.

/** What each style file of a package needs. \`ui/tone\` is \`tone.css\` of \`@nodaic/ui\`. */
export const styleFiles = {
  ui: {
${listOfNeeds(ui)}
  },
  chat: {
${listOfNeeds(chat)}
  },
} as const;
`;
}
