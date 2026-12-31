import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { transform } from 'lightningcss';
import { parseSync } from 'oxc-parser';
import { parse } from 'postcss';
import { describe, expect, test } from 'vitest';
import { compileCss } from '../../../scripts/build-css.ts';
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
};

/**
 * The bars of what the application scrolls. Each element is possible there. Measured with 5,132 elements in Chromium: the
 * calculation of all styles takes 10.8 ms with and without these rules, because the browser looks at the pseudo-element first.
 */
const isBar = (selector: string): boolean => /^(?:\.nd-theme )?::-webkit-scrollbar/.test(selector);

const complete = Object.fromEntries(
  [
    'ui/src/styles/index.css',
    'ui/src/looks/paper.css',
    'ui/src/looks/transit.css',
    'chat/src/styles.css',
    'table/src/styles.css',
    'table/src/answer/answer.css',
    'table/src/cells.css',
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
  expect([...found].filter((selector) => !isBar(selector)).toSorted()).toEqual(
    Object.keys(exceptions).toSorted(),
  );
});

test('each selector keeps its key in the build of an application', () => {
  // The targets of Vite. Firefox 114 does not know `:has()`.
  const targets = { chrome: 111 << 16, edge: 111 << 16, firefox: 114 << 16, safari: (16 << 16) | (4 << 8) };
  const small = (css: string): string =>
    transform({ filename: 'app.css', code: Buffer.from(css), minify: true, targets }).code.toString();
  const found = new Set(Object.values(complete).map(small).flatMap(keyless));
  expect([...found].filter((selector) => !isBar(selector)).toSorted()).toEqual(
    Object.keys(exceptions).toSorted(),
  );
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
    ['.a:has(.b)', '.a:has(.b)'],
  ])('%s', (selector, result) => {
    if (result === undefined) {
      expect(() => keyCss(`${selector}{color:red}`)).toThrow('different specificity');
      return;
    }
    expect(keyCss(`${selector}{color:red}`)).toBe(`${result}{color:red}`);
    // The specificity is the same for each one.
    expect(new Set(weights(result))).toEqual(new Set(weights(selector)));
  });

  test('stands alone if not each browser knows it', () => {
    expect(keyCss('.a,.b:has(.c),.d{color:red}')).toBe('.a,.d{color:red}.b:has(.c){color:red}');
    expect(keyCss(':is(.a,.b):has(.c){color:red}')).toBe('.a:has(.c){color:red}.b:has(.c){color:red}');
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

describe.each(['ui', 'chat', 'table', 'dates', 'graph'])('the classes of %s', (name) => {
  const folder = join(packages, name, 'src');
  const read = (pattern: string): string[] =>
    globSync(pattern, { cwd: folder }).map((file) => readFileSync(join(folder, file), 'utf8'));

  /** Each text of the sources. `inClass` is true for the class of an element. */
  function texts(run: (text: string, inClass: boolean) => void): void {
    const walk = (node: unknown, inClass: boolean): void => {
      if (typeof node !== 'object' || node === null) return;
      let next = inClass;
      if ('type' in node) {
        if (node.type === 'JSXAttribute' && 'name' in node)
          next = /"name":"className"/.test(JSON.stringify(node.name));
        // `cx` adds the common class itself.
        if (node.type === 'JSXElement' || node.type === 'CallExpression') next = false;
        if (node.type === 'Literal' && 'value' in node && typeof node.value === 'string')
          run(node.value, next);
      }
      for (const part of Object.values(node)) walk(part, next);
    };
    for (const text of read('**/*.tsx')) walk(parseSync('a.tsx', text).program, false);
  }

  test('each one has a rule', () => {
    const css = `${name === 'ui' ? '' : (complete['ui/src/styles/index.css'] ?? '')}${read('**/*.css').join('\n')}`;
    const styled = new Set(['nd-part', ...[...css.matchAll(/\.(nd-[\w-]+)/g)].map(([, each]) => each)]);
    const missing = new Set<string>();
    texts((text) => {
      for (const [each] of text.matchAll(/(?<![\w-])nd-[\w-]+/g)) if (!styled.has(each)) missing.add(each);
    });
    // Write a rule for it, or use `nd-part`.
    expect([...missing]).toEqual([]);
  });

  test('each element has the common class `nd` at the end', () => {
    const missing = new Set<string>();
    texts((text, inClass) => {
      if (inClass && text.startsWith('nd-') && !text.endsWith(' nd')) missing.add(text);
    });
    // Write `className="nd-name nd"`, or use `cx`.
    expect([...missing]).toEqual([]);
  });
});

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

  test('with "none", each endless mark stands still, and "full" is stronger than the system', () => {
    const [marks, still] = [new Set<string>(), new Set<string>()];
    for (const css of files.values())
      parse(css).walkDecls('animation', ({ value, parent }) => {
        if (parent?.type !== 'rule' || !('selector' in parent)) return;
        const { selector } = parent as { selector: string };
        const key = selector.replaceAll(/\[data-nd-motion=(?:"?|'?)none(?:"?|'?)\] ?/g, '');
        if (key !== selector && !value.includes('infinite')) still.add(key);
        else if (value.includes('infinite') && !selector.includes('data-nd-motion')) marks.add(selector);
      });
    expect(marks.size).toBeGreaterThan(5);
    expect([...marks].filter((mark) => !still.has(mark))).toEqual([]);
    for (const css of files.values())
      parse(css).walkAtRules('media', (media) => {
        if (/reduced-motion: ?reduce/.test(media.params) && media.parent?.type === 'atrule')
          media.walkRules((rule) => {
            if (rule.selector !== ':root') expect(rule.selector).toContain('full');
          });
      });
  });

  test('a rule for less movement ends with a class, so a change of the attribute is cheap', () => {
    const wrong: string[] = [];
    for (const css of files.values())
      parse(css).walkRules(/data-nd-motion/, ({ selectors }) => {
        for (const selector of selectors) {
          const last = selector.split(/[\s>+~]+(?![^()[\]]*[)\]])/).at(-1) ?? '';
          if (!/^(?:[a-z]*\.nd-|\[data-nd-motion)/.test(last)) wrong.push(selector);
        }
      });
    expect(wrong).toEqual([]);
  });

  test('the base has no rule for the page', () => {
    const selectors: string[] = [];
    parse(files.get('base.css') ?? '').walkRules((rule) => {
      const moves = rule.parent?.type === 'atrule' && rule.parent.name.endsWith('keyframes');
      if (!/\bnd\b/.test(rule.selector) && !moves) selectors.push(...rule.selectors);
    });
    // `[inert]` stands together with an attribute of Nodaic.
    expect(new Set(selectors)).toEqual(new Set([':root', ':where(:root)']));
    expect(files.get('base.css')).not.toMatch(/scrollbar-color|:root\{[^}]*color-scheme/);
  });
});

/** The names that the CSS gives a value, without the start `--nd-`. */
const namesIn = (pattern: string): Set<string> =>
  new Set(
    globSync(pattern, { cwd: packages, exclude: ['**/dist/**', '**/node_modules/**'] }).flatMap((file) => {
      const css = readFileSync(join(packages, file), 'utf8').replaceAll(/\/\*[\s\S]*?\*\//g, '');
      return [...css.matchAll(/--nd-([\w-]+)\s*:/g)].map(([, name = '']) => name);
    }),
  );

/** A part gives these names of a look a new value on purpose: for the content on its ground, or for its own form. */
const changed = [
  // The colors on a surface of a different color
  'ink text dim link focus neutral-text fill fill-press surface edge-line',
  // A chosen, a filled or a faulty control
  'control-line field-fill on-check on-pressed pressed switch-off switch-on switch-thumb',
  // A chart of Mermaid has its own sizes.
  'diagram-arrow diagram-width',
].join(' ');

test('no part that scrolls keeps the room of its bar with `scrollbar-gutter`', () => {
  // With it, Chromium has no layer for the content on a computer with sub-pixel letters, and draws all of it in each picture
  // of a scroll. Show the bar always (`overflow: hidden scroll`) and give the other side a padding.
  const all = [...Object.values(complete), ...files.values(), ...chatFiles.values()].join('');
  expect(all).not.toMatch(/scrollbar-gutter/);
});

test('no part uses the name of a value of a look for something else', () => {
  const looks = namesIn('ui/src/looks/*.css');
  expect(looks.size).toBeGreaterThan(100);
  const both = [
    ...namesIn('*/src/**/components/**/*.css'),
    ...namesIn('{chat,table,dates,graph}/src/**/*.css'),
  ]
    .filter((name) => looks.has(name) && !changed.split(' ').includes(name))
    .toSorted();
  // A row with a bar below it changed the line of a chosen row this way. Take a different name.
  expect([...new Set(both)]).toEqual([]);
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

test.each(['ui/src/styles/index.css', 'chat/src/styles.css'])(
  '%s has the styles of each component',
  (file) => {
    const folder = join(packages, file.split('/')[0] ?? '', 'src/components');
    const index = readFileSync(join(packages, file), 'utf8');
    const all = globSync('*.css', { cwd: folder });
    expect(all.length).toBeGreaterThan(5);
    expect(all.filter((name) => !index.includes(`components/${name}'`))).toEqual([]);
  },
);
