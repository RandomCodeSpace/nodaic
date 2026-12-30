import type { Rolldown } from 'vite';
import { describe, expect, test } from 'vitest';
import { readAhead } from '../src/vite.ts';

// Rolldown takes them.
readAhead([], { root: '/app' }) satisfies Rolldown.CodeSplittingGroup[];

interface Fake {
  code: string;
  imports?: string[];
  /** Loaded with `import()` */
  later?: string[];
  exports?: string[];
  /** The package does not say `sideEffects: false`, so the build keeps an index and starts all behind it. */
  isKept?: boolean;
}

/** The graph of a build, as Rolldown gives it to the function `name`. */
function buildOf(modules: Record<string, Fake>, entry: string) {
  const all = Object.entries(modules);
  return {
    getModuleInfo: (id: string) => {
      const own = modules[id];
      if (!own) return null;
      return {
        code: own.code,
        importedIds: own.imports ?? [],
        importers: all.filter(([, { imports }]) => imports?.includes(id)).map(([name]) => name),
        dynamicImporters: all.filter(([, { later }]) => later?.includes(id)).map(([name]) => name),
        exports: own.exports ?? [],
        isEntry: id === entry,
        moduleSideEffects: own.isKept === true,
      };
    },
  };
}

/** Which modules each group takes. */
function groupsOf(
  modules: Record<string, Fake>,
  late: string[],
  options: Parameters<typeof readAhead>[1] = {},
): Record<string, string[]> {
  const build = buildOf(modules, '/app/src/main.ts');
  const free = new Set(Object.keys(modules));
  return Object.fromEntries(
    readAhead(late, { root: '/app', ...options }).map((group) => {
      // As in Rolldown, a module goes into the first group that takes it.
      const taken = [...free].filter((id) => group.name(id, build) !== null);
      for (const id of taken) free.delete(id);
      return [group.debugName, taken];
    }),
  );
}

const lib = '/app/node_modules/lib/dist';
const main = (more = ''): Fake => ({
  code: `import { first } from 'lib';\n${more}import('./late.ts');`,
  imports: [`${lib}/index.js`],
  later: ['/app/src/late.ts'],
});
const parts = Object.fromEntries(
  ['first', 'second', 'third'].map((name) => [
    `${lib}/${name}.js`,
    { code: `export const ${name} = 1;`, exports: [name] },
  ]),
);
const index: Fake = {
  code: "'use client';\nexport * from './first.js';\nexport * from './second.js';\nexport { third } from './third.js';",
  imports: [`${lib}/first.js`, `${lib}/second.js`, `${lib}/third.js`],
};
const late = (code: string, imports = [`${lib}/index.js`]): Fake => ({ code, imports });

const part = (name: string): Fake => ({ code: `export const ${name} = 1;`, exports: [name] });

describe('the code of a part', () => {
  test.each([
    ['one name', "import { second } from 'lib';", ['second']],
    ['a new name', "import { third as mine } from 'lib';", ['third']],
    ['small code', "import{second as a,third as b}from'lib';a(b)", ['second', 'third']],
    ['all names', "import * as lib from 'lib';", ['second', 'third', 'index']],
    ['only the index', "import 'lib';", []],
    ['a name of the first page', "import { first, second } from 'lib';", ['second']],
    // More code is only slower, but a missing module can make a circle.
    ['a name that nobody finds', "import { unknown } from 'lib';", ['second', 'third', 'index']],
    [
      'an example in a comment',
      "/** import { third } from 'lib'; */\nimport { second } from 'lib';",
      ['second'],
    ],
  ])('has only what it takes from an index: %s', (_, code, names) => {
    const found = groupsOf(
      { '/app/src/main.ts': main(), '/app/src/late.ts': late(code), [`${lib}/index.js`]: index, ...parts },
      ['src/late.ts'],
    );
    expect(found['late']?.toSorted()).toEqual(
      ['/app/src/late.ts', ...names.map((name) => `${lib}/${name}.js`)].toSorted(),
    );
  });

  test('follows an index in an index, also if they name each other', () => {
    const found = groupsOf(
      {
        '/app/src/main.ts': main(),
        '/app/src/late.ts': late("import { icons, deep } from 'lib';"),
        [`${lib}/index.js`]: {
          code: "import './setup.js';\nimport * as all from './icons.js';\nexport { all as icons };\nexport * from './first.js';\nexport * from './more.js';",
          imports: [`${lib}/setup.js`, `${lib}/icons.js`, `${lib}/first.js`, `${lib}/more.js`],
        },
        [`${lib}/more.js`]: {
          code: "export * from './deep.js';\nexport * from './index.js';",
          imports: [`${lib}/deep.js`, `${lib}/index.js`],
        },
        [`${lib}/setup.js`]: { code: 'globalThis.a = 1;' },
        [`${lib}/icons.js`]: { code: 'export const a = 1;', exports: ['a'] },
        [`${lib}/deep.js`]: { code: 'export const deep = 1;', exports: ['deep'] },
        ...parts,
      },
      ['src/late.ts'],
    );
    // The first page takes `first`, and with it the setup of the index.
    expect(found['late']).toEqual(['/app/src/late.ts', `${lib}/icons.js`, `${lib}/deep.js`]);
  });

  test('knows its modules if the build adds a helper, and if two paths have the same start', () => {
    const react = '/app/node_modules/react';
    const found = groupsOf(
      {
        '/app/src/main.ts': {
          code: "import { first } from 'linked';\nimport { jsx } from 'react/jsx-runtime';\nimport { useState } from 'react';\nimport('./late.ts');",
          // The linked package has a different folder, and Vite adds the last one.
          imports: [
            '/other/dist/index.js',
            `${react}/jsx-runtime.js`,
            `${react}/index.js`,
            '\0vite/preload-helper.js',
          ],
          later: ['/app/src/late.ts'],
        },
        '/app/src/late.ts': late("import { second } from 'linked';", ['/other/dist/index.js']),
        '/other/dist/index.js': {
          code: "export * from './first.js';\nexport * from './second.js';",
          imports: ['/other/dist/first.js', '/other/dist/second.js'],
        },
        '/other/dist/first.js': { code: 'export const first = 1;', exports: ['first'] },
        '/other/dist/second.js': { code: 'export const second = 1;', exports: ['second'] },
        [`${react}/index.js`]: {
          code: "module.exports = require('./cjs.js');",
          imports: [`${react}/cjs.js`],
        },
        [`${react}/cjs.js`]: { code: 'exports.a = 1;' },
        [`${react}/jsx-runtime.js`]: { code: 'exports.jsx = 1;' },
      },
      ['src/late.ts'],
    );
    expect(found['late']).toEqual(['/app/src/late.ts', '/other/dist/second.js']);
  });

  test('takes all behind an index that the build must keep, and the index too', () => {
    const own = '/app/src/common';
    const found = groupsOf(
      {
        '/app/src/main.ts': {
          code: "import('./late.ts');\nimport('./next.ts');",
          later: ['/app/src/late.ts', '/app/src/next.ts'],
        },
        '/app/src/late.ts': late("import { price } from './common';", [`${own}/index.ts`]),
        '/app/src/next.ts': late("import { size } from './common/index.ts';", [`${own}/index.ts`]),
        [`${own}/index.ts`]: {
          code: "export { price } from './price.ts';\nexport { size } from './size.ts';\nexport { third } from 'lib';",
          imports: [`${own}/price.ts`, `${own}/size.ts`, `${lib}/index.js`],
          isKept: true,
        },
        [`${own}/price.ts`]: { code: 'export const price = 1;', exports: ['price'], isKept: true },
        [`${own}/size.ts`]: { code: 'export const size = 1;', exports: ['size'], isKept: true },
        [`${lib}/index.js`]: index,
        ...parts,
      },
      ['src/late.ts', 'src/next.ts'],
    );
    expect(found['late']?.toSorted()).toEqual(
      [
        '/app/src/late.ts',
        `${own}/index.ts`,
        `${own}/price.ts`,
        `${own}/size.ts`,
        `${lib}/third.js`,
      ].toSorted(),
    );
    expect(found['next']).toEqual(['/app/src/next.ts']);
  });

  // `@nodaic/chat` does this. The file has `dist` in its path, so the name of the path says nothing about it.
  test.each([
    [
      'in its order',
      "import { deep } from 'two/internal';\nimport { wide } from 'two';",
      ['internal', 'index'],
    ],
    [
      'in the other order',
      "import { wide } from 'two';\nimport { deep } from 'two/internal';",
      ['index', 'internal'],
    ],
    [
      'with a helper of a plugin',
      "import { wide } from 'two';\nimport { deep } from 'two/internal';",
      ['index', 'internal', 'helper'],
    ],
    [
      'with a helper at the start',
      "import { deep } from 'two/internal';\nimport { wide } from 'two';",
      ['helper', 'internal', 'index'],
    ],
  ])('knows two paths of one package apart: %s', (_, code, imports) => {
    const two = '/app/node_modules/two/dist';
    const found = groupsOf(
      {
        '/app/src/main.ts': { code: "import('./late.ts');", later: ['/app/src/late.ts'] },
        '/app/src/late.ts': late(
          code,
          imports.map((name) => `${two}/${name}.js`),
        ),
        [`${two}/index.js`]: {
          code: "export { wide } from './wide.js';\nexport { extra } from './extra.js';",
          imports: [`${two}/wide.js`, `${two}/extra.js`],
          exports: ['wide', 'extra'],
        },
        [`${two}/internal.js`]: {
          code: "export { deep } from './deep.js';\nexport { extra } from './extra.js';",
          imports: [`${two}/deep.js`, `${two}/extra.js`],
          exports: ['deep', 'extra'],
        },
        [`${two}/helper.js`]: part('helper'),
        [`${two}/wide.js`]: part('wide'),
        [`${two}/deep.js`]: part('deep'),
        [`${two}/extra.js`]: part('extra'),
      },
      ['src/late.ts'],
    );
    expect(found['late']).toContain(`${two}/wide.js`);
    expect(found['late']).toContain(`${two}/deep.js`);
    expect(found['late']).not.toContain(`${two}/extra.js`);
  });

  test('two parts: what both need is in the first one', () => {
    const found = groupsOf(
      {
        '/app/src/main.ts': {
          ...main("import('./next.ts');\n"),
          later: ['/app/src/late.ts', '/app/src/next.ts'],
        },
        '/app/src/late.ts': late("import { second } from 'lib';"),
        '/app/src/next.ts': late("import { second, third } from 'lib';"),
        [`${lib}/index.js`]: index,
        ...parts,
      },
      ['src/late.ts', './src/next.ts'],
    );
    expect(found['late']).toEqual(['/app/src/late.ts', `${lib}/second.js`]);
    expect(found['next']).toEqual(['/app/src/next.ts', `${lib}/third.js`]);
  });

  test('leaves out what the application names', () => {
    const modules = {
      '/app/src/main.ts': main(),
      '/app/src/late.ts': late("import { second, third } from 'lib';"),
      [`${lib}/index.js`]: index,
      ...parts,
    };
    expect(groupsOf(modules, ['src/late.ts'], { not: /third/ })['late']).toEqual([
      '/app/src/late.ts',
      `${lib}/second.js`,
    ]);
  });
});

test('all styles of the parts are one group, and the later ones of Nodaic a different one', () => {
  const css = '/app/node_modules/@nodaic/ui/dist/css';
  const found = groupsOf(
    {
      '/app/src/main.ts': {
        code: "import '@nodaic/ui/css/button.css';\nimport('./late.ts');",
        imports: [`${css}/button.css`],
        later: ['/app/src/late.ts'],
      },
      '/app/src/late.ts': late(
        "import './late.css';\nimport '@nodaic/ui/css/button.css';\nimport '@nodaic/ui/css/tabs.css?used';",
        ['/app/src/late.css', `${css}/button.css`, `${css}/tabs.css?used`],
      ),
      '/app/src/late.css': { code: '' },
      '/app/src/other.css': { code: '' },
      [`${css}/button.css`]: { code: '' },
      [`${css}/tabs.css?used`]: { code: '' },
      [`${css}/tree.css`]: { code: '' },
    },
    ['src/late.ts'],
  );
  expect(found['read-ahead']).toEqual(['/app/src/late.css', `${css}/tabs.css?used`]);
  expect(found['late']).toEqual(['/app/src/late.ts']);
  expect(found['read-later']).toEqual([`${css}/tree.css`]);
});

test('a path of Windows, and a path that is not in the build', () => {
  const modules = {
    'C:/app/src/main.ts': { code: "import('./late.ts');", later: ['C:/app/src/late.ts'] },
    'C:/app/src/late.ts': { code: 'export const a = 1;' },
  };
  const build = buildOf(modules, 'C:/app/src/main.ts');
  const [, group] = readAhead(['src\\late.ts'], { root: 'C:\\app' });
  expect(group?.name('C:/app/src/late.ts', build)).toBe('late');
  const [wrong] = readAhead(['src/lat.ts'], { root: 'C:\\app' });
  expect(() => wrong?.name('C:/app/src/late.ts', build)).toThrow('the build has no module "src/lat.ts"');
});
