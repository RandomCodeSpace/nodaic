// Writes the CSS file of the package to `dist`.
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { bundle } from 'lightningcss';

const root = join(import.meta.dirname, '..');

// The oldest browsers that Nodaic supports, as in `packages/ui`. Each version has 8 bits.
const version = (major: number, minor = 0): number => (major << 16) | (minor << 8);
const targets = {
  chrome: version(111),
  edge: version(111),
  firefox: version(128),
  safari: version(16, 4),
  ios_saf: version(16, 4),
};

const { code } = bundle({ filename: join(root, 'src/styles/index.css'), minify: true, targets });
await writeFile(join(root, 'dist/styles.css'), code);
