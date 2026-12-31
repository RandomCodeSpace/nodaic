import { globSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { parse, Rule, type Container } from 'postcss';
import parser from 'postcss-selector-parser';
import { expect, test } from 'vitest';
import { compileCss } from '../../../scripts/build-css.ts';

const packages = join(import.meta.dirname, '../..');
const read = (file: string): string => readFileSync(join(packages, file), 'utf8');
const sheets = globSync('{ui,chat,table,dates,graph}/src/**/*.css', { cwd: packages });
/** This rule has a box that scrolls. */
const scrolls = (container: Container): boolean =>
  Boolean(
    container.nodes?.some(
      (node) =>
        node.type === 'decl' &&
        /^overflow(?:-[xy])?$/.test(node.prop) &&
        /\b(?:auto|scroll)\b/.test(node.value),
    ),
  );

test('each part that scrolls says which bar it has', () => {
  const without: string[] = [];
  for (const file of sheets)
    parse(read(file)).walkRules((rule) => {
      if (!scrolls(rule)) return;
      const says = rule.nodes.some((node) => node.type === 'decl' && node.prop === 'scrollbar-width');
      if (!says) without.push(`${basename(file)}: ${rule.selector}`);
    });
  // Write `scrollbar-width: thin`. The build makes the bar of Nodaic from it. Write `none` if a soft edge says it.
  expect(without).toEqual([]);
});

test('no part has a bar of its own', () => {
  const own: string[] = [];
  for (const file of sheets)
    parse(read(file)).walkDecls('scrollbar-color', (each) => {
      if (basename(file) !== 'page.css') own.push(`${basename(file)}: ${each.value}`);
    });
  expect(own).toEqual([]);
});

/** Parts that are always in a different part, have one in them that does it, or have a bar only for its room */
const inside = new Set([
  'choice-menu-list.tsx',
  'choice-menu-values.tsx',
  'composer-live.tsx',
  'message.tsx',
  'menu-sheet.tsx',
  'rows-band.tsx',
  'table.tsx',
]);

test('each part that scrolls down starts the script for the mark', () => {
  const names = new Set<string>();
  for (const file of sheets)
    parse(read(file)).walkDecls('scrollbar-width', ({ value, parent }) => {
      if (value !== 'thin' || !(parent instanceof Rule)) return;
      const side = parent.nodes.some(
        (node) => node.type === 'decl' && (node.value === 'auto hidden' || node.prop === 'overflow-x'),
      );
      const [, name] = /\.(nd-[\w-]+)[^\s>+~]*$/.exec(parent.selector) ?? [];
      if (!side && name) names.add(name);
    });
  expect(names.size).toBeGreaterThan(20);
  const silent = globSync('{ui,chat,table,dates,graph}/src/**/*.tsx', { cwd: packages }).filter((file) => {
    const text = read(file);
    const has = [...text.matchAll(/(?:className=|className: )(?:\{?cx\()?(["'])(.*?)\1/g)]
      .flatMap(([, , value = '']) => value.split(' '))
      .some((name) => names.has(name));
    return has && !inside.has(basename(file)) && !/useScrollMark\(\)|<ScrollMark \/>/.test(text);
  });
  expect(silent).toEqual([]);
});

test('no rule for a bar has a form that browsers do not find', () => {
  const wrong: string[] = [];
  for (const file of ['ui', 'chat', 'table', 'dates', 'graph'].map((name) => `${name}/src/`)) {
    const [entry] = globSync(`${file}{styles/index,styles}.css`, { cwd: packages });
    parse(compileCss(join(packages, entry ?? ''))).walkRules(/::-webkit-scrollbar/, (rule) => {
      // `:where(.a) .b::-webkit-scrollbar` does nothing, but `:where(.a .b)::-webkit-scrollbar` and `.a .b::…` do.
      parser((all) =>
        all.each(({ nodes }) => {
          const before = nodes.slice(0, nodes.findLastIndex((node) => node.type === 'combinator') + 1);
          if (before.some((node) => node.type === 'pseudo' && /^:(?:where|is|root)$/.test(node.value)))
            wrong.push(rule.selector);
        }),
      ).processSync(rule.selector);
    });
  }
  expect(wrong).toEqual([]);
});

test('the styles, the build and the script ask for the same computer', () => {
  const [query] = /\(hover: hover\)[^{]*(?= \{)/.exec(read('ui/src/styles/scroll-bar.css')) ?? [];
  expect(query).toContain('prefers-contrast');
  for (const file of [
    'ui/src/components/scroll-mark.ts',
    '../scripts/closed-css.ts',
    'ui/src/styles/page.css',
  ])
    expect(read(file), file).toContain(query);
});
