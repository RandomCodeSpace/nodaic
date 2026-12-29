import { createContext, useContext } from 'react';

/** True in a `Prose`. A second one in a component of the first needs its own mark. */
export const InProse = createContext(false);

export function useInProse(): boolean {
  return useContext(InProse);
}
