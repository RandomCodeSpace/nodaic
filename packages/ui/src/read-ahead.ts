// It runs in the build of an application. The types of Node are not here, because all other code of this package is for a browser.
declare const process: { cwd: () => string };

/** The part of the module information of Rolldown that this file has. So the types need no Rolldown. */
interface ModuleFacts {
  code: string | null;
  importedIds: readonly string[];
  importers: readonly string[];
  dynamicImporters: readonly string[];
  exports?: readonly string[];
  isEntry: boolean;
  /** False if the build may leave the module out when nobody takes something from it, see `sideEffects` of a package. */
  moduleSideEffects?: unknown;
}

interface Build {
  getModuleInfo: (id: string) => ModuleFacts | null;
}

/** One group for `build.rolldownOptions.output.codeSplitting.groups` of Vite. */
export interface ReadAheadGroup {
  name: (id: string, build: Build) => string | null;
  debugName: string;
  includeDependenciesRecursively: false;
}

export interface ReadAheadOptions {
  /** The folder that the paths start from. Without it, it is the folder where the build runs. */
  root?: string;
  /** Modules that must not come into these files, for example a library that a module only names. */
  not?: RegExp;
}

type Names = ReadonlySet<string> | 'all';

/** One import, or one export of a different module: the names that come from there, and the names that they get here. */
interface Link {
  from: string;
  kind: 'import' | 'export';
  names: { there: string; here: string }[];
  /** `export * from` */
  star: boolean;
}

const statement =
  /(?<![\w$.'"`/])(import|export)\b(?:\s*([\w$*{}\s,]*?)\s*\bfrom)?\s*(['"])([^'"\n]+)\3(?:\s*with\s*\{[^}]*\})?;?/g;
const localExport = /(?<![\w$.'"`/])export\s*\{([^}]*)\}\s*(?!\s*from\b);?/g;

function namesOf(list: string): { there: string; here: string }[] {
  return list
    .split(',')
    .map((part) => part.trim().replace(/^type\s+/, ''))
    .filter(Boolean)
    .map((part) => {
      const [there = '', here = there] = part.split(/\s+as\s+/);
      return { there: there.trim(), here: here.trim() };
    });
}

/** A comment can have an example with an `import`. */
const withoutComments = (code: string): string => code.replaceAll(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');

/** All imports of a module and all exports of different modules, in their order. */
function linksOf(code: string): Link[] {
  return [...code.matchAll(statement)].map(([, kind = 'import', what = '', , from = '']) => {
    const inBraces = /\{([^}]*)\}/.exec(what)?.[1] ?? '';
    const outside = what.replace(/\{[^}]*\}/, '');
    const names = namesOf(inBraces);
    const all = /\*\s*(?:as\s+([\w$]+))?/.exec(outside);
    if (all?.[1]) names.push({ there: '*', here: all[1] });
    const main = kind === 'import' ? /^\s*([\w$]+)/.exec(outside)?.[1] : undefined;
    if (main) names.push({ there: 'default', here: main });
    return { from, kind: kind === 'export' ? 'export' : 'import', names, star: all !== null && !all[1] };
  });
}

/** An index has only imports and exports. */
function isIndex(code: string): boolean {
  const rest = code
    .replace(/^\s*(?:(['"])use [\w ]+\1;?\s*)+/, '')
    .replaceAll(statement, ';')
    .replaceAll(localExport, ';');
  return /^[\s;]*$/.test(rest) && /\bexport\b/.test(code);
}

const slashes = (path: string): string => path.replaceAll('\\', '/');

/** A path from a folder, with `/` on each system. */
function join(folder: string, path: string): string {
  const all: string[] = [];
  const own = slashes(path);
  const from = /^(?:\/|[A-Za-z]:)/.test(own) ? own : `${slashes(folder)}/${own}`;
  for (const part of from.split('/')) {
    if (part === '..') all.pop();
    else if (part !== '.' && (part !== '' || all.length === 0)) all.push(part);
  }
  return all.join('/');
}

const css = /\.css(?:$|\?)/;
const ownStyle = /\/(?:@nodaic|nodaic\/(?:[\w.-]+\/)?packages)\/(?:ui|chat)\/dist\/css\/[\w-]+\.css(?:$|\?)/;

interface Facts {
  links: Link[];
  index: boolean;
  /** The module of each path in the code */
  ids: Map<string, string>;
  /** `import * as icons from './icons.js'; export { icons };`: the name outside, and the name inside. */
  locals: Map<string, string>;
  /** Modules that no import of the code names, for example the ones of a `require` */
  others: string[];
}

/** If this is the module of a path in the code. */
function isAt(place: string, path: string, from: string): boolean {
  if (path === place) return true;
  const wanted = path.startsWith('.') ? join(from.replace(/[^/]*$/, ''), path) : `/node_modules/${path}`;
  const at = path.startsWith('.') ? (place.startsWith(wanted) ? 0 : -1) : place.lastIndexOf(wanted);
  return at !== -1 && /^(?:$|[./?])/.test(place.slice(at + wanted.length));
}

/**
 * The module of each path. Rolldown gives the modules in the order of the imports, each one time. Vite adds helpers that are not in
 * the code. If the two lists do not fit, for example because two paths are one module, the names help: `has` says if a module
 * has the names that the code takes from a path, and with `isSure` only if it says them.
 */
function idsOf(
  id: string,
  links: readonly Link[],
  imported: readonly string[],
  has: (id: string, path: string, isSure?: boolean) => boolean,
): Map<string, string> {
  const paths = [...new Set(links.map(({ from }) => from))];
  const real = imported.filter((next) => !next.startsWith('\0') || paths.includes(next));
  const isRight = (path: string, next: string): boolean =>
    path.startsWith('.') ? isAt(slashes(next), path, slashes(id)) : has(next, path);
  if (paths.length === real.length && paths.every((path, at) => isRight(path, real[at] ?? '')))
    return new Map(paths.map((path, at) => [path, real[at] ?? '']));

  const found = new Map<string, string>();
  const taken = new Set<string>();
  // `react/jsx-runtime` before `react`: the longer name says more.
  for (const path of paths.toSorted((a, b) => b.length - a.length)) {
    const all = real.filter((next) => isAt(slashes(next), path, slashes(id)) && has(next, path));
    const own = all.find((next) => !taken.has(next)) ?? all[0];
    if (own === undefined) continue;
    found.set(path, own);
    taken.add(own);
  }
  // The names say it if only one module has all of them.
  for (const path of paths) {
    if (found.has(path)) continue;
    const sure = real.filter((next) => !taken.has(next) && has(next, path, true));
    const [own] = sure;
    if (own === undefined || sure.length > 1) continue;
    found.set(path, own);
    taken.add(own);
  }
  const unknown = paths.filter((path) => !found.has(path));
  const rest = real.filter((next) => !taken.has(next));
  if (rest.length === unknown.length)
    for (const [at, path] of unknown.entries()) found.set(path, rest[at] ?? '');
  return found;
}

/** Which modules a module needs when it starts. */
class Needs {
  readonly found = new Set<string>();
  readonly #build: Build;
  readonly #facts = new Map<string, Facts>();
  /** What was taken from an index already. Two of them can name each other. */
  readonly #asked = new Set<string>();
  readonly #not: RegExp | undefined;

  constructor(build: Build, not?: RegExp) {
    this.#build = build;
    this.#not = not;
  }

  add(start: string): this {
    // A list and not a function that calls itself: the way through a library can be long.
    const open: [id: string, names: Names][] = [[start, 'all']];
    for (let next = open.pop(); next; next = open.pop()) open.push(...this.#visit(...next));
    return this;
  }

  #visit(id: string, names: Names): [string, Names][] {
    if (this.#not?.test(slashes(id))) return [];
    const facts = this.#factsOf(id);
    if (!facts) {
      this.found.add(id);
      return [];
    }
    if (facts.index && names !== 'all') {
      const given = [...names]
        .filter((name) => !this.#asked.has(`${id}\n${name}`))
        .map((name) => {
          this.#asked.add(`${id}\n${name}`);
          return this.#given(facts, name);
        });
      // More code is only slower. But a module that is not in the set can make a circle between two files, and then the code
      // does not start. So if one name is not found, the complete index comes in.
      if (given.every((one) => one !== undefined)) {
        // `import './setup.js';` in an index, one time
        if (this.#asked.has(id)) return given;
        this.#asked.add(id);
        const alone = facts.links
          .filter((link) => link.kind === 'import' && !link.star && link.names.length === 0)
          .map(({ from }) => facts.ids.get(from))
          .filter((next) => next !== undefined);
        return [...given, ...alone.map((next): [string, Names] => [next ?? '', new Set()])];
      }
    }
    if (this.found.has(id)) return [];
    this.found.add(id);
    const others = facts.others.map((next): [string, Names] => [next, 'all']);
    return facts.links.reduce((all, link) => {
      const next = facts.ids.get(link.from);
      const taken = new Set(link.names.map(({ there }) => there));
      if (next !== undefined) all.push([next, link.star || taken.has('*') ? 'all' : taken]);
      return all;
    }, others);
  }

  /** Where a name of an index comes from. */
  #given({ links, ids, locals }: Facts, name: string): [string, Names] | undefined {
    for (const { from, kind, names } of links) {
      const next = ids.get(from);
      const wanted = kind === 'import' ? locals.get(name) : name;
      const found = names.find(({ here }) => here === wanted);
      if (next !== undefined && found) return [next, found.there === '*' ? 'all' : new Set([found.there])];
    }
    const star = links.find((link) => link.star && this.#has(ids.get(link.from), name));
    const next = star && ids.get(star.from);
    return next === undefined ? undefined : [next, new Set([name])];
  }

  /** If a module exports this name, also with a star from a different one. */
  #has(id: string | undefined, name: string, seen = new Set<string>()): boolean {
    if (id === undefined || seen.has(id)) return false;
    seen.add(id);
    if (this.#build.getModuleInfo(id)?.exports?.includes(name)) return true;
    const facts = this.#factsOf(id);
    if (!facts) return false;
    return facts.links.some(
      (link) => link.kind === 'export' && link.star && this.#has(facts.ids.get(link.from), name, seen),
    );
  }

  #factsOf(id: string): Facts | undefined {
    const known = this.#facts.get(id);
    if (known) return known;
    const info = this.#build.getModuleInfo(id);
    if (!info?.code) return undefined;
    const code = withoutComments(info.code);
    const links = linksOf(code);
    const ids = idsOf(id, links, info.importedIds, (next, path, isSure = false) => {
      const names = links
        .filter(({ from }) => from === path)
        .flatMap((link) => link.names)
        .filter(({ there }) => there !== '*');
      const exports = this.#build.getModuleInfo(next)?.exports ?? [];
      // A module with `require` does not say its exports, and a star says that there are more.
      const isOpen = exports.length === 0 || exports.some((one) => one.startsWith('*'));
      if (isSure ? names.length === 0 : isOpen) return !isSure;
      return names.every(({ there }) => exports.includes(there));
    });
    const named = new Set(ids.values());
    const others = info.importedIds.filter((next) => !named.has(next));
    const locals = new Map(
      [...code.matchAll(localExport)]
        .flatMap(([, list = '']) => namesOf(list))
        .map(({ there, here }) => [here, there]),
    );
    // The build keeps each other index, and starts all modules behind it.
    const index = info.moduleSideEffects === false && others.length === 0 && isIndex(code);
    const facts = { links, index, ids, locals, others };
    this.#facts.set(id, facts);
    return facts;
  }
}

/** The modules that the page loads first: each start of the build that leads to this module, and what it needs. */
function firstOf(build: Build, id: string): Needs {
  const first = new Needs(build);
  const seen = new Set<string>();
  const open = [id];
  for (let next = open.pop(); next !== undefined; next = open.pop()) {
    if (seen.has(next)) continue;
    seen.add(next);
    const info = build.getModuleInfo(next);
    if (info?.isEntry) first.add(next);
    open.push(...(info?.importers ?? []), ...(info?.dynamicImporters ?? []));
  }
  return first;
}

/** The modules that `readAhead` put into its files in the present build. `nodaicStyles` looks at the finished files with it. */
const joined = new Set<string>();

/** One finished file. The part of the bundle of Rolldown that this file has. */
export interface FinishedFile {
  type: 'chunk' | 'asset';
  /** The files that it loads before it starts */
  imports?: string[];
  moduleIds?: string[];
}

/**
 * Files that need each other, if one of them is from `readAhead`: `a`, `b`, `a`. Then the code of one starts before the other one
 * is ready, and the bundler says nothing. A circle of other files is not from here, and it can be right.
 */
export function circleIn(bundle: Readonly<Record<string, FinishedFile>>): string[] | undefined {
  const start = Object.keys(bundle).filter((file) => bundle[file]?.moduleIds?.some((id) => joined.has(id)));
  for (const file of start) {
    /** From which file the way came to each one */
    const before = new Map<string, string>();
    const open = [file];
    for (let next = open.shift(); next !== undefined; next = open.shift())
      for (const needed of bundle[next]?.imports ?? []) {
        if (needed === file) {
          const way = [file];
          for (let one: string | undefined = next; one !== undefined && one !== file; one = before.get(one))
            way.unshift(one);
          return [file, ...way];
        }
        if (before.has(needed)) continue;
        before.set(needed, next);
        open.push(needed);
      }
  }
  return undefined;
}

/**
 * Joins what a page loads ahead, for `build.rolldownOptions.output.codeSplitting.groups` of Vite. Without it, each component is
 * a file of its own, and each file costs time while the person already uses the page.
 *
 * Give the modules that the application loads with `import()` when it has nothing to do, in their order. All their styles are
 * one file, and the code of each module is one file. What the page loads first stays where it is.
 */
export function readAhead(modules: readonly string[], options: ReadAheadOptions = {}): ReadAheadGroup[] {
  const { root = process.cwd(), not } = options;
  /** One time for each build. */
  const plans = new WeakMap<Build, { first: Needs; late: Needs[] }>();
  const planOf = (build: Build): { first: Needs; late: Needs[] } => {
    const known = plans.get(build);
    if (known) return known;
    const starts = modules.map((path) => {
      const id = join(root, path);
      // On Windows, a plugin can give the path with the other signs.
      const own = [id, id.replaceAll('/', '\\')].find((one) => build.getModuleInfo(one));
      if (own === undefined)
        throw new Error(`readAhead: the build has no module "${path}". Its path starts from "${root}".`);
      return own;
    });
    const plan = {
      first: starts.reduce((all, id) => {
        for (const one of firstOf(build, id).found) all.found.add(one);
        return all;
      }, new Needs(build)),
      late: starts.map((id) => new Needs(build, not).add(id)),
    };
    plans.set(build, plan);
    joined.clear();
    return plan;
  };
  const group = (name: string, takes: (id: string, build: Build) => boolean): ReadAheadGroup => ({
    name: (id, build) => {
      if (planOf(build).first.found.has(id) || !takes(id, build)) return null;
      joined.add(id);
      return name;
    },
    debugName: name,
    // What the first page has must not come into these files.
    includeDependenciesRecursively: false,
  });
  return [
    group('read-ahead', (id, build) => css.test(id) && planOf(build).late.some(({ found }) => found.has(id))),
    ...modules.map((path, at) =>
      group(
        slashes(path).replaceAll(/^.*\/|\.[^./]*$/g, ''),
        (id, build) => !css.test(id) && planOf(build).late[at]?.found.has(id) === true,
      ),
    ),
    // The styles of all other components that come late
    group('read-later', (id) => ownStyle.test(slashes(id))),
  ];
}
