import { useEffect, useSyncExternalStore } from 'react';

interface Late<Module> {
  /** The module, as soon as it is here. The first part that wants it loads it. */
  use: (wanted: boolean) => Module | undefined;
  /** The last try found nothing, for example without a network. */
  useLost: () => boolean;
}

/** Code that a page loads only when a text needs it. */
export function late<Module>(load: () => Promise<Module>): Late<Module> {
  let module: Module | undefined;
  let loading = false;
  let lost = false;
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
      lost = false;
    } catch {
      // The text is readable without it. The next part tries again.
      lost = true;
    } finally {
      loading = false;
      for (const change of parts) change();
    }
  };
  return {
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
  };
}
