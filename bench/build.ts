// Makes a page for a measure from the sources: React for production, and the CSS as the build of a package makes it.
import { join } from 'node:path';
import { build, type Plugin } from 'vite';
import { compileCss } from '../scripts/build-css.ts';

const styles: Plugin = {
  name: 'nodaic-css',
  enforce: 'pre',
  load: (id) =>
    /\/packages\/\w+\/src\/(?:styles\/index|styles|looks\/paper)\.css$/.test(id) ? compileCss(id) : null,
};

/** The files of the page, by name. `page.js` and `page.css` are always there. */
export async function buildPage(entry: string): Promise<Map<string, string | Uint8Array>> {
  const result = await build({
    configFile: false,
    root: import.meta.dirname,
    base: './',
    mode: 'production',
    logLevel: 'error',
    plugins: [styles],
    // A test has a different `NODE_ENV`, and would get React for development.
    define: { 'process.env.NODE_ENV': '"production"' },
    oxc: { jsx: { runtime: 'automatic', development: false } },
    build: {
      write: false,
      // The names of the functions stay, so that a message can tell who started a timer.
      minify: false,
      cssMinify: false,
      cssCodeSplit: false,
      modulePreload: false,
      rolldownOptions: {
        input: join(import.meta.dirname, entry),
        output: {
          codeSplitting: false,
          entryFileNames: 'page.js',
          assetFileNames: ({ names }) => (names[0]?.endsWith('.css') ? 'page.css' : '[name][extname]'),
        },
      },
    },
  });
  const outputs = Array.isArray(result) ? result : 'output' in result ? [result] : [];
  return new Map(
    outputs
      .flatMap(({ output }) => output)
      .map((file) => [file.fileName, file.type === 'chunk' ? file.code : file.source]),
  );
}
