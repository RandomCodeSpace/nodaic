/** One text for each form that an answer can have. */
export const texts: Readonly<Record<string, string>> = {
  paragraphs:
    'One line.\nThe same paragraph.\n\nA second one with  two spaces.  \nA new line.\\\nAnd one more.',
  marks:
    '**strong**, __strong__, *soft*, _soft_, ***both***, ~~old~~, `code`, ``a ` b``, snake_case_name, 2 * 3 * 4, **a*b*c**, 中文**粗**体',
  titles:
    '# One\n## Two\ntext below\n### Three ###\n#### Four\n##### Five\n###### Six\n\nSeven\n===\n\nEight\n---\n#no title',
  lists:
    '- one\n- two\n  - three\n    - four\n- five\n\n1. one\n2. two\n\n   with a paragraph\n3. three\n\n5) five\n6) six',
  'loose lists': '- one\n\n- two\n\n  second paragraph\n\n- three\n\ntext\n\n* a\n* b\n+ c',
  tasks: '- [ ] open\n- [x] done\n- normal\n\n1. [X] one\n\n2. [ ] two',
  quotes: '> one\n> two\n>\n> - a\n> - b\n>\n> > deep\n\n> goes\non',
  code: '```ts\nconst a = 1;\n\n  if (a < 2) run();\n```\n\n~~~\nplain ``` text\n~~~\n\n    four spaces\n\n    again\n\n- in a list\n\n  ```sh\n  pnpm build\n  ```\n\n````md\n```js\n````',
  tables:
    '| Name | Size | |\n| :--- | ---: | :-: |\n| `a.ts` | 12 | x \\| y |\n| b |\n| **c** | 1 | 2 | 3 |\n\na | b\n-|-\n1 | 2\ntext in a row\n\nafter',
  links:
    '[one](https://example.com "Title"), [two][ref], [ref], [ref][], <https://example.com/a>, https://example.com/b_c_d, www.example.com, ada@example.com, [site](/a/b), [part](#a), [**strong** `code`](https://example.com)\n\n[ref]: https://example.com/ref "T"',
  'an address that comes later':
    'See [a] and [B][A].\n\n- [ a ]\n\n[A]:\n  <https://example.com/x y>\n  "Title"\n\n[a]: https://example.com/second',
  pictures: '![A chart](https://example.com/a.png "T") and ![b][pic]\n\n[pic]: https://example.com/b.png',
  footnotes:
    'One[^1], two[^long name], one again[^1], none[^nothing].\n\n[^1]: The first.\n[^long name]: The second\n\n    with a paragraph and `code`.\n[^not used]: Nobody sees it.\n\nThe end[^1].',
  rules: 'one\n\n---\n\ntwo\n***\nthree\n\n_ _ _',
  signs:
    '&amp; &copy; &#35; &nope; \\* \\_ \\# \\[a] 1 < 2 > 0 & "x" \'y\' $5 and $10 !important ~100 and ~200',
  'no empty lines':
    '## Title\nText\n- a\n- b\n```js\nx\n```\n> quote\n\n1. one\n```\ny\n```\n| a |\n| - |\n| b |\n# End',
  'things in lists':
    '1. First\n   > quote\n\n   | a | b |\n   | - | - |\n   | 1 | 2 |\n2. Second\n\n       code\n\n- # title\n- ---\n-\n- last',
  letters: '日本語のテキスト。\n\nمرحبا **بالعالم**\n\n👩‍👩‍👧 emoji *here*\n\n\ttab',
  windows: 'One\r\ntwo\r\n\r\n- a\r\n- b\r\n\r\n```js\r\nx\r\n```\r\n\r\n| a |\r\n| - |\r\n| b |\r\n',
};

/** HTML in each place. All of it stays a text, and a comment goes away. */
export const htmlText =
  'A <b>word</b> and <br> a line.\n\n<details>\n<summary>More</summary>\n\nHidden **text**\n\n</details>\n\n<div class="a">text</div>\n\n<script>\n\nalert(1)\n\n</script>\n\n<!-- a\n\ncomment -->\n\nend <!-- one --> of it';

/** What React made, without its tags. React writes a `>` in a value as `&gt;`. */
export const withoutTags = (markup: string, between = ''): string =>
  markup
    .split('<')
    .map((part, at) => (at === 0 ? part : part.slice(part.indexOf('>') + 1)))
    .join(between);
