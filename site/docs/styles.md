---
title: Style files
description: Load the CSS of only the components that you use, and keep the styles of your page.
order: 3
---

## Let Vite load the styles

With Vite, a plugin brings the styles of each component with its code. A component that loads later brings its styles
later. You need no list.

```ts
import { nodaicStyles } from '@nodaic/ui/vite';
import { defineConfig } from 'vite';

export default defineConfig({ plugins: [nodaicStyles()] });
```

The package that has this file must have `@nodaic/ui` in its own `package.json`.

Import only a look, its fonts and the rules of the page in your application.

```ts
import '@nodaic/ui/paper.css';
import '@nodaic/ui/paper-fonts.css';
import '@nodaic/ui/css/page.css';
```

It works for `@nodaic/ui` and `@nodaic/chat`. For the other packages, import their `styles.css`.

## Join the parts that load ahead

An application can load its next parts with `import()` while a person looks at the first page. Then each component is a file of
its own, and each file costs time. `readAhead` joins them: all styles of these parts are one file, and the code of each part is
one file. The other styles of Nodaic that come later are one file too.

```ts
import { nodaicStyles, readAhead } from '@nodaic/ui/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [nodaicStyles()],
  build: {
    rolldownOptions: {
      output: { codeSplitting: { groups: readAhead(['src/settings.tsx', 'src/usage.tsx']) } },
    },
  },
});
```

- Give the modules in the order in which the application loads them. The paths start from the folder where the build runs, or
  from `root`.
- What the first page needs stays in its files. The rest has only the components that the parts really use.
- Put your own groups before these, for example for a test page that shares code with a part.
- `not` leaves out modules, for example a library that a part only names. Use it only for modules that need nothing else.

If a file from here and a different file need each other, their code would not start. A bundler says nothing about that, so
`nodaicStyles` stops the build with the names of the files.

## Load one file for each component

`@nodaic/ui/styles.css` has the styles of all components. A smaller page is possible: each component also has a
file of its own. Its name is the name of the component in lower case with hyphens. The file of `IconButton` is
`icon-button.css`.

Make one CSS file in your application, with a list of the components that you use.

```css
@import '@nodaic/ui/paper.css';
@import '@nodaic/ui/paper-fonts.css';
@import '@nodaic/ui/css/page.css';

@import '@nodaic/ui/css/button.css';
@import '@nodaic/ui/css/icon-button.css';
@import '@nodaic/ui/css/text-input.css';
@import '@nodaic/ui/css/tooltip.css';
```

The order has no effect. A file loads what it needs, for example `tooltip.css` loads `popup.css`. Vite and esbuild
put a file that more components need into the result one time.

> [!NOTE]
> With webpack, set `experiments.css` to `true`. The `css-loader` copies such a file more than one time.

`@nodaic/chat` has such files too, for example `@nodaic/chat/css/step.css`. They load what they need of `@nodaic/ui`.

## Keep the styles of your page

`page.css` has the rules for the page itself: the background, the font of `body`, the scrollbars, the color of a
selection and `box-sizing` for all elements. Leave it out if your application has its own rules. The components keep
their design.

Without `page.css`, the components are light until you set `data-nd-scheme` on the `html` element. See
[Looks and schemes](looks.md).

## Scroll bars

At rest, a scroll bar of Nodaic shows nothing. While a person moves the content, a small mark shows the place. It always
has the same size. It does not show when a script moves the content, for example at a new line of an answer. The pointer
can take the bar as any other. `page.css` gives the same bar to the page and to each box of your application that
scrolls.

While a person moves the content of a box, its bar goes away for a moment, because Chromium draws the complete box again in each
step if the bar has a design. A clear border of 8 px keeps its room, so no text moves. The box has `data-nd-scrolls="now"` in this
time, and your styles can ignore it. The bar comes back 0.2 seconds after the last step, and at once when the pointer goes to its
place.

- A box with a border of its own, and one that a wider border would change, keeps its bar.
- A phone keeps the bar of its system. If a person wants more contrast, the browser shows its own bar.
- Firefox has no such mark. It shows a thin, quiet bar.
- `scrollbar-color` on your page switches this bar off, also in the components. The browser then uses your color.
- In a page without a script of Nodaic, the bar of the page shows its mark always.

## Find the file of a family

Some files have more than one component. Each of these components also has a file with its own name, which loads the
file of the family. All icons are in `icons.css`.

| File | Components |
| --- | --- |
| `avatar.css` | `Avatar`, `AvatarGroup` |
| `button.css` | `Button`, `IconButton`, `ButtonLink`, `IconLink` |
| `command-log.css` | `CommandLog`, `CommandPrompt` |
| `dialog.css` | `Dialog`, `DialogClose` |
| `document-tabs.css` | `DocumentTabs`, `DocumentTabPanel` |
| `group.css` | `Group`, `Actions` |
| `icons.css` | All icons |
| `input.css` | `TextInput`, `TextArea`, `SearchInput` |
| `line-remark.css` | `LineRemark`, `LineRemarkField` |
| `list.css` | `List`, `ListCell`, `ListItem` |
| `menu.css` | `Menu`, `MenuItem`, `MenuSeparator`, `MenuGroup`, `MenuContent`, `MenuFoot`, `MenuCheckboxItem`, `MenuRadioGroup`, `MenuSubmenu` |
| `meters.css` | `SegmentMeter`, `GroupMeter`, `ShareMeter`, `ForecastMeter`, `DiffMeter`, `MeterColor`, `MeterKey`, `ForecastKey` |
| `nav.css` | `NavTabs`, `NavList`, `NavItem` |
| `pane-foot.css` | `PaneFoot`, `PaneQuestion` |
| `progress.css` | `Progress`, `Meter` |
| `prose.css` | `Prose`, `ProseTable` |
| `row.css` | `Row`, `RowList`, `RowArea`, `RowGroup` |
| `row-ground.css` | `RowGround`, `RowPress` |
| `setting.css` | `Setting`, `SettingGroup` |
| `shell.css` | `Shell`, `RailButton`, `Bar`, `Spacer` |
| `slider.css` | `Slider`, `RangeSlider` |
| `timeline.css` | `Timeline`, `TimelineItem` |
| `tooltip.css` | `TooltipProvider`, `Tooltip` |

## Use it with Tailwind 4

Put this line before the first `@import`. Then the utilities of Tailwind can change the layout of a component, and the
reset of Tailwind does not change its design.

```css
@layer theme, base, nodaic, components, utilities;
```
