import { join } from 'node:path';
import { expect, test } from 'vitest';
import { unknownVariables } from '../../ui/tests/variables.ts';

test('each variable that a component reads has a value', () => {
  expect(unknownVariables(join(import.meta.dirname, '../src'))).toEqual([]);
});
