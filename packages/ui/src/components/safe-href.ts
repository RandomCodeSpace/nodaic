const safe = new Set(['http', 'https', 'mailto']);

/**
 * The address, or undefined if it can run code. A link gets `http`, `https`, `mailto` or an address
 * without a protocol, which stays in the site.
 */
export function safeHref(href: string | undefined): string | undefined {
  if (href === undefined) return undefined;
  // A browser ignores spaces and control characters in the protocol, so `java\tscript:` runs.
  // oxlint-disable-next-line no-control-regex -- these are the characters that the browser ignores
  const bare = href.replace(/[\u0000-\u0020\u007F-\u009F]/g, '');
  const protocol = /^([a-z][a-z\d+.-]*):/i.exec(bare)?.[1];
  return protocol === undefined || safe.has(protocol.toLowerCase()) ? href : undefined;
}
