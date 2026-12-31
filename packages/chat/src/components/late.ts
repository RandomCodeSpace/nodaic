import { useEffect, useSyncExternalStore } from 'react';

interface Late<Module> {
  /** The module, as soon as it is here. The first part that wants it loads it. */
  use: (wanted: boolean) => Module | undefined;
}

/** Code that a page loads only when a text needs it. */
export function late<Module>(load: () => Promise<Module>): Late<Module> {
  let module: Module | undefined;
  let loading = false;
  const parts = new Set<() => void>();
  const watch = (change: () => void): (() => void) => {
    parts.add(change);
    return () => void parts.delete(change);
  };
  const start = async (): Promise<void> => {
    if (loading || module) return;
    loading = true;
    try {
      module = await load();
      for (const change of parts) change();
    } catch {
      // The text is readable without it. The next part tries again.
    } finally {
      loading = false;
    }
  };
  return {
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
  };
}
