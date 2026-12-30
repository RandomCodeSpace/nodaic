import { Fragment, type ReactElement } from 'react';
import type { ChoiceHint } from './choices.tsx';
import { Kbd } from './kbd.tsx';

/** What the keys do. Two keys with a space between them, for example "↑ ↓", are two keys on the screen too. */
export function KeyHints({ hints }: { hints: readonly ChoiceHint[] }): ReactElement[] {
  return hints.map(({ keys, label }) => (
    <span key={keys} className="nd-part nd">
      {keys
        .split(' ')
        .filter(Boolean)
        .map((one) => (
          <Fragment key={one}>
            <Kbd quiet>{one}</Kbd>{' '}
          </Fragment>
        ))}
      {label}
    </span>
  ));
}
