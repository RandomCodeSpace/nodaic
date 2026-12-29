import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { toString } from 'mdast-util-to-string';
import MiniSearch from 'minisearch';
import { compile, type LoadExample } from './compiler.tsx';
import { basePath, type DocsConfig } from './config.ts';
import { pageFiles } from './output.ts';
import { html } from './page.tsx';
import { searchOptions } from './search.ts';

export async function generate(root: string, config: DocsConfig, load: LoadExample, dev: boolean) {
  const { pages, images } = await compile(root, config, load);
  const mark = config.mark ? await load(join(root, config.mark)) : undefined;
  const files = new Map<string, string>();
  for (const [i, page] of pages.entries()) {
    const paths = pageFiles(page.url);
    files.set(paths.html, html(config, pages, i, dev, mark));
    files.set(paths.markdown, page.source);
  }
  const search = new MiniSearch(searchOptions);
  search.addAll(
    pages.map((page) => ({
      id: basePath(config) + page.url,
      title: page.title,
      description: page.description,
      text: toString(page.tree),
    })),
  );
  files.set('/search.json', JSON.stringify(search));
  files.set('/404.html', html(config, pages, -1, dev, mark));
  return () => {
    const dist = join(root, 'dist');
    for (const [name, text] of files) {
      const path = join(dist, name);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, text);
    }
    for (const [name, path] of images) {
      const out = join(dist, 'images', name);
      mkdirSync(dirname(out), { recursive: true });
      copyFileSync(path, out);
    }
  };
}
