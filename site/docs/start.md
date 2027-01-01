---
title: Get started
description: Install Nodaic, load a look and show a first form.
order: 1
---

## Install the package

```sh
npm install @nodaic/ui
```

The larger parts have a package of their own. Install only what you use.

| Package | Content |
| --- | --- |
| `@nodaic/graph` | [Diagrams](mermaid.md) from a text, a [graph](graph.md) that a person can change, and [charts](charts.md) |
| `@nodaic/table` | [A table](table/data-table.md) for many rows, and [one for a long text](table/answer-table.md) |
| `@nodaic/dates` | [Fields for a date and a time](dates/overview.md) |
| `@nodaic/chat` | [A conversation](chat/overview.md) with an assistant |
| `@nodaic/cli` | [Documentation from Markdown](docs-as-code.md), and answers for [coding agents](agents.md) |

> [!NOTE]
> Nodaic is new. Before version 1.0, a version such as 0.2 can change names. The
> [releases](https://github.com/RandomCodeSpace/nodaic/releases) say what changed. Keep all packages of Nodaic on the same
> version.

## Load the styles

Load the base, one look and its fonts one time, at the start of your application.

```ts
import '@nodaic/ui/styles.css';
import '@nodaic/ui/paper.css';
import '@nodaic/ui/paper-fonts.css';
```

`styles.css` has all components. To load only what you use, or to keep the styles of a page that exists, see
[Style files](styles.md).

```css
@import '@nodaic/ui/paper.css';
@import '@nodaic/ui/css/button.css';
@import '@nodaic/ui/css/tooltip.css';
```

With Tailwind 4, put `@layer theme, base, nodaic, components, utilities;` before the first `@import`.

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

## Let TypeScript help

A value that does not exist does not compile. The same is true for two properties that make no sense together, and
for an empty name for a screen reader. Keep a value in your application with two properties, for example `value`
and `onValueChange`, or `open` and `onOpenChange`. Or let the component keep it, with `defaultValue`.

The value has the type of your `options`. For a state in your application, write this type.

```tsx
const sizes = [
  { value: 's', label: 'Small' },
  { value: 'l', label: 'Large' },
] as const;

type Size = (typeof sizes)[number]['value'];

const [size, setSize] = useState<Size>('s');
```

## Change the layout

The design of each component is fixed: its colors, letters, borders, shadows and inner space. So your
application looks correct in each look and scheme, also when Nodaic changes.

You control the layout. Put the components in order with [Stack](components/layout/stack.md) and
[Grid](components/layout/grid.md), or give them a class of your own. A class can change the place, the size and
the margin.

```css
.sign-in {
  max-inline-size: 24rem;
  margin-inline: auto;
}
```

| You want to change | Use |
| --- | --- |
| The importance or the state | The properties of the component, for example `variant` and `tone` |
| All colors | [A look and a scheme](looks.md) |
| The place, the size, the margin | A class on the component |
| Your own elements | Your CSS with the tokens, for example `color: var(--nd-dim)` |

A component does not accept `style`, and CSS for its design does nothing, also with `!important`.

## Keep a page for its next visit

React 19 can hide a part and keep it: put it in `<Activity mode="hidden">`. The components are made for this. When the part shows
again:

- A list, a conversation and a file view have the same place and the same open parts. A conversation that was at its end is at its
  new end.
- What was open above the page is closed: a menu, a popover, a tooltip, a window. It closes when the part is hidden, and
  `onOpenChange` says it with the reason `hidden`. A window with words that are not saved stays open.
- Nothing takes the focus, and nothing is measured before the part has a size. Your application can also take the box of the
  part out of the page in this time.

Without `Activity`, `hidden` on an element around the part keeps the places too. React does not know then that nobody sees the
part, so what is open above the page stays open. Put `Covered` around the page and say when it is covered:

```tsx
<Covered value={covered}>
  <div className={covered ? 'page behind' : 'page'}>{page}</div>
</Covered>
```

`Covered` has no element, and nothing runs when the page shows again. So it is also for a page that stays ready behind a different
one with `content-visibility: hidden`. It closes menus, popovers, tooltips and windows with the reason `hidden`. A panel of a
`Workspace` in the page is a part of the page and stays.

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
