// What back-button.ts and back-provider.tsx know about an entry of ours in the history.

/** How long a move normally needs at most. A slow browser can need more, but then the move is late and not lost. */
export const patience = 1000;

/** The key of an entry near this one, or nothing in a browser without `navigation`. */
export function keyOf(by: number): string | undefined {
  const { navigation } = window;
  return navigation?.entries()[(navigation.currentEntry?.index ?? 0) + by]?.key;
}

/** A restored or copied tab can have fewer entries than its marks say. Then a move does nothing, and no event says it. */
export function canGoBack(): boolean {
  // The number of entries is only for a browser without `navigation`.
  return window.navigation?.canGoBack ?? history.length > 1;
}

/** The entry stays, but it is no longer ours. The call goes past the function that a router puts in its place. */
export function dropMark(name: string): void {
  const rest = Object.entries(Object(history.state)).filter(([key]) => key !== name);
  History.prototype.replaceState.call(history, rest.length > 0 ? Object.fromEntries(rest) : null, '');
}
