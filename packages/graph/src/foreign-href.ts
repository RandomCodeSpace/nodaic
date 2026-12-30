/** Longer than each real address in a diagram. */
const longest = 2000;

// A space, a control character, a sign without a width, and a sign that changes the direction of the text. A browser
// ignores some of them in an address, and a person cannot see the others.
const hidden = /[\s\p{Cc}\p{Cf}\\]/u;

/** `https://` or `http://` and the name of a server, without a user and a password: `https://bank.example@other.example`. */
const site = /^https?:\/\/[^/?#@:]+(?::\d{1,5})?(?:[/?#]|$)/i;
const mail = /^mailto:[^?#@]+@[^?#@]+(?:\?|$)/i;

/**
 * The address from a text of a different author, for example the Mermaid text of an assistant. Only a complete address of
 * a site or of a mailbox is a link. An address without a protocol would be a link into the application: `/api/logout`.
 * For an address from the application itself, use `safeHref`.
 */
export function foreignHref(text: string | undefined): string | undefined {
  if (text === undefined || text.length > longest || hidden.test(text)) return undefined;
  return site.test(text) || mail.test(text) ? text : undefined;
}
