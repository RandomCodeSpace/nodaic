import { circleIn, type FinishedFile } from './read-ahead.ts';
import { styleFiles } from './style-files.ts';

export { readAhead, type ReadAheadGroup, type ReadAheadOptions } from './read-ahead.ts';

/** The part of a Vite plugin that this one has. So the types need no Vite. */
export interface NodaicStylesPlugin {
  name: string;
  enforce: 'pre';
  config: (config?: { root?: string }) => { optimizeDeps: { exclude: string[]; include: string[] } };
  transform: (code: string, id: string) => { code: string; map: null } | undefined;
  generateBundle: (
    this: { error: (message: string) => never },
    options: unknown,
    bundle: Record<string, FinishedFile>,
  ) => void;
}

type Package = keyof typeof styleFiles;

// It runs in the build of an application. The types of Node are not here, because all other code of this package is for a browser.
declare const process: {
  cwd: () => string;
  getBuiltinModule?: (name: 'node:module') => {
    createRequire: (folder: string) => { resolve: (name: string) => string };
  };
};

/** What `@nodaic/chat/markdown` needs. Without the package, Vite would warn about each name. */
function forMarkdown(root: string): string[] {
  try {
    process.getBuiltinModule?.('node:module').createRequire(`${root}/`).resolve('@nodaic/chat/markdown');
  } catch {
    return [];
  }
  return [
    'mdast-util-from-markdown',
    'mdast-util-gfm',
    'micromark-extension-gfm',
    'highlight.js/lib/common',
    'katex',
  ].map((name) => `@nodaic/chat > ${name}`);
}

// From npm, or linked to the folder of the repository, which can be a worktree
const component =
  /[/\\](?:@nodaic|nodaic[/\\](?:[\w.-]+[/\\])?packages)[/\\](ui|chat)[/\\]dist[/\\]components[/\\]([\w-]+)\.js$/;
const style =
  /[/\\](?:@nodaic|nodaic[/\\](?:[\w.-]+[/\\])?packages)[/\\](?:ui|chat)[/\\]dist[/\\]css[/\\][\w-]+\.css$/;

function needsOf(from: Package, name: string): string | undefined {
  const files: Readonly<Record<string, string>> = styleFiles[from];
  return Object.hasOwn(files, name) ? files[name] : undefined;
}

/** Each style file that a component needs, also through a different one. `ui/tone` is `tone.css` of `@nodaic/ui`. */
function allOf(from: Package, name: string): string[] {
  const found = new Set<string>();
  const add = (place: Package, file: string): void => {
    const key = `${place}/${file}`;
    if (found.has(key)) return;
    found.add(key);
    for (const next of needsOf(place, file)?.split(' ') ?? [])
      if (next.startsWith('ui/')) add('ui', next.slice(3));
      else if (next) add(place, next);
  };
  add(from, name);
  return [...found].toReversed();
}

/**
 * Loads the styles of each component together with its code, for `@nodaic/ui` and `@nodaic/chat`. A component that loads
 * later brings its styles later. Then the application needs only a look, for example `@nodaic/ui/paper.css`, and
 * `@nodaic/ui/css/page.css`.
 *
 * It stops the build if a file of `readAhead` and a different file need each other.
 */
export function nodaicStyles(): NodaicStylesPlugin {
  return {
    name: 'nodaic-styles',
    enforce: 'pre',
    // The server for the development must not join these files before the plugin sees them. So it does not see either what they
    // need, and a package in the old form (CommonJS) would come to the browser as it is. With pnpm, only this way of names
    // finds the ones below.
    config: ({ root = process.cwd() } = {}) => ({
      optimizeDeps: {
        exclude: ['@nodaic/ui', '@nodaic/chat'],
        include: [
          'react',
          'react/jsx-runtime',
          'react-dom',
          '@nodaic/ui > @base-ui/react > use-sync-external-store/shim',
          '@nodaic/ui > @base-ui/react > use-sync-external-store/shim/with-selector',
          ...forMarkdown(root),
        ],
      },
    }),
    transform(code, id) {
      const [path = ''] = id.split('?', 1);
      const [, from, name] = component.exec(path) ?? [];
      if ((from === 'ui' || from === 'chat') && name !== undefined && needsOf(from, name) !== undefined) {
        const imports = allOf(from, name).map((file) => {
          const [place, one = ''] = file.split('/', 2);
          return `import '${place === from ? '..' : '@nodaic/ui'}/css/${one}.css';`;
        });
        // In the first line, so that each line keeps its number.
        return { code: imports.join('') + code, map: null };
      }
      // Each file is a module of its own now, so it must not bring the others again.
      if (style.test(path)) return { code: code.replaceAll(/@import '[^']+';\n?/g, ''), map: null };
      return undefined;
    },
    generateBundle(_, bundle) {
      const circle = circleIn(bundle);
      if (!circle) return;
      this.error(
        `readAhead: these files need each other, so their code would not start: ${circle.join(' -> ')}. ` +
          'Look at your own groups before readAhead, and at its option "not": a module must not go away from what needs it.',
      );
    },
  };
}
