import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSync } from 'oxc-parser';
import { parse } from 'postcss';
import { describe, expect, test } from 'vitest';
import { compileCss } from '../../../scripts/build-css.ts';
import { classesOf } from '../../../scripts/closed-css.ts';
import { keyCss, keyless, weights } from '../../../scripts/keyed-css.ts';
import { chat, cssFiles, cssParts, familyTable, fileName, tableInPage } from '../../../scripts/css-parts.ts';

const packages = join(import.meta.dirname, '../..');

/**
 * A browser tries these on each element of a page, so each one needs a reason. All others have a class, an attribute or
 * the name of an element in the last part.
 */
const exceptions: Record<string, string> = {
  '*': 'the page: an application can leave out page.css',
  ':before': 'the page',
  ':after': 'the page',
  '::selection': 'the page',
  '.nd-button[aria-busy]>*': 'the application gives the content of a button',
  '.nd-modal-body>div>*': 'the application gives the content of a dialog',
  '.nd-modal-body>div>*+*': 'the application gives the content of a dialog',
  '.nd-group-head>:not(:first-child)': 'the application gives what is beside the title',
  '.nd-shell[data-bar]>:first-child': 'the application can give its own bar',
  '.nd-conversation-list>*': 'the application gives the messages',
};

const complete = Object.fromEntries(
  [
    'ui/src/styles/index.css',
    'ui/src/looks/paper.css',
    'ui/src/looks/transit.css',
    'chat/src/styles.css',
    'table/src/styles.css',
    'dates/src/styles.css',
    'graph/src/styles.css',
  ].map((file) => [file, compileCss(join(packages, file))]),
);
const files = cssFiles(compileCss);
const chatFiles = cssFiles(compileCss, chat);

const names = (css: string): string[] =>
  [...css.matchAll(/@keyframes ([\w-]+)/g)].map(([, name = '']) => name);

test('each selector has a key, or a reason', () => {
  const found = new Set(
    [...Object.values(complete), ...files.values(), ...chatFiles.values()].flatMap(keyless),
  );
  expect([...found].toSorted()).toEqual(Object.keys(exceptions).toSorted());
});

test.each([...Object.entries(complete), ...files, ...chatFiles])(
  '%s has the order of the layers first',
  (_, css) => {
    if (css.includes('{'))
      expect(css).toMatch(
        /^@layer nodaic\.base,nodaic\.look,nodaic\.text,nodaic\.parts,nodaic\.prose,nodaic\.guard;/,
      );
    expect(css.match(/@layer [^{;]+;/g)?.length ?? 0).toBeLessThanOrEqual(1);
  },
);

describe('a selector with a key', () => {
  test.each([
    [':is(.a,.b):hover', '.a:hover,.b:hover'],
    ['.x>:is(p,ul):first-child', '.x>p:first-child,.x>ul:first-child'],
    [':where(.a,.b)', ':where(.a),:where(.b)'],
    [':where(.a) :where(:is(p,q):not([b]))', ':where(.a) :where(p:not([b])),:where(.a) :where(q:not([b]))'],
    ['.x>:is(.a,.b .c)', undefined],
    [':is(.a .b,.c .d):hover', '.a .b:hover,.c .d:hover'],
    ['.x>:is(.y .a,.z .b)', '.x>:is(.y .a),.x>:is(.z .b)'],
    // These have a key already.
    ['.a:is(:hover,.b:focus)', '.a:is(:hover,.b:focus)'],
    ['.x>p', '.x>p'],
    [':where(.a)', ':where(.a)'],
  ])('%s', (selector, result) => {
    if (result === undefined) {
      expect(() => keyCss(`${selector}{color:red}`)).toThrow('different specificity');
      return;
    }
    expect(keyCss(`${selector}{color:red}`)).toBe(`${result}{color:red}`);
    // The specificity is the same for each one.
    expect(new Set(weights(result))).toEqual(new Set(weights(selector)));
  });

  test('knows the specificity', () => {
    expect(weights('#a, .a[b]:hover, p::before, :where(#a), .x:is(p, .a .b), :not(#a) > q')).toEqual([
      '1,0,0',
      '0,3,0',
      '0,0,2',
      '0,0,0',
      '0,3,0',
      '1,0,1',
    ]);
  });
});

test.each(['ui', 'chat', 'table', 'dates', 'graph'])(
  '%s: each class of an element is in the guard',
  (name) => {
    const folder = join(packages, name, 'src');
    const read = (pattern: string): string[] =>
      globSync(pattern, { cwd: folder }).map((file) => readFileSync(join(folder, file), 'utf8'));
    const css = name === 'ui' ? '' : complete['ui/src/styles/index.css'];
    const styled = new Set(classesOf(parse(`${css ?? ''}${read('**/*.css').join('\n')}`)));
    const missing = new Set<string>();
    const walk = (node: unknown): void => {
      if (typeof node !== 'object' || node === null) return;
      if ('type' in node && node.type === 'Literal' && 'value' in node && typeof node.value === 'string')
        for (const [each] of node.value.matchAll(/(?<![\w-])nd-[\w-]+/g))
          if (!styled.has(each)) missing.add(each);
      Object.values(node).forEach(walk);
    };
    for (const text of read('**/*.tsx')) walk(parseSync('a.tsx', text).program);
    // Write a rule for it, or use `nd-part`.
    expect([...missing]).toEqual([]);
  },
);

describe('the files for each component', () => {
  const parts = cssParts();

  test('each component has a file with its name', () => {
    const missing = parts
      .flatMap(({ components }) => components)
      .filter((name) => !name.endsWith('Icon') && !files.has(`${fileName(name)}.css`));
    expect(missing).toEqual([]);
    expect(files.get('icon-button.css')).toBe("@import './button.css';\n");
    expect(files.get('tooltip.css')).toContain("@import './popup.css';");
  });

  test('each file that a file names is there', () => {
    const missing = [...files].flatMap(([file, css]) =>
      [...css.matchAll(/@import '\.\/([^']+)'/g)]
        .filter(([, name = '']) => !files.has(name))
        .map(([, name]) => `${file}: ${String(name)}`),
    );
    expect(missing).toEqual([]);
  });

  test('a file or what it names has each movement that it uses', () => {
    const base = names(files.get('base.css') ?? '');
    const all = names(complete['ui/src/styles/index.css'] ?? '');
    const missing = [...files].flatMap(([file, css]) => {
      const own = new Set([...base, ...names(css)]);
      return all
        .filter((name) => !own.has(name) && new RegExp(`[ :]${name}\\b`).test(css))
        .map((name) => `${file}: ${name}`);
    });
    expect(missing).toEqual([]);
  });

  test('the table in the documentation is correct', () => {
    // `pnpm --dir packages/ui css-table` writes it.
    const page = readFileSync(join(packages, '../site/docs/styles.md'), 'utf8');
    expect(tableInPage.exec(page)?.[0]).toBe(familyTable());
  });

  test('each endless mark stops in an inert part, and moves in steps if the application wants it', () => {
    // A skeleton can be large, and a remote screen would send all of it again and again. So it stays still.
    const still = new Set(['nd-wait']);
    const faults: string[] = [];
    for (const file of globSync('{ui,chat,table,dates,graph}/src/**/*.css', { cwd: packages })) {
      const text = readFileSync(join(packages, file), 'utf8');
      const steps = /\[data-nd-motion='steps'\][^}]*steps\(/.test(text);
      for (const [, name = '', rest = ''] of text.matchAll(
        /animation: (nd-[\w-]+)([^;]*\binfinite\b[^;]*);/g,
      )) {
        if (!rest.endsWith('var(--nd-marks, running)')) faults.push(`${file}: ${name} does not stop`);
        if (!steps && !still.has(name)) faults.push(`${file}: ${name} has no steps`);
      }
    }
    expect(faults).toEqual([]);
  });

  test('the base has no rule for the page', () => {
    const selectors: string[] = [];
    parse(files.get('base.css') ?? '').walkRules((rule) => {
      if (!rule.selector.includes('nd-') && rule.selector !== 'to') selectors.push(...rule.selectors);
    });
    expect(new Set(selectors)).toEqual(new Set([':root', ':where(:root)', '[inert]']));
    expect(files.get('base.css')).not.toMatch(/scrollbar-color|:root\{[^}]*color-scheme/);
  });
});

test('two packages have no class with the same name', () => {
  const owners = new Map<string, string>();
  const twice: string[] = [];
  for (const name of ['ui', 'chat', 'table', 'dates', 'graph']) {
    const folder = join(packages, name, 'src');
    const own = new Set<string>();
    for (const file of globSync('**/*.css', { cwd: folder }))
      parse(readFileSync(join(folder, file), 'utf8')).walkRules((rule) => {
        for (const selector of rule.selectors)
          if (rule.parent?.type === 'atrule' && /^\.nd-[\w-]+$/.test(selector)) own.add(selector);
      });
    for (const each of own) {
      const other = owners.get(each);
      if (other === undefined) owners.set(each, name);
      else twice.push(`${each}: ${other} and ${name}`);
    }
  }
  expect(twice).toEqual([]);
});
