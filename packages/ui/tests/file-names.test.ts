import { globSync } from 'node:fs';
import { basename, join } from 'node:path';
import { expect, test } from 'vitest';

/**
 * Names that the filter lists of browsers block (EasyPrivacy and EasyList, for example `/stat.js?`). A development server
 * gives each file of a package with its own name, and a module that does not come stops the complete page.
 */
const blocked =
  /^(?:stats?|[\w-]*(?:analytics|tracker|tracking|pixel|beacon|stats|counter)|ads?|ads?-[\w-]+|cnt|log|log-?view|fingerprint|impression|page-?view|click-?count|infinity|keypress|opens)$/;

test('no file of a package has a name that a browser filter blocks', () => {
  const names = globSync('*/src/**/*.{ts,tsx,css}', { cwd: join(import.meta.dirname, '../..') });
  expect(names.length).toBeGreaterThan(500);
  expect(names.filter((file) => blocked.test(basename(file).replace(/\.\w+$/, '')))).toEqual([]);
});
