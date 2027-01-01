import type { DOMAttributes } from 'react';

export type Handlers = DOMAttributes<HTMLDivElement>;

/** Runs the handler of the application first, and then the one of the component. */
export function joinHandlers<Props extends object>(given: Props, own: Handlers): Props {
  const result: Record<string, unknown> = Object.fromEntries(Object.entries(given));
  for (const [name, run] of Object.entries(own)) {
    const first = result[name];
    result[name] =
      typeof first === 'function'
        ? (event: unknown): void => {
            first(event);
            run(event);
          }
        : run;
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the same properties, with more in the handlers
  return result as Props;
}
