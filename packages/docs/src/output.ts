import { globSync } from 'node:fs';
import { posix, relative, resolve, sep } from 'node:path';
import { graph, styleUrl, type DocsConfig } from './config.ts';
import type { Page } from './markdown.ts';

export function markdownUrl(url: string) {
  return url === '/' ? '/index.md' : url.slice(0, -1) + '.md';
}

export function pageFiles(url: string) {
  return { html: decodeURIComponent(url) + 'index.html', markdown: decodeURIComponent(markdownUrl(url)) };
}

/** Check file and directory conflicts before Vite creates the output folder. */
export function checkOutputs(
  root: string,
  config: DocsConfig,
  pages: Page[],
  images: Map<string, string>,
  issues: string[],
) {
  const files = new Set<string>();
  const folders = new Set<string>();
  function reserve(path: string, source: string, directory = false) {
    if (files.has(path) || (!directory && folders.has(path))) {
      issues.push(source + ':1: Rename the page or file. The output already uses ' + path + '.');
      return;
    }
    (directory ? folders : files).add(path);
    for (let parent = posix.dirname(path); parent !== '/'; parent = posix.dirname(parent)) {
      if (files.has(parent)) {
        issues.push(source + ':1: Rename the page or folder. The output needs ' + parent + ' as a file.');
        break;
      }
      folders.add(parent);
    }
  }
  for (const path of [
    '/404.html',
    '/search.json',
    '/assets/boot.js',
    '/assets/client.js',
    '/assets/style.css',
  ])
    reserve(path, 'docs.config.ts');
  for (const name of new Set([graph, ...Object.keys(config.styles ?? {})]))
    reserve(styleUrl(name), 'docs.config.ts');
  const publicDir = resolve(root, 'public');
  for (const entry of globSync('**/*', { cwd: publicDir, withFileTypes: true })) {
    const path = '/' + relative(publicDir, resolve(entry.parentPath, entry.name)).split(sep).join('/');
    reserve(path, 'public' + path, entry.isDirectory());
  }
  for (const key of images.keys()) reserve('/images/' + key.split(sep).join('/'), key);
  for (const page of pages) for (const path of Object.values(pageFiles(page.url))) reserve(path, page.file);
}
