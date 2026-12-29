import { forwardRef, type ForwardedRef, type ReactElement } from 'react';

/**
 * Gives a component its ref in React 18 and in React 19. It is `forwardRef`, but it keeps the type
 * parameters of the component, for example the value type of `Select`.
 */
// The next line lets a bundler remove a component that nobody uses.
/* @__NO_SIDE_EFFECTS__ */
export function withRef<Props, Target>(
  render: (props: Props, ref: ForwardedRef<Target>) => ReactElement | null,
): (props: Props) => ReactElement | null {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `forwardRef` has no type for a generic component
  return forwardRef(render as never) as never;
}
