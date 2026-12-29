import { describe, expect, test } from 'vitest';
import { withUndefined } from '../../../scripts/optional-types.ts';

describe('each optional property of the built types takes undefined', () => {
  test.each([
    ['a?: string;', 'a?: string | undefined;'],
    ['a?: never;', 'a?: never | undefined;'],
    ['a?: string | undefined;', 'a?: string | undefined;'],
    ['a: string;', 'a: string;'],
    ['a?: (open: boolean) => void;', 'a?: ((open: boolean) => void) | undefined;'],
    ['a?: { b?: 1 | 2 };', 'a?: { b?: 1 | 2 | undefined } | undefined;'],
    [
      'a?: (value?: string) => string | undefined;',
      'a?: ((value?: string) => string | undefined) | undefined;',
    ],
  ])('%s', (before, after) => {
    expect(withUndefined('a.d.ts', `export interface A {\n  ${before}\n}\n`)).toBe(
      `export interface A {\n  ${after}\n}\n`,
    );
  });
});
