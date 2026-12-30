import type { ReactNode } from 'react';

/** False if React draws nothing for it, so that a part needs no empty element. */
export function given(part: ReactNode): boolean {
  return part !== undefined && part !== null && part !== '' && typeof part !== 'boolean';
}
