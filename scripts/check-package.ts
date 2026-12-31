// Packs each package as for npm, checks the files, and builds an application with them.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cliPackages, host, version as cliVersion } from './cli-packages.ts';
import { packages, root, systems } from './packages.ts';

const local = process.argv.includes('--host');
const target = join(root, 'dist/npm');
mkdirSync(target, { recursive: true });
const stage = mkdtempSync(join(tmpdir(), 'nodaic-'));
const pnpm = process.env.npm_execpath ?? 'pnpm';

function run(folder: string, args: readonly string[]): void {
  execFileSync(pnpm, args, { cwd: folder, stdio: 'inherit' });
}

function version(text: string, name: string): string {
  const found = new RegExp(`['"]?${name}['"]?: ['"]?([\\d.]+)`).exec(text)?.[1];
  if (!found) throw new Error(`No version of ${name}.`);
  return found;
}

/** The plugin for Vite brings the styles of a component with its code: the first file has the button, and not the step. */
function checkStyles(folder: string): void {
  run(folder, ['exec', 'vite', 'build', '--logLevel', 'warn', '--config', 'styles/vite.config.ts']);
  const assets = join(folder, 'styles/dist/assets');
  const styles = readdirSync(assets)
    .filter((file) => file.endsWith('.css'))
    .map((file) => readFileSync(join(assets, file), 'utf8'));
  const first = styles.find((css) => css.includes('.nd-button'));
  const later = styles.find((css) => css.includes('.nd-work-line'));
  if (!first || !later || first === later || first.includes('.nd-spinner '))
    throw new Error('The plugin does not divide the styles.');
  const fonts = readdirSync(assets).filter((file) => file.startsWith('icons-') && file.endsWith('.woff2'));
  const own = ['icons.woff2', 'icons-thin.woff2'].map((file) =>
    readFileSync(join(root, 'packages/ui/src/styles', file)),
  );
  if (
    fonts.length !== own.length ||
    !fonts.every(
      (file) => first.includes(file) && own.some((font) => font.equals(readFileSync(join(assets, file)))),
    )
  )
    throw new Error('The style sheet of the icon must load its font from a file.');
  // The rule of the button itself, and not one for a button in a different part, for example `.nd-late .nd-button`
  const button = /(?:^|[{}])\s*\.nd-button\s*\{/;
  if (!button.test(first) || button.test(later) || later.includes('@import') || first.includes('@import'))
    throw new Error('The styles of the plugin are there two times.');
}

/** Installs the packed files in an application with this version of React, and builds it. */
function application(react: string, types: string): void {
  const folder = join(stage, `react-${react}`);
  cpSync(join(root, 'tests/application'), folder, { recursive: true });
  // The versions of the tools are the same as in the repository.
  const own = readFileSync(join(root, 'package.json'), 'utf8');
  const workspace = readFileSync(join(root, 'pnpm-workspace.yaml'), 'utf8');
  const files = Object.fromEntries(packages.map((name) => [`@nodaic/${name}`, `file:../${name}.tgz`]));
  writeFileSync(
    join(folder, 'package.json'),
    JSON.stringify({
      private: true,
      type: 'module',
      packageManager: /"packageManager": "([^"]+)"/.exec(own)?.[1],
      dependencies: { ...files, react, 'react-dom': react },
      devDependencies: {
        '@types/react': types,
        '@types/react-dom': types,
        typescript: version(own, 'typescript'),
        vite: version(workspace, 'vite'),
      },
    }),
  );
  // The packages are not on npm, so a package that needs another one must also get the file.
  const platforms = Object.fromEntries(
    systems.map(({ name }) => [`@nodaic/${name}`, name === host ? `file:../${name}.tgz` : '-']),
  );
  writeFileSync(
    join(folder, 'pnpm-workspace.yaml'),
    JSON.stringify({ packages: ['.'], overrides: { ...files, ...platforms } }),
  );
  run(folder, ['install', '--silent', '--no-frozen-lockfile']);
  run(folder, ['exec', 'tsc']);
  run(folder, ['exec', 'vite', 'build', '--logLevel', 'warn', '--outDir', 'application']);
  checkStyles(folder);
  run(folder, ['exec', 'node', 'development.mjs']);
  const actual = execFileSync(pnpm, ['exec', 'nodaic', 'version'], { cwd: folder, encoding: 'utf8' }).trim();
  if (actual !== cliVersion) throw new Error(`Expected ${cliVersion}, got ${actual}.`);
  run(folder, ['exec', 'nodaic', 'build']);
  const page = readFileSync(join(folder, 'dist/index.html'), 'utf8');
  // esbuild makes one file of the examples. If a part loads later, it starts a shared file only for an index with
  // side effects (see `sideEffects` of `ui`). Without that, the button is `undefined`.
  if (!page.includes('>Hello</button>')) throw new Error('The documentation has no example.');
}

try {
  const platforms = await cliPackages(stage, local);
  for (const name of [...platforms, ...packages]) {
    const command = name === 'cli' || platforms.includes(name);
    const folder = command ? join(stage, name) : join(root, 'packages', name);
    const file = join(target, `${name}.tgz`);
    run(folder, ['pack', '--out', file]);
    run(root, ['exec', 'publint', '--strict', file]);
    if (!command || name === 'cli' || name === host) cpSync(file, join(stage, `${name}.tgz`));
    if (command) continue;
    // CSS files have no types.
    const styles = readdirSync(join(folder, 'dist')).filter((entry) => entry.endsWith('.css'));
    const exclude = styles.length > 0 ? ['--exclude-entrypoints', ...styles] : [];
    run(root, ['exec', 'attw', file, '--profile', 'esm-only', ...exclude]);
  }
  if (!local) application('18.3.1', '^18.3.0');
  application('19', '^19.0.0');
} finally {
  rmSync(stage, { recursive: true });
}
