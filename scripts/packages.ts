import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const root = join(import.meta.dirname, '..');

export function manifest(folder: string): {
  version: string;
  private?: boolean;
  publishConfig?: object;
  repository: object;
  optionalDependencies?: Record<string, string>;
} {
  return JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
}

export const packages = readdirSync(join(root, 'packages')).filter(
  (name) => manifest(join(root, 'packages', name)).publishConfig,
);

export const systems = ['darwin', 'linux', 'win32'].flatMap((os) =>
  ['arm64', 'x64'].map((cpu) => ({ os, cpu, name: `cli-${os}-${cpu}` })),
);

export function binaries(version: string): Record<string, string> {
  return Object.fromEntries(systems.map(({ name }) => [`@nodaic/${name}`, version]));
}

export function goTarget(os: string, cpu: string) {
  return { CGO_ENABLED: '0', GOOS: os === 'win32' ? 'windows' : os, GOARCH: cpu === 'x64' ? 'amd64' : cpu };
}
