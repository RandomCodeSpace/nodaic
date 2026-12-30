import { useCallback, useState, useSyncExternalStore } from 'react';

/** What the storage does not take, because the browser blocks it or because it is full. */
const memory = new Map<string, number | undefined>();
/** What the storage says. A read of it can go to the disk, and a text that streams draws many times in a second. */
const known = new Map<string, number | undefined>();
const listeners = new Set<() => void>();

function correct(size: number | undefined): number | undefined {
  return size !== undefined && size >= 0 && Number.isFinite(size) ? size : undefined;
}

function read(key: string): number | undefined {
  if (memory.has(key)) return memory.get(key);
  if (!known.has(key)) known.set(key, readStorage(key));
  return known.get(key);
}

function readStorage(key: string): number | undefined {
  try {
    const text = localStorage.getItem(key);
    return text ? correct(Number(text)) : undefined;
  } catch {
    return undefined;
  }
}

function write(key: string, size: number | undefined): void {
  memory.delete(key);
  known.delete(key);
  try {
    if (size === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, String(size));
  } catch {
    memory.set(key, size);
  }
  for (const listener of listeners) listener();
}

/** A different tab changed one key, or all of them. */
function change({ key }: StorageEvent): void {
  if (key === null) known.clear();
  else known.delete(key);
  for (const listener of listeners) listener();
}

/** Hears of a change in this tab and in the other ones. */
function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener('storage', change);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    window.removeEventListener('storage', change);
    // From now on, nobody hears of a change.
    known.clear();
  };
}

/**
 * The size that the user chose, in pixels, or nothing for the normal one. With a key, the browser keeps it, and all tabs
 * have the same one. `first` is for a user who did not choose yet. After it, 0 in the storage says that the user wants the
 * normal size.
 */
export function useStoredSize(
  key: string | undefined,
  first?: number,
): readonly [number | undefined, (size: number | undefined) => void] {
  const [own, setOwn] = useState<number>();
  const kept = useSyncExternalStore(
    subscribe,
    () => (key === undefined ? undefined : read(key)),
    () => undefined,
  );
  const start = correct(first);
  const set = useCallback(
    (size: number | undefined) => {
      const next = size ?? (start === undefined ? undefined : 0);
      if (key === undefined) setOwn(next);
      else write(key, next);
    },
    [key, start],
  );
  // 0 is no size.
  return [((key === undefined ? own : kept) ?? start) || undefined, set];
}
