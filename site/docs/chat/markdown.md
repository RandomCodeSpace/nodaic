---
title: Markdown
description: Shows the Markdown of an answer, complete or while it grows.
order: 910
---

[An answer that grows](../../examples/markdown/growing.tsx)

`Markdown` is an entry of its own. An application that does not use it does not load it.

```tsx
import { Markdown } from '@nodaic/chat/markdown';

<Markdown text={answer} />;
```

It draws paragraphs, titles, lists, tasks, tables, code, quotes, footnotes and formulas, with the rules of GitHub. A quote
that starts with `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` or `[!CAUTION]` gets a title and a color, and also with `[!QUESTION]` or `[!BLOCKER]`.

`Markdown` is a [Prose](../components/text/prose.md) and takes its properties, for example `size="large"` and `quiet`.
Without `compact={false}`, it has the space of an answer.

## Show a text that grows

Give a source of `createTexts`, and call `append` for each piece from the server. Your component does not draw again, and the
text draws three times a second.

```tsx
import { createTexts } from '@nodaic/ui';

const texts = createTexts();
socket.onpiece = ({ id, words }) => texts.append(id, words);
socket.onend = ({ id }) => texts.end(id);

<Markdown text={texts.of(id)} />;
```

If you have only the complete text until now, give it as `text` and set `growing`.

A new piece changes only the last block. What is not complete does not jump: `**bol` is already bold, a link shows its words
before its address is there, and the row of a table waits for its end. Code gets its colors when it is complete.

A text with more than 60 blocks draws only the blocks near the view.

## Open files and other things

A rule says what a word of the text is. You give data, and Nodaic draws it.

```tsx
import { MarkdownProvider, type MarkdownRules } from '@nodaic/chat/markdown';

const rules: MarkdownRules = {
  // `src/app.ts:25`
  code: (words) => (isPath(words) ? { kind: 'file', onOpen: () => openFile(words) } : undefined),
  // [the report](out/report.html)
  link: (address, words) =>
    address.startsWith('out/') ? { kind: 'file', label: words, href: `/files/${address}` } : undefined,
  // !72
  words: [{ find: /!(\d+)/, link: ([, number]) => ({ kind: 'link', href: `/merge_requests/${number}` }) }],
};

<MarkdownProvider rules={rules}>
  <App />
</MarkdownProvider>;
```

- With `href`, it is a link. With `onOpen`, a normal press calls your function.
- Without both, nobody can press it. So a name can have only an `icon` before it.
- `iconOnly`: the icon stands in the place of the words, for example the mark of a product. A copy, a search and a screen
  reader still have the words.
- `onOpen` gets the element of the word. Give the focus back to it when what it opened closes. After a choice from a list,
  it is the word too.
- `name` is what a screen reader says, for example "Open redraw.go at line 12 of the project web". Have the visible words
  in it.
- `label` stands in the place of the words, and `detail` is a quiet word at the end.
- `choices` are more things that one word can mean, for example three files with the same name. A press opens a list.
- `tip` says more at the pointer or the focus. As a function, it runs only when the tip opens.

[Words that open something](../../examples/markdown/links.tsx)

`bold` does the same for words in bold, for example for the names of agents.

Keep the rules outside of your component, or in `useMemo`. With a new object, all texts draw again. For one text, set
`rules` on `Markdown`.

While the text grows, no rule gets a name that is not complete.

### Know where the text stands

The last argument of `code`, `link` and `words` is the place. `entry` is the entry of the conversation, or what `about` gives.
So the same rules can stay for all texts of a page.

```tsx
const rules: MarkdownRules = {
  code: (words, { entry }) => agentOf(entry, words),
};

<Markdown text={answer.text} about={answer} />;
```

`before` and `after` are what a person sees around the words, in the same paragraph, title or cell. So a rule can know "the
job 42" from any other 42. They cost nothing until a rule reads them.

```ts
const rules: MarkdownRules = {
  words: [
    { find: /\d+/, link: ([id], { before }) => (/\bjob $/.test(before) ? { kind: 'link', href: `/jobs/${id}` } : undefined) },
  ],
};
```

### Give the answer later

Your application can ask a server if a file is there. Then the rule gives a source with `read` and `watch`. When the answer
comes, only this word draws again.

```ts
import type { LinkSource, MarkdownRules } from '@nodaic/chat/markdown';

const fileSource = (path: string): LinkSource => ({
  // undefined: not known yet. null: there is no such file.
  read: () => files.get(path),
  watch: (change) => files.watch(path, change),
  kind: 'file',
});

const rules: MarkdownRules = { code: (words) => (isPath(words) ? fileSource(words) : undefined) };
```

Until then, the words are plain, and with `null` they stay plain. This is also true for a link of the text: its address is
not used. With `kind: 'file'`, they have the box of a file from the start, so no word moves.

### Know what a fault does

If a rule throws an error, only its block says "This part cannot be shown", with a button that draws it again. All other
blocks stay. This is also true for a line of `markdown.line`. On a server, the error goes to your application, as for each
component of React.

## Show pictures

A picture loads something from a different server, and this server then knows the reader. So a picture is a link, and your
application decides with `image`. It gives a safe address, more facts, or nothing.

```ts
const rules: MarkdownRules = {
  image: (address) =>
    address.startsWith('/files/')
      ? { src: address, original: address }
      : address.startsWith('https://')
        ? { src: address, asks: true }
        : undefined,
};
```

- `asks`: it loads only after a press on "Load image", and the server gets no address of your page.
- `original`: the window of the picture has a link "Open original".
- `fileName`, `facts` and `download` are for the head of the view in a
  [Viewer place](../components/layout/viewer-place.md#say-what-the-picture-is). Each picture of a text opens alone.
- `width` and `height`: its place has its form from the start. Without them, the place has a fixed form until the picture is
  there. An icon or a badge then stays in its line, and a very high picture shows its start: see
  [Prose image](../components/text/prose-image.md#reserve-the-space).
- `onSize` gets the natural size when the picture is there. Keep it and give it back as `width` and `height`, so that nothing
  moves in the next visit. The rule is asked again after `onSize`, so you can also give a different size, for example the half
  for a screenshot of a dense screen.
- `path` stands in the place of the address if the picture is not there, for example `docs/a.png`. Without `src`, your
  application says that the picture is not there, and nothing loads.
- `onOpen`: a press calls your function in the place of the window, with the button of the picture.

`image` can also give a link as the other rules do. Then nothing loads, and the name of the picture opens it.

A picture that does not load is one short line with its name and its `path` or its address.

[Pictures of a text](../../examples/markdown/pictures.tsx)

## Show the data of a table

When a table is complete, it shows its data. A column with only states such as "passed" gets an icon and a color. A column
of amounts, for example "12 KB" or "40%", gets a bar below each number. With more than 7 rows, the heads have a menu for the
sort, the filter and the groups. From 100 rows on, the table has pages of 50 rows. A long path can
break after each `/`, so its table needs less room on a phone.

[A table of an answer](../../examples/markdown/table.tsx)

The code for it is the [AnswerTable](../table/answer-table.md). It loads with the first table, and nothing moves.

`table` in the rules is your component for all tables. It gets the words and the content of each cell, and draws one
element.

```tsx
import type { MarkdownRules, MarkdownTableProps } from '@nodaic/chat/markdown';

const Results = ({ head, rows, growing }: MarkdownTableProps) => <MyTable head={head} rows={growing ? [] : rows} />;

const rules: MarkdownRules = { table: Results };
```

## Show lists and results as forms

Assistants write the same kinds of lists again and again. These get a form that is quicker to read:

| Form | The text |
| --- | --- |
| `steps` | A list with numbers, and each point starts in bold |
| `marks` | A list in which each point starts with a sign such as ✅ or ❌, or with a word such as `failed:` or `**High:**`. From 5 points on, a line above it counts them. |
| `files` | A list in which each point starts with the path of a file. `(+12 −3)` after it gets a bar. |
| `letters` | 2 to 8 points that start with `**A.**`, `**B.**` and so on |
| `facts` | A list of `**Name:** value` or `**Name** — value` |
| `pairs` | The same in paragraphs, or in the lines of one paragraph |
| `changes` | `48 s → 12 s` as such a value, with the difference |
| `lines` | `(+12 −3)`, for added and removed lines |
| `results` | `214 passed, 2 failed` |
| `heads` | `**Verified:**`, `**Tested:**`, `**Not tested:**`, `**Not verified:**`, `**Still open:**` or `**Blocked:**` directly before a list |
| `summary` | `**TL;DR:** …` as the first paragraph, also with `Summary`, `Result`, `In short` or `Bottom line` |
| `points` | Paragraphs that start with `**1. Title**`, `**2. Title**` and so on, with the blocks below them |
| `log` | Lines that a command printed stay lines, for example `git log --oneline`. Each line starts with a commit, a number or a date. |
| `formulas` | `$$x^2$$`, `\(x^2\)`, `\[x^2\]`, and a block of code with the language `math` |
| `index` | A long text with 4 titles or more gets links to them. |
| `lead` | A first sentence in bold is a little larger, in a long text. |

[Forms in an answer](../../examples/markdown/forms.tsx)

The words of the text do not change, so a copy and a search find the same as before. A name in a place of its own does not
show the colon or the dash after it, but a copy and a screen reader have it. The separators of a large number are also only
for the eye. The words for a state are English. Give `MarkdownTranslation` your `states`, and a list with these words gets its
form too. A word such as `High:` is a severity only if all points of the list start with one. While a text grows, a list has its places, and the colors come at its end. A form
of a paragraph comes when the paragraph is complete, and nothing above it moves. The next line of pairs or of a log waits until
its first letters say what it is, so it never jumps to a line of its own. A text that grew on the page gets no index
and no numbered points, because its words would move.

`forms` in the rules switches them off, all or some. `lead` is off until you switch it on. In a list, give `forms` to
`markdownWith`, because the index is a block of its own.

```tsx
<Markdown text={answer} rules={{ forms: { index: false, lead: true } }} />
```

## Find the same code

While the mouse is on a piece of code in a line, the same code at the other places of the answer has a quiet ground. So a
person sees where a commit or a name comes again. This adds no element.

## Draw the code of a language yourself

`blocks` has a component for a language, for example for a diagram. It draws one element. `growing` says that the code is not
complete. Write the name of the language in small letters. It is also for "MERMAID", and `suggestion` is also for
"suggestion:-0+1".

```tsx
import type { MarkdownCodeBlockProps, MarkdownRules } from '@nodaic/chat/markdown';
import { MermaidBlock } from '@nodaic/graph/mermaid';

const Diagram = ({ text, growing }: MarkdownCodeBlockProps) => <MermaidBlock text={text} growing={growing} />;

const rules: MarkdownRules = { blocks: { mermaid: Diagram } };
```

## Write a formula

`$$x^2$$` and `\(x^2\)` stand in the line. A formula alone in its paragraph is a block, and also `\[x^2\]` and a block of code
with the language `math`. A single `$` is money. The browser draws the formula, so there are no fonts to load.

## Show the message of a person

A person presses Enter for a new line. Set `lineBreaks` in the rules to keep these lines. The words of a person need no
forms. With `forms: false`, there are also no formulas, so `$$` stays `$$`.

```tsx
<Markdown text={message} rules={{ lineBreaks: true, forms: false }} />
```

## Trust the text or not

The text can come from a program that you do not trust. HTML stays a text, and a comment goes away. A link gets only `http`,
`https`, `mailto` or an address of your site. A link to a different site opens in a new tab. A part of a text that has
thousands of signs for the parser is drawn as a plain text, so that the page does not stop.

## Give it to a list

`markdown` cuts a text into blocks that draw the same alone. A list can then draw only the blocks near the view.
`markdownWith(rules)` has rules of its own.

```ts
import { markdown } from '@nodaic/chat/markdown';

const { blocks } = markdown.cut(answer, false);
const height = markdown.guess(blocks[0], 720);
```

## Write one line

`markdown.line` draws the code, the bold words and the links of one line, for example in a title or in a question. It adds
no element around them, and the rules of the page work in it. Signs for a list, a title or a formula stay a text, and a
picture is a link: the one of your rule, or its own address.

```tsx
<Text>{markdown.line('Stopped: you denied `rm -rf build`')}</Text>
```

[Lines with code and links](../../examples/markdown/lines.tsx)

In a button, no part of the line can be a link. Give `true` as the third argument: `markdown.line(text, undefined, true)`. A
link is then only its words, and the line is one `span`, so the gap of the button does not come between the words.

`markdown.lineWords` gives the same line without its signs, for a `title` or a search.

## Translate the texts

`MarkdownTranslation` translates the titles of the notes and the names for a screen reader. See
[Languages](../languages.md).

## Properties

[MarkdownProps](../../../packages/chat/src/components/markdown.tsx#MarkdownProps)

[MarkdownRules](../../../packages/chat/src/components/markdown-rules.tsx#MarkdownRules)

[MarkdownLink](../../../packages/chat/src/components/markdown-rules.tsx#MarkdownLink)

[MarkdownPicture](../../../packages/chat/src/components/markdown-rules.tsx#MarkdownPicture)

[MarkdownTableProps](../../../packages/chat/src/components/markdown-rules.tsx#MarkdownTableProps)

[LinkSource](../../../packages/chat/src/components/markdown-rules.tsx#LinkSource)
