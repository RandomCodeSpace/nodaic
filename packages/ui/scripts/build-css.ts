// Writes the CSS files and the fonts of the package to `dist`.
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { bundle, transform } from 'lightningcss';

const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist');
const require = createRequire(import.meta.url);

// The oldest browsers that Nodaic supports. Each version has 8 bits: major, minor, patch.
const version = (major: number, minor = 0): number => (major << 16) | (minor << 8);
const targets = {
  chrome: version(111),
  edge: version(111),
  firefox: version(128),
  safari: version(16, 4),
  ios_saf: version(16, 4),
};

await mkdir(join(dist, 'fonts'), { recursive: true });

for (const [from, to] of [
  ['src/styles/index.css', 'styles.css'],
  ['src/looks/paper.css', 'paper.css'],
  ['src/looks/transit.css', 'transit.css'],
] as const) {
  const { code } = bundle({ filename: join(root, from), minify: true, targets });
  await writeFile(join(dist, to), code);
}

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
  const { code } = transform({ filename: `${look}-fonts.css`, code: Buffer.from(css), minify: true });
  await writeFile(join(dist, `${look}-fonts.css`), code);
}
