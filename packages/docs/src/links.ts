import { existsSync, realpathSync, statSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { basePath, type DocsConfig } from './config.ts';
import type { Page } from './markdown.ts';

export function inside(root: string, path: string) {
  return (
    path.startsWith(root + sep) &&
    existsSync(root) &&
    existsSync(path) &&
    statSync(path).isFile() &&
    realpathSync(path).startsWith(realpathSync(root) + sep)
  );
}

export function links(root: string, config: DocsConfig, pages: Page[]) {
  const base = basePath(config);
  const docs = resolve(root, 'docs');
  const publicDir = resolve(root, 'public');
  const examples = resolve(root, 'examples');
  const components = resolve(root, config.components);
  const images = new Map<string, string>();
  const files = new Map(pages.map((page) => [resolve(docs, page.file), page]));
  const routes = new Map<string, Page>();
  for (const page of pages) {
    const duplicate = routes.get(page.url);
    if (duplicate) page.report(1, 'Rename the page. It has the same address as ' + duplicate.file + '.');
    routes.set(page.url, page);
  }

  function target(page: Page, raw: string, image: boolean, alone: boolean) {
    if (!raw || raw !== raw.trim() || raw.includes('\\') || /\p{Cc}/u.test(raw) || raw.startsWith('//'))
      throw new Error('Use a local path or a valid URL.');
    const url = new URL(raw, config.url);
    if (!['http:', 'https:', 'mailto:'].includes(url.protocol))
      throw new Error('Use an HTTP, HTTPS or email link.');
    if (url.origin !== new URL(config.url).origin) {
      if (image) throw new Error('Use a local image.');
      return { href: url.href };
    }
    const path = decodeURIComponent(raw.split(/[?#]/, 1)[0] ?? '');
    const hash = decodeURIComponent(url.hash.slice(1));
    const dir = dirname(resolve(docs, page.file));
    const local = path.startsWith('/') ? resolve(docs, '.' + path) : resolve(dir, path);
    // A props type can also be in a `.ts` file. An example is always a `.tsx` file.
    const source = path.endsWith('.tsx') || (hash && path.endsWith('.ts'));
    if (alone && !image && source && !path.startsWith('/') && !url.search) {
      if (hash && inside(components, local)) return { props: local, name: hash, components };
      if (!hash && inside(examples, local))
        return { example: local, key: '/examples/' + relative(examples, local).split(sep).join('/') };
      throw new Error('Check the TSX file. Link to an example or to a component with #Props.');
    }
    const web = new URL(raw, new URL(page.url, config.url));
    const pathname =
      base && web.pathname.startsWith(base + '/') ? web.pathname.slice(base.length) : web.pathname;
    const route = pathname.replace(/\/?$/, '/');
    const dest = !path ? page : (files.get(local) ?? routes.get(route));
    if (!image && dest) {
      if (hash && hash !== dest.titleId && !dest.headings.some((h) => h.id === hash))
        throw new Error('Link to an existing heading in ' + dest.file + '. Check #' + hash + '.');
      return { href: base + dest.url + url.search + url.hash };
    }
    if (image && inside(docs, local) && /\.(?:png|jpe?g|webp|avif|gif)$/i.test(path)) {
      const key = relative(docs, local);
      images.set(key, local);
      return { href: base + '/images/' + key.split(sep).map(encodeURIComponent).join('/') };
    }
    const asset = resolve(publicDir, '.' + decodeURIComponent(pathname));
    if (inside(publicDir, asset)) return { href: base + pathname + web.search + web.hash };
    throw new Error('Check the link or add the missing file ' + raw + '.');
  }
  return { target, images };
}
