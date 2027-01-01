---
title: Looks and schemes
description: Select a look for the page or for one part of it. Each look has light and dark colors.
order: 2
---

## Choose a look

Paper uses warm surfaces and soft shadows. Transit uses strong lines and a dark
top bar. Both use the same components.

To let people switch looks, load both sets of styles after the base styles.

```ts
import '@nodaic/ui/styles.css';
import '@nodaic/ui/paper.css';
import '@nodaic/ui/paper-fonts.css';
import '@nodaic/ui/transit.css';
import '@nodaic/ui/transit-fonts.css';
```

Set the look and scheme on the root element.

```html
<html lang="en" data-nd-look="transit" data-nd-scheme="system">
```

| Attribute | Values | Default |
| --- | --- | --- |
| `data-nd-look` | `paper`, `transit` | `paper` |
| `data-nd-scheme` | `light`, `dark`, `system` | `system` |
| `data-nd-motion` | `full`, `none` | The setting of the system |

## Follow the system

Choose `system` to follow the device setting. The colors change when the device
changes from light to dark. To keep a chosen scheme, save it in local storage.
Read it in an external script in the page head before the browser draws the page.

## Stop the spinner

Nothing moves by itself, so a page is fast also on a remote screen. Windows and menus open at once, and a color changes at
once. Only the [Spinner](components/feedback/spinner.md) blinks, two times a second.

It stands still if the system wants less movement. With `data-nd-motion="none"` on the `html` element, it always stands
still, so say in words that something runs. With `full`, it moves also if the system wants less. Use it only for a choice of
the user. `Theme` has the property `motion` for one section.

## Change one section

Use `Theme` to give a section its own look. Omit `scheme` to keep the page scheme.

```tsx
import { Button, Theme } from '@nodaic/ui';

export function Preview() {
  return (
    <Theme look="transit" scheme="dark">
      <Button>Open preview</Button>
    </Theme>
  );
}
```

## Color your own box

The colors of a look are properties of CSS: use `var(--nd-nested)` for a quiet box. For a control of your own, use
`var(--nd-field-fill)`, which is right on each surface, with `box-shadow: var(--nd-field-edge)` if a person writes in it. This line is quiet in Paper, so give the field a label.
For a control that only its line shows, for example an empty box, use the color `var(--nd-control-line)`.

## Know the ground of a pane

In a [Workspace](components/layout/workspace.md), the content is the lightest ground of the window, and the sidebar and the panel
are darker. Each of them gives its own values to `--nd-surface` (the ground), `--nd-raised` (a card on it), `--nd-edge-raised`
(the edge of a card) and `--nd-code` (the ground of code). So your own box is right in each pane if it uses these names, and not
`--nd-canvas` or `--nd-panel`. A column that is not a part of the workspace gets the same with a [Pane](components/layout/pane.md).

## Load the fonts first

The browser finds the fonts only when it shows the first words. Each font that arrives later gives the page a new layout. To
have one layout, name the fonts of the first picture in the head of the page. With Vite, use the path of the package: Vite
gives this line and the CSS the same file.

```html
<link rel="preload" as="font" type="font/woff2" crossorigin
  href="/node_modules/@nodaic/ui/dist/fonts/figtree-latin-wght-normal.woff2" />
```

| Look | Text | Icons | Code |
| --- | --- | --- | --- |
| Paper | `figtree-latin-wght-normal` | `icons-thin` | `jetbrains-mono-latin-wght-normal` |
| Transit | `overpass-latin-wght-normal` | `icons` | `overpass-mono-latin-wght-normal` |

Name only the look that the page starts with, because the browser loads these files immediately. Name the font for code only
if the first picture has code.

## Use a font in a picture

A picture in SVG that an `<img>` shows can use only a font that is inside it. The files of the fonts are in
`@nodaic/ui/fonts`, for example `@nodaic/ui/fonts/figtree-latin-wght-normal.woff2`. Put the bytes of the file into the
picture. The licenses of the fonts are in the same folder.
