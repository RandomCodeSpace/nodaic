// Prepare only packages for npm. They stay private in the repository.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { binaries, manifest, packages, root } from './packages.ts';

const version = /^v(\d+\.\d+\.\d+(?:-[\w.]+)?)$/.exec(process.argv[2] ?? '')?.[1];
if (!version) throw new Error('Give a version, for example v0.1.0.');

for (const name of packages) {
  const folder = join(root, 'packages', name);
  const pkg = manifest(folder);
  pkg.version = version;
  delete pkg.private;
  if (name === 'cli') pkg.optionalDependencies = binaries(version);
  writeFileSync(join(folder, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');
}
