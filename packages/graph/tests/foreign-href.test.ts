import { expect, test } from 'vitest';
import { foreignHref } from '../src/foreign-href.ts';

test.each([
  'https://example.org',
  'https://example.org/a?b=1&c=2#d',
  'https://example.org?a=me@example.org',
  'https://example.org/@name/a:b',
  'HTTPS://EXAMPLE.ORG/A',
  'http://localhost:3000/x',
  'https://münchen.example/ü',
  'mailto:help@example.org',
  'MAILTO:help@example.org?subject=Hello%20there',
])('%s is a link', (text) => {
  expect(foreignHref(text)).toBe(text);
});

test.each([
  // An address in the application
  ['no address', undefined],
  ['nothing', ''],
  ['a path', '/api/logout'],
  ['a path without a slash', 'settings/delete'],
  ['a question', '?a=b'],
  ['a place on the page', '#top'],
  ['a server without a protocol', '//example.org/x'],
  ['two backslashes', '\\\\example.org'],
  ['a slash and a backslash', '/\\example.org'],
  ['a server name only', 'example.org'],
  // A browser reads these as an address on the server of the page
  ['one slash', 'https:/x'],
  ['no slash', 'https:x'],
  ['a question after the protocol', 'https:?a=b'],
  ['three slashes', 'https:///example.org'],
  ['a backslash after the protocol', 'https:\\\\example.org'],
  ['a slash and a backslash after the protocol', 'https:/\\example.org'],
  ['no server', 'https://'],
  ['only a port', 'https://:80/'],
  // Code and other protocols
  ['code', 'javascript:alert(1)'],
  ['code in upper case', 'JaVaScRiPt:alert(1)'],
  ['code that looks like a site', 'javascript://example.org/%0Aalert(1)'],
  ['data', 'data:text/html,<script>alert(1)</script>'],
  ['a file', 'file:///etc/passwd'],
  ['a part of the page', 'blob:https://example.org/1'],
  ['the source of a page', 'view-source:https://example.org'],
  ['a telephone', 'tel:123'],
  ['an application', 'vscode://file/x'],
  ['a protocol that starts the same way', 'httpss://example.org'],
  // Signs that a browser ignores, or that a person does not see
  ['a tab in the protocol', 'java\tscript:alert(1)'],
  ['a tab in a good protocol', 'ht\ttps://example.org'],
  ['a line end in the protocol', 'https\n://example.org'],
  ['a line end after the server', 'https://example.org\n.evil.example'],
  ['a line end at the end', 'https://example.org\n'],
  ['a space at the start', ' https://example.org'],
  ['a zero', 'https://example.org/\u0000'],
  ['a control character at the start', '\u0001javascript:alert(1)'],
  ['a control character of the second group', 'https://example.org/\u0085'],
  ['a sign without a width', 'https://exam\u200Bple.org'],
  ['a sign that turns the text', 'https://example.org/\u202Egpj.exe'],
  // The name before `@` looks like the server
  ['a user', 'https://bank.example@evil.example/'],
  ['a user and a password', 'https://user:secret@example.org'],
  ['a backslash before the real server', 'https://bank.example\\@evil.example'],
  ['a letter without a mailbox', 'mailto:?body=x'],
  ['a letter without a server', 'mailto:help'],
  ['a letter to two mailboxes', 'mailto:a@example.org,b@example.org'],
  ['a very long address', `https://example.org/${'a'.repeat(2000)}`],
])('%s is not a link', (_, text) => {
  expect(foreignHref(text)).toBeUndefined();
});

test('a very long text takes no time', () => {
  const start = performance.now();
  for (const sign of ['a', ':', '@', '/', '%00', 'https://'])
    expect(foreignHref(`https://${sign.repeat(500_000)}`)).toBeUndefined();
  for (const sign of ['a', ':', '1', 'mailto:']) foreignHref(`mailto:${sign.repeat(1990 / sign.length)}`);
  expect(performance.now() - start).toBeLessThan(50);
});

test('the browser agrees: each link goes to a server or a mailbox that is in the text', () => {
  for (const text of [
    'https://example.org?a=me@b.example',
    'https://example.org/a:b@c',
    'http://localhost:3000/x',
  ]) {
    const { host, origin } = new URL(foreignHref(text) ?? '', 'https://application.example');
    expect(text.startsWith(origin)).toBe(true);
    expect(host).not.toContain('b.example');
  }
});
