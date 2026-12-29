/** The class of a part, and then the class that the application gave. */
export function cx(own: string, extra?: string | false): string {
  return extra ? `${own} ${extra}` : own;
}
