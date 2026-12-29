// Export outside the embedded folder. Go reads that folder when it builds the exporter.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './packages.ts';

const cwd = join(root, 'cli');
const data = execFileSync('go', ['run', '.', 'export', '-f', '../site/mkdocs.yml'], { cwd });
writeFileSync(join(cwd, 'internal/assets/files/knowledge.json.gz'), data);
