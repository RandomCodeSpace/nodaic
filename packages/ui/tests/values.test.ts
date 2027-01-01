import { expect, test } from 'vitest';
import { allProperties, nameOf, valuesOf } from './values.setup.ts';

/** A text of the application, an address, or a name for the program. No list has all of them. */
const texts = [
  'keep',
  'columnsNote',
  'emptyText',
  'aria-label',
  'alt',
  'aria-labelledby',
  'cancelLabel',
  'children',
  'confirmLabel',
  // The id of a row, and the name of a list.
  'current',
  'memory',
  'foldLabel',
  'lessLabel',
  'directionLabel',
  'controls',
  'errorText',
  'fieldLabel',
  'externalLabel',
  'formAction',
  'highLabel',
  'href',
  'id',
  'label',
  'locale',
  'lowLabel',
  'name',
  'addLabel',
  'detail',
  'oldPath',
  'panelLabel',
  'pressLabel',
  'path',
  'original',
  'fileName',
  'facts',
  'download',
  'placeholder',
  'query',
  'railLabel',
  'searchLabel',
  'reason',
  'shortcut',
  'src',
  'tabs',
  'copyLabel',
  'note',
  'copyText',
  'expectedText',
  'filterLabel',
  'limitText',
  'markText',
  'storageKey',
  'text',
  'title',
  'valueText',
];

/** What the user types. */
const typed = ['value', 'defaultValue'];

/** An amount. */
const numbers = [
  'share',
  'whole',
  'wide',
  'added',
  'count',
  'end',
  'attempt',
  'height',
  'limit',
  'most',
  'delay',
  'openDelay',
  'closeDelay',
  'columns',
  'letters',
  'normal',
  'expected',
  'mark',
  'height',
  'forecast',
  'removed',
  'used',
  'length',
  'lines',
  'max',
  'maxFiles',
  'maxSize',
  'maxTags',
  'min',
  'step',
  'width',
];

test('a property with a set of values is a union, and not each text or number', () => {
  const free = new Set([...texts, ...typed, ...numbers]);
  const found = [...allProperties()].flatMap(([component, rows]) =>
    rows
      .filter((row) => /^(?:string|number|string \| number)$/.test(row.type) && !free.has(nameOf(row)))
      .map((row) => `${component}.${nameOf(row)}: ${row.type}`),
  );
  // Is it a set of values? Write a union. Is it really free? Add it to a list above.
  expect(found).toEqual([]);
});

test('the reader finds the closed values', () => {
  const rows = allProperties().get('Button') ?? [];
  const variant = rows.find((row) => nameOf(row) === 'variant');
  expect(new Set(variant && valuesOf(variant))).toEqual(
    new Set(['primary', 'secondary', 'quiet', 'danger', 'link']),
  );
  expect(allProperties().size).toBeGreaterThan(80);
});
