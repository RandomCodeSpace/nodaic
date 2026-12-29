// Writes the complete CSS file, and one file for each component, to `dist`.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildCss, compileCss } from '../../../scripts/build-css.ts';
import { chat, cssFiles } from '../../../scripts/css-parts.ts';

const root = join(import.meta.dirname, '..');
const folder = join(root, 'dist/css');

await buildCss(root, [['src/styles.css', 'styles.css']]);
await mkdir(folder, { recursive: true });
for (const [name, css] of cssFiles(compileCss, chat)) await writeFile(join(folder, name), css);
