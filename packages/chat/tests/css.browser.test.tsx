// The files for each part must give the same design as the complete files.
import * as ui from '@nodaic/ui';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, expect, inject, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import paper from '../../ui/src/looks/paper.css?inline';
import { changes, componentsIn, design, fileOf, joinFiles } from '../../ui/tests/single-files.ts';
import * as chat from '../src/index.ts';
import { parts } from './parts.tsx';

const files = inject('chatCss');
const own = new Map<unknown, string>(Object.entries(chat).map(([name, value]) => [value, name]));
const other = new Map<unknown, string>(Object.entries(ui).map(([name, value]) => [value, name]));
const sheet = document.createElement('style');
const look = document.createElement('style');
look.textContent = paper;

beforeEach(async () => {
  document.head.append(sheet, look);
  document.documentElement.dataset['ndScheme'] = 'light';
  // A spinner that blinks has two looks.
  document.documentElement.dataset['ndMotion'] = 'none';
  await page.viewport(1200, 900);
});

afterEach(() => {
  sheet.remove();
  look.remove();
  delete document.documentElement.dataset['ndMotion'];
});

/** A message that is out of view gets its real height two frames after its first display. */
const settled = (): Promise<void> =>
  new Promise((done) => {
    requestAnimationFrame(() => requestAnimationFrame(() => done()));
  });

test.each(Object.entries(parts) as [string, ReactElement][])(
  '%s has the same design with only its files',
  async (_, part) => {
    sheet.textContent = joinFiles(['@nodaic/ui/styles.css', 'styles.css'], files);
    await render(part);
    await settled();
    const wanted = design();
    const used = [...componentsIn(part, own)].map(fileOf);
    const below = [...componentsIn(part, other)].map((name) => `@nodaic/ui/css/${fileOf(name)}`);
    sheet.textContent = joinFiles(['@nodaic/ui/css/page.css', ...used, ...below], files);
    await settled();
    expect(changes(wanted)).toBe('');
  },
);
