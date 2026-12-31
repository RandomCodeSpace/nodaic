import { useEffect, useSyncExternalStore } from 'react';

export interface Late<Module> {
  /** The module, as soon as it is here. The first part that wants it loads it. */
  use: (wanted: boolean) => Module | undefined;
  /** The last try found nothing, for example without a network. */
  useLost: () => boolean;
  /** The same for an event. It stays true while the next try runs. */
  isLost: () => boolean;
  /** The module, if it is here. */
  now: () => Module | undefined;
  /** For an event that cannot wait for the next drawing. `undefined`: the module did not load. */
  load: () => Promise<Module | undefined>;
}

/** Code that a page loads only when a part needs it. */
// The next line lets a bundler remove a component that nobody uses.
/* @__NO_SIDE_EFFECTS__ */
export function late<Module>(load: () => Promise<Module>): Late<Module> {
  let module: Module | undefined;
  let loading: Promise<Module | undefined> | undefined;
  let lost = false;
  const parts = new Set<() => void>();
  const watch = (change: () => void): (() => void) => {
    parts.add(change);
    return () => void parts.delete(change);
  };
  const ask = async (): Promise<Module | undefined> => {
    try {
      module = await load();
      lost = false;
    } catch {
      // The page is readable without it. The next part tries again.
      lost = true;
    }
    loading = undefined;
    for (const change of parts) change();
    return module;
  };
  const start = async (): Promise<Module | undefined> => module ?? (loading ??= ask());
  return {
    isLost: () => lost,
    useLost: () =>
      useSyncExternalStore(
        watch,
        () => lost,
        () => false,
      ),
    use: (wanted) => {
      useEffect(() => {
        if (wanted) void start();
      }, [wanted]);
      const now = useSyncExternalStore(
        watch,
        () => module,
        () => undefined,
      );
      return wanted ? now : undefined;
    },
    now: () => module,
    load: start,
  };
}
