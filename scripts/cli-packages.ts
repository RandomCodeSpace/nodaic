// Cross-compile from the same embedded files. Only the Linux release builder needs tar and zip.
import { execFileSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, readFileSync, writeFileSync, utimesSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { licenses } from './licenses.ts';
import { binaries, goTarget, manifest, root, systems } from './packages.ts';

const cli = join(root, 'cli');
const wrapper = join(root, 'packages/cli');
const pkg = manifest(wrapper);
export const version = pkg.version;
export const host = `cli-${process.platform}-${process.arch}`;

function makeArchive(folder: string, name: string, file: string): string {
  const windows = file.endsWith('.exe');
  const archive = `nodaic-${version}-${name.slice(4)}.${windows ? 'zip' : 'tar.gz'}`;
  const output = join(root, 'dist/release', archive);
  const files = [file, 'LICENSE', 'THIRD-PARTY-LICENSES.txt'];
  const options = { cwd: folder, env: { ...process.env, TZ: 'UTC' } };
  if (windows) {
    // ZIP uses local time and cannot store dates before 1980.
    for (const item of files) {
      chmodSync(join(folder, item), 0o644);
      utimesSync(join(folder, item), 315532800, 315532800);
    }
    const zip = join(folder, '..', archive);
    execFileSync('zip', ['-Xq', zip, ...files], options);
    copyFileSync(zip, output);
  } else {
    execFileSync(
      'tar',
      ['--owner=0', '--group=0', '--mtime=@0', '--mode=u+rw,go+r,go-w', '-czf', output, ...files],
      options,
    );
  }
  return createHash('sha256').update(readFileSync(output)).digest('hex') + '  ' + archive + '\n';
}

export async function cliPackages(stage: string, local: boolean): Promise<string[]> {
  const targets = systems.filter(({ name }) => !local || name === host);
  if (!targets.length) throw new Error(`Unsupported system: ${host}`);
  const checksums = [];
  const release = join(root, 'dist/release');
  if (!local) mkdirSync(release, { recursive: true });
  const notices = await licenses(stage, targets);
  for (const { os, cpu, name } of targets) {
    const folder = join(stage, name);
    mkdirSync(folder);
    const file = os === 'win32' ? 'nodaic.exe' : 'nodaic';
    execFileSync(
      'go',
      [
        'build',
        '-trimpath',
        '-buildvcs=false',
        '-ldflags',
        `-s -w -X main.version=${version}`,
        '-o',
        join(folder, file),
        '.',
      ],
      {
        cwd: cli,
        stdio: 'inherit',
        env: { ...process.env, ...goTarget(os, cpu) },
      },
    );
    copyFileSync(join(root, 'LICENSE'), join(folder, 'LICENSE'));
    writeFileSync(join(folder, 'THIRD-PARTY-LICENSES.txt'), notices);
    writeFileSync(
      join(folder, 'package.json'),
      JSON.stringify(
        {
          name: `@nodaic/${name}`,
          version,
          description: `Nodaic for ${os} on ${cpu}`,
          type: 'module',
          license: 'MIT',
          repository: pkg.repository,
          os: [os],
          cpu: [cpu],
          publishConfig: { access: 'public' },
        },
        null,
        2,
      ),
    );
    if (!local) checksums.push(makeArchive(folder, name, file));
  }
  if (!local) writeFileSync(join(release, 'SHA256SUMS'), checksums.join(''));

  // The platform packages do not exist on npm during development.
  const folder = join(stage, 'cli');
  mkdirSync(folder);
  // Git on Windows can write CRLF, and a program for Unix must not start with such a line.
  for (const file of ['README.md', 'nodaic.js'])
    writeFileSync(join(folder, file), readFileSync(join(wrapper, file), 'utf8').replaceAll('\r\n', '\n'));
  copyFileSync(join(root, 'LICENSE'), join(folder, 'LICENSE'));
  if (pkg.private) pkg.optionalDependencies = binaries(version);
  writeFileSync(join(folder, 'package.json'), JSON.stringify(pkg, null, 2));
  return targets.map(({ name }) => name);
}
