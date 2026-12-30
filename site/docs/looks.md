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
| `data-nd-motion` | `full`, `less`, `steps`, `none` | The setting of the system |

## Follow the system

Choose `system` to follow the device setting. The colors change when the device
changes from light to dark. To keep a chosen scheme, save it in local storage.
Read it in an external script in the page head before the browser draws the page.

## Show less movement

The components follow the setting of the system for less movement. To switch most movement off in your application
also without that setting, set `data-nd-motion="less"` on the `html` element. To follow the system again, remove
the attribute. `Theme` has the property `motion` for one section.

The value `steps` is for a remote screen, which sends each change as a picture. It is the same as `less`, but the marks
of running work still move, about eight times in each second: a `Spinner`, a busy `Button` and an endless `Progress`.

With `none`, nothing moves. The marks of running work stand still, so say in words that something runs. With `full`,
everything moves, also if the system wants less. Use it only for a choice of the user.

A change of the attribute is cheap, also on a page with many elements. So you can stop the marks while your page has much
to do.

A mark of running work is still in a part that is `inert`. To keep all marks of one section still, for example in a list
beside the work that a person looks at, set `data-nd-marks="still"` on an element around them. Each mark keeps its form and
has no animation at all, so it costs nothing. The rest of the section moves as before.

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

The colors of a look are properties of CSS: use `var(--nd-panel)` for a quiet box. For a control of your own, use
`var(--nd-field-fill)`, which is right on each surface, with `box-shadow: var(--nd-field-edge)` if a person writes in it. This line is quiet in Paper, so give the field a label.
For a control that only its line shows, for example an empty box, use the color `var(--nd-control-line)`.

## Use a font in a picture

A picture in SVG that an `<img>` shows can use only a font that is inside it. The files of the fonts are in
`@nodaic/ui/fonts`, for example `@nodaic/ui/fonts/figtree-latin-wght-normal.woff2`. Put the bytes of the file into the
picture. The licenses of the fonts are in the same folder.
