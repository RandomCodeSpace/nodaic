// Packs each package as for npm, and checks what an application gets.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const packages = join(import.meta.dirname, '../packages');
const target = mkdtempSync(join(tmpdir(), 'nodaic-'));

function run(folder: string, args: readonly string[]): void {
  execFileSync('pnpm', args, { cwd: folder, stdio: 'inherit' });
}

try {
  for (const name of readdirSync(packages)) {
    const folder = join(packages, name);
    const file = join(target, `${name}.tgz`);
    run(import.meta.dirname, ['exec', 'publint', '--strict', folder]);
    run(folder, ['pack', '--out', file]);
    // CSS files have no types.
    const styles = readdirSync(join(folder, 'dist')).filter((entry) => entry.endsWith('.css'));
    const exclude = styles.length > 0 ? ['--exclude-entrypoints', ...styles] : [];
    run(import.meta.dirname, ['exec', 'attw', file, '--profile', 'esm-only', ...exclude]);
  }
} finally {
  rmSync(target, { recursive: true });
}
