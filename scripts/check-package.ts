// Packs each package as for npm, checks the files, and builds an application with them.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const packages = readdirSync(join(root, 'packages'));
const target = mkdtempSync(join(tmpdir(), 'nodaic-'));

function run(folder: string, args: readonly string[]): void {
  execFileSync('pnpm', args, { cwd: folder, stdio: 'inherit' });
}

function version(text: string, name: string): string {
  const found = new RegExp(`['"]?${name}['"]?: ['"]?([\\d.]+)`).exec(text)?.[1];
  if (!found) throw new Error(`No version of ${name}.`);
  return found;
}

/** Installs the packed files in an application with this version of React, and builds it. */
function application(react: string, types: string): void {
  const folder = join(target, `react-${react}`);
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
  writeFileSync(join(folder, 'pnpm-workspace.yaml'), JSON.stringify({ packages: ['.'], overrides: files }));
  run(folder, ['install', '--silent', '--no-frozen-lockfile']);
  run(folder, ['exec', 'tsc']);
  run(folder, ['exec', 'vite', 'build', '--logLevel', 'warn', '--outDir', 'application']);
  run(folder, ['exec', 'nodaic-docs', 'build']);
  const page = readFileSync(join(folder, 'dist/index.html'), 'utf8');
  if (!page.includes('>Hello</button>')) throw new Error('The documentation has no example.');
}

try {
  for (const name of packages) {
    const folder = join(root, 'packages', name);
    const file = join(target, `${name}.tgz`);
    run(root, ['exec', 'publint', '--strict', folder]);
    run(folder, ['pack', '--out', file]);
    // CSS files have no types.
    const styles = readdirSync(join(folder, 'dist')).filter((entry) => entry.endsWith('.css'));
    const exclude = styles.length > 0 ? ['--exclude-entrypoints', ...styles] : [];
    run(root, ['exec', 'attw', file, '--profile', 'esm-only', ...exclude]);
  }
  application('18.3.1', '^18.3.0');
  application('19', '^19.0.0');
} finally {
  rmSync(target, { recursive: true });
}
