---
title: Skip link
description: Goes to the content of a page, for a person with a keyboard.
order: 709
---

[Press Tab in this page](../../../examples/skip-link/basic.tsx)

A person with a keyboard must not go through the complete navigation on each page. This link is the first stop of the Tab
key, and it goes to the content. Nobody sees it before it has the focus. Then it stands above all other parts.

Put it before all other parts of the page, also before a [Shell](../layout/shell.md) or a
[Workspace](../layout/workspace.md).

## Choose where it goes

Set `href` to the `id` of the content. This works before the JavaScript starts.

If your application has its address after the `#`, set `onClick` and give the focus to the content. The `main` element of a
`Workspace` can take the focus. A different element needs `tabIndex={-1}`.

```tsx
<SkipLink onClick={() => document.querySelector('main')?.focus()} />
<Workspace>…</Workspace>
```

## Properties

It also accepts the attributes of a link or of a button.

[SkipLinkProps](../../../../packages/ui/src/components/skip-link.tsx#SkipLinkProps)
