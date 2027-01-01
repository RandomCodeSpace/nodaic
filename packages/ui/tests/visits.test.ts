import { expect, test } from 'vitest';
import { visitsOf } from '../src/components/visits.ts';

test('a view finds what it kept, and the ones that nobody used for the longest time go away', () => {
  let made = 0;
  const visitOf = visitsOf(() => ({ id: (made += 1) }));
  const first = visitOf('a');
  expect(visitOf('a')).toBe(first);
  // Without a name, each view is a new one.
  expect(visitOf(undefined)).not.toBe(visitOf(undefined));
  const second = visitOf('b');
  for (let at = 0; at < 49; at += 1) {
    visitOf(`more ${String(at)}`);
    visitOf('a');
  }
  expect(visitOf('a')).toBe(first);
  expect(visitOf('b')).not.toBe(second);
});
