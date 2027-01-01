import { useCallback } from 'react';
import { say } from './say.ts';
import { useWords } from './words.tsx';

/**
 * Says at the control that the code of its menu did not load. Null takes the words away. It is not in `menu-start.ts`, because
 * the late part needs that file: `late-parts.test.ts`.
 */
export function useSayLost(): (control: Element | null) => void {
  const { loadingFailed } = useWords();
  return useCallback((control) => void say(control, loadingFailed), [loadingFailed]);
}
