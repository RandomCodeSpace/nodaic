// Compiles the CSS of a package for the oldest browsers that Nodaic supports. Each package uses this file.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { bundle, transform } from 'lightningcss';
import { closeCss } from './closed-css.ts';

// Each version has 8 bits: major, minor, patch.
const version = (major: number, minor = 0): number => (major << 16) | (minor << 8);
const targets = {
  chrome: version(111),
  edge: version(111),
  firefox: version(128),
  safari: version(16, 4),
  ios_saf: version(16, 4),
};

/** Writes each file to `dist`, in one piece. A pair is the source and its name in `dist`. */
export async function buildCss(
  packageFolder: string,
  files: readonly (readonly [from: string, to: string])[],
): Promise<void> {
  for (const [from, to] of files) {
    const target = join(packageFolder, 'dist', to);
    const filename = join(packageFolder, from);
    const css = closeCss(bundle({ filename }).code.toString(), filename);
    const { code } = transform({ filename, code: Buffer.from(css), minify: true, targets });
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, code);
  }
}

/** Removes what a browser does not need. */
export function minifyCss(css: string, filename: string): Uint8Array {
  return transform({ filename, code: Buffer.from(css), minify: true }).code;
}

// `node ../../scripts/build-css.ts` builds the one CSS file of a small package.
if (import.meta.main) await buildCss(process.cwd(), [['src/styles.css', 'styles.css']]);
