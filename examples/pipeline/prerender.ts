// Puts the HTML of each page into its built file, as a server does it.
import { readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dist = join(import.meta.dirname, 'dist');
const server = join(dist, 'server');

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the build made this file from src/server.tsx
const { render } = (await import(pathToFileURL(join(server, 'server.js')).href)) as {
  render: () => Record<string, string>;
};
for (const [file, body] of Object.entries(render())) {
  const page = join(dist, file);
  const html = await readFile(page, 'utf8');
  await writeFile(
    page,
    html.replace('<!--app-->', () => body),
  );
}
await rm(server, { recursive: true });
