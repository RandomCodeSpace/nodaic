// Writes the CSS file of the package to `dist`.
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { bundle } from 'lightningcss';

const root = join(import.meta.dirname, '..');

// The same browsers as in packages/ui.
const version = (major: number, minor = 0): number => (major << 16) | (minor << 8);
const { code } = bundle({
  filename: join(root, 'src/styles.css'),
  minify: true,
  targets: {
    chrome: version(111),
    edge: version(111),
    firefox: version(128),
    safari: version(16, 4),
    ios_saf: version(16, 4),
  },
});
await writeFile(join(root, 'dist/styles.css'), code);
