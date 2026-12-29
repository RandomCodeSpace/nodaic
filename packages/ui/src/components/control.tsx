import { cloneElement, version, type ForwardedRef, type ReactElement, type Ref } from 'react';
import { useJoinedRef } from './use-joined-ref.ts';

type Values = Record<string, unknown>;

/** Joins what comes from outside with what the control has. Handlers run both, and the control wins for the rest. */
export function Control<Target extends Element>({
  given,
  target,
  children,
}: {
  given: Values;
  target: ForwardedRef<Target>;
  children: ReactElement;
}): ReactElement {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- an element can have each property
  const own = children.props as Values;
  // React 19 has the ref in the properties and warns about the old place.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- React has no type for the old place
  const ref = (Number.parseInt(version) >= 19 ? own['ref'] : (children as { ref?: unknown }).ref) as
    | Ref<Target>
    | undefined;
  const joined = useJoinedRef<Target>(asFunction(ref), target);
  const result: Values = { ...given, ...own };
  for (const [name, value] of Object.entries(given)) {
    const first = own[name];
    if (typeof first === 'function' && typeof value === 'function')
      result[name] = (...event: unknown[]): void => {
        first(...event);
        value(...event);
      };
  }
  const names = [given['className'], own['className']].filter((name) => typeof name === 'string');
  if (names.length > 0) result['className'] = names.join(' ');
  result['aria-describedby'] = given['aria-describedby'] ?? own['aria-describedby'];
  result['ref'] = joined;
  return cloneElement(children, result);
}

const none = { current: null };
function asFunction<Target>(ref: Ref<Target> | undefined) {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- both forms of a ref are correct here
  return (ref ?? none) as { current: Target | null };
}
