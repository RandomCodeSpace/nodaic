/** So many views keep their place. A page can stay open for days, and each view keeps the heights that it measured. */
const most = 50;

/** What the views of one kind keep for their next visit, by their names. Without a name, a view keeps nothing. */
// The next line lets a bundler remove a component that nobody uses.
/* @__NO_SIDE_EFFECTS__ */
export function visitsOf<Visit>(make: () => Visit): (name: string | undefined) => Visit {
  const visits = new Map<string, Visit>();
  return (name) => {
    if (name === undefined) return make();
    const visit = visits.get(name) ?? make();
    // The newest one is at the end.
    visits.delete(name);
    visits.set(name, visit);
    const [oldest] = visits.keys();
    if (visits.size > most && oldest !== undefined) visits.delete(oldest);
    return visit;
  };
}
