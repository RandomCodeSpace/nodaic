import { forwardRef, type ForwardedRef, type ReactElement } from 'react';
import { closed } from './native-props.ts';

/**
 * Gives a component its ref in React 18 and in React 19. It is `forwardRef`, but it keeps the type
 * parameters of the component, for example the value type of `Select`.
 *
 * It also takes away what the types do not permit, because an application can be in JavaScript, and `{...rest}` can
 * have more than its type says.
 */
// The next line lets a bundler remove a component that nobody uses.
/* @__NO_SIDE_EFFECTS__ */
export function withRef<Props extends object, Target>(
  render: (props: Props, ref: ForwardedRef<Target>) => ReactElement | null,
): (props: Props) => ReactElement | null {
  const clean = (props: Props, ref: ForwardedRef<Target>): ReactElement | null =>
    render(permitted(props), ref);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `forwardRef` has no type for a generic component
  return forwardRef(clean as never) as never;
}

function permitted<Props extends object>(props: Props): Props {
  if (!closed.some((name) => name in props)) return props;
  const result = { ...props };
  for (const name of closed) Reflect.deleteProperty(result, name);
  return result;
}
