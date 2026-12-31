import { onTestFinished } from 'vitest';
import { onPageAll, stopForAll } from '../src/components/page-events.ts';

type Kind = 'pointerover' | 'pointermove' | 'pointerout' | 'mouseover' | 'mousemove';

function block(event: Event): void {
  if (event.isTrusted) stopForAll(event);
}

/** Keeps the real pointer away until the end of the test. It lies where a different test left it, and the page moves below it. */
export function onlyOwnPointer(...kinds: Kind[]): void {
  // The page has one listener for all parts, and it is there already. So this must be a part of it.
  onTestFinished(
    onPageAll(kinds.length > 0 ? kinds : ['pointerover', 'pointermove', 'pointerout'], block, 'first'),
  );
}
