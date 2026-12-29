---
title: Get started
description: Install Nodaic, load a look and show a first form.
order: 1
---

> [!NOTE]
> Nodaic is not on npm yet. Until then, clone [the repository](https://github.com/RandomCodeSpace/nodaic),
> run `pnpm install` and `pnpm dev`, and change the example application.

## Load the styles

Load the base, one look and its fonts one time, at the start of your application.

```ts
import '@nodaic/ui/styles.css';
import '@nodaic/ui/paper.css';
import '@nodaic/ui/paper-fonts.css';
```

The CSS is in a [cascade layer](https://developer.mozilla.org/en-US/docs/Web/CSS/@layer). Your own CSS wins
without `!important`.

## Load the styles of one more package

The packages `@nodaic/chat`, `@nodaic/table`, `@nodaic/dates` and `@nodaic/graph` have a style file of their
own. Load it only if you use the package, after the styles of `@nodaic/ui`.

```ts
import '@nodaic/ui/styles.css';
import '@nodaic/ui/paper.css';
import '@nodaic/ui/paper-fonts.css';
import '@nodaic/dates/styles.css';
```

## Show a form

Nothing else is necessary: no provider and no setup.

[A form](../examples/form.tsx)

## Know what works

| Tool | Versions |
| --- | --- |
| React | 18.3 and 19, also with server components |
| Chrome and Edge | 111 and newer |
| Safari | 16.4 and newer, on the Mac and on the phone |
| Firefox | 128 and newer |

## Go on

- [Change the look and the scheme](looks.md)
- [Use a strict content policy](policy.md)
