// Writes the CSS files, one file for each component and the fonts of the package to `dist`.
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { buildCss, compileCss, minifyCss } from '../../../scripts/build-css.ts';
import { cssFiles } from '../../../scripts/css-parts.ts';

const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist');
const require = createRequire(import.meta.url);

await buildCss(root, [
  ['src/looks/paper.css', 'paper.css'],
  ['src/looks/transit.css', 'transit.css'],
]);

// The complete sheet is one folder above the sheet for icons.
const icons = /\.\.\/styles\/(?=icons[\w-]*\.woff2)/g;
await writeFile(
  join(dist, 'styles.css'),
  compileCss(join(root, 'src/styles/index.css')).replace(icons, './fonts/'),
);
await mkdir(join(dist, 'css'), { recursive: true });
for (const [name, css] of cssFiles(compileCss))
  await writeFile(join(dist, 'css', name), css.replace(icons, '../fonts/'));

await mkdir(join(dist, 'fonts'), { recursive: true });
for (const file of ['icons.woff2', 'icons-thin.woff2'])
  await cp(join(root, 'src/styles', file), join(dist, 'fonts', file));

// The fonts of each look. The code font has no italic.
for (const [look, fonts] of [
  ['paper', { figtree: ['index.css', 'wght-italic.css'], 'jetbrains-mono': ['index.css'] }],
  ['transit', { overpass: ['index.css', 'wght-italic.css'], 'overpass-mono': ['index.css'] }],
] as const) {
  let css = '';
  for (const [font, sheets] of Object.entries(fonts)) {
    const folder = dirname(require.resolve(`@fontsource-variable/${font}/index.css`));
    const files = new Set<string>();
    for (const sheet of sheets) {
      css += (await readFile(join(folder, sheet), 'utf8')).replaceAll(
        /url\(\.\/files\/([\w-]+\.woff2)\)/g,
        (_, file: string) => {
          files.add(file);
          return `url(./fonts/${file})`;
        },
      );
    }
    if (files.size === 0) throw new Error(`No font files in ${font}.`);
    await Promise.all([...files].map((file) => cp(join(folder, 'files', file), join(dist, 'fonts', file))));
    await cp(join(folder, 'LICENSE'), join(dist, 'fonts', `${font}-LICENSE`));
  }
  await writeFile(join(dist, `${look}-fonts.css`), minifyCss(css, `${look}-fonts.css`));
}
