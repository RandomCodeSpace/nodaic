---
title: Link
description: Text that goes to a different page.
order: 402
---

[A link in a sentence](../../../examples/link/basic.tsx)

Use a link to go to a page. For an action, use a [Button](../actions/button.md). For a link that looks as a
button, use `ButtonLink`.

## Do an action in a sentence

Give `onClick` and no `href`. Then it is a button for the keyboard and for a screen reader, but it looks as a link and
breaks with the text.

[A sentence with an action](../../../examples/link/action.tsx)

## Show a name in a list

`quiet` has the color of the text, and a line only at the pointer and the focus. Use it for names in a list or a table, where each
name is a link. In a sentence, the line must stay, or nobody finds the link.

```tsx
<Link quiet href="/files/contract">Contract.pdf</Link>
```

With a `tone`, it has the color of this meaning, as a quiet [Button](../actions/button.md) has. For example, `quiet tone="info"` is a
name in the color of a link, and the place around it says that it is one.

## Mark another site

Set `external`. The link gets an icon, and a screen reader says that the page is on another site.

[A link to another site](../../../examples/link/external.tsx)

## Open in a new tab

Set `target="_blank"` only if the user would lose work. A screen reader then says "opens in a new tab".

[A link that opens a new tab](../../../examples/link/tab.tsx)

## Write a clear text

The text of a link must say where it goes, also without the sentence around it. Do not write "here".

## Properties

The link also accepts the attributes of an `a`.

[LinkProps](../../../../packages/ui/src/components/link.tsx#LinkProps)
