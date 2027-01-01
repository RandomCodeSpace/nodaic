import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'vite';
import { goTarget, root, type systems } from './packages.ts';

export async function licenses(stage: string, targets: typeof systems): Promise<string> {
  const notices = new Map<string, string>();
  const cwd = join(root, 'cli');
  const go = execFileSync('go', ['env', 'GOROOT'], { cwd, encoding: 'utf8' }).trim();
  // Homebrew puts the license beside the folder of Go.
  const goLicense = [join(go, 'LICENSE'), join(go, '../LICENSE')].find((file) => existsSync(file));
  if (!goLicense) throw new Error(`No license of Go in ${go}.`);
  notices.set('Go', readFileSync(goLicense, 'utf8'));
  execFileSync('go', ['install', 'github.com/google/go-licenses/v2@v2.0.1'], {
    cwd,
    env: { ...process.env, GOBIN: stage },
    stdio: 'inherit',
  });
  for (const { os, cpu } of targets) {
    const report = execFileSync(
      join(stage, 'go-licenses'),
      [
        'report',
        '--ignore',
        'github.com/RandomCodeSpace/nodaic/cli',
        '--template',
        join(root, 'scripts/licenses.tmpl'),
        '.',
      ],
      { cwd, env: { ...process.env, ...goTarget(os, cpu) }, encoding: 'utf8' },
    );
    for (const line of report.trim().split(/\r?\n/)) {
      const [name, version, license, path] = line.split('\t');
      if (!name || !path || !license || license === 'Unknown') throw new Error(`Unknown Go license: ${line}`);
      notices.set(`${name}@${version}`, readFileSync(path, 'utf8'));
    }
  }

  // Ask Vite for the packages in the four entry points of packages/docs/scripts/assets.ts.
  // This pass only reads the module graph and the license report. It writes no assets.
  const docs = join(root, 'packages/docs');
  const input = ['boot.ts', 'client.ts', 'code.ts', 'mermaid.tsx'].map((file) => join(docs, 'src', file));
  const result = await build({
    root: docs,
    configFile: false,
    logLevel: 'error',
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
      write: false,
      minify: false,
      license: { fileName: 'licenses.json' },
      rolldownOptions: { input },
    },
  });
  const report = [result]
    .flat()
    .find((item) => 'output' in item)
    ?.output.find((file) => file.fileName === 'licenses.json');
  if (report?.type !== 'asset' || typeof report.source !== 'string')
    throw new Error('No JavaScript licenses.');
  const entries: { name: string; version: string; identifier: string; text: string }[] = JSON.parse(
    report.source,
  );
  if (!entries.length) throw new Error('No JavaScript packages.');
  for (const entry of entries) {
    if (entry.identifier !== 'MIT' || !entry.text?.trim())
      throw new Error(`Check the license of ${entry.name}.`);
    notices.set(`${entry.name}@${entry.version}`, entry.text);
  }

  // Vite does not list fonts in its JavaScript report.
  const fonts = join(root, 'packages/ui/node_modules/@fontsource-variable');
  for (const file of readdirSync(join(cwd, 'internal/assets/files/site'))) {
    if (!file.endsWith('.woff2')) continue;
    // The icon fonts are part of this project and have its license.
    if (
      /^icons(?:-thin)?\.woff2$/.test(file) &&
      readFileSync(join(cwd, 'internal/assets/files/site', file)).equals(
        readFileSync(join(root, 'packages/ui/src/styles', file)),
      )
    )
      continue;
    const name = readdirSync(fonts).find((font) => existsSync(join(fonts, font, 'files', file)));
    if (!name) throw new Error(`Unknown font: ${file}`);
    const license = readFileSync(join(fonts, name, 'LICENSE'), 'utf8');
    if (!license.includes('SIL OPEN FONT LICENSE Version 1.1'))
      throw new Error(`Check the license of ${name}.`);
    notices.set(`@fontsource-variable/${name}`, license);
  }
  return [...notices.keys()]
    .toSorted()
    .map((key) => `${key}\n\n${notices.get(key)?.trim()}\n`)
    .join('\n');
}
