/**
 * The classes of a part, the class that all parts have, and then the class that the application gave. `nd` lets one rule
 * protect all parts from the styles of a page. It is at the end, because some selectors look at the start.
 */
export function cx(own: string, extra?: string | false): string {
  return extra ? `${own} nd ${extra}` : `${own} nd`;
}
