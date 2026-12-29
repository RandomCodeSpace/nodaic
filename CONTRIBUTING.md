# Work on Nodaic

You need [pnpm](https://pnpm.io), which downloads the correct Node version, and [Go](https://go.dev) for the documentation.

```sh
pnpm install
pnpm dev        # the example application, with fast reload
pnpm check      # format, lint, types and the tests without a browser
pnpm test:browser   # the components in Chromium, Firefox and WebKit
pnpm test:e2e   # the built pages, with the strict content policy and axe
```

## Folders

| Folder | Content |
| --- | --- |
| `packages/ui` | Tokens, looks and components |
| `packages/graph` | The node graph, on [React Flow](https://reactflow.dev) |
| `cli` | The program in Go: it makes the documentation from Markdown, and answers coding agents |
| `packages/docs` | The part of the documentation that runs in the browser. The program has it in it |
| `site` | The documentation |
| `packages/chat` | Components for a conversation with an assistant |
| `packages/table` | A table for many rows: sort, filters, selection, pages and export |
| `packages/dates` | A calendar, and fields for a date, a range of dates and a time |
| `examples/pipeline` | An application that uses all of it. The browser tests run on it |

## Rules for a component

**React 18.3 and 19.** A component gets its ref through `withRef`. Do not use `use()`, `<Context>` as a
provider, or `ref` as a normal prop. `pnpm test:react-18` runs the tests with React 18. If the component needs the element
too, join the two refs with `useJoinedRef`.

**Chrome 111, Safari 16.4, Firefox 128, and newer.** The build (`scripts/build-css.ts`) compiles nesting,
`light-dark()` and media ranges for them. Put a newer feature in `@supports`, or add a fallback that
works. Do not use `:dir()`, because build tools replace it with languages. Use logical properties.

**One file for one component**, or for a few that only work together. Then an application loads only what
it uses.

**Use the element of the browser if it does the full job.** A checkbox, a radio button, a switch, a
select, a progress bar, a disclosure and the navigation drawer of `Shell` are native elements here. For
menus, dialogs, drawers, popovers, tooltips, tabs and comboboxes, use [Base UI](https://base-ui.com).

**Popups.** A popup goes into the container from `usePortalContainer()`, so that it keeps the look of the
`Theme` around it. It has the class `nd-popup`, and a row in a list has the class `nd-option`.

**Server HTML has no `style` attribute, no `<style>` element and no inline script.** A strict content
policy blocks them. Put a value that changes in an SVG attribute, or set it with a `ref` after the page
starts. The tests render each component on the server and fail if they find one.

**A look is only values.** A component reads `--nd-*` variables and has the same CSS for each look. If
two looks need a different form, add a token to each file in `src/looks`. Do not name a look in the CSS
of a component.

**A color has a meaning.** Use `data-tone` and the tone variables for a state. Never use a color as the
only sign of a state.

**Text sits in the middle of a control.** Add `var(--nd-nudge)` to the start padding of each line of
text that is centred in a box.

**CSS.** One class with the prefix `nd-` for each part, data attributes for variants, logical
properties, all inside `@layer nodaic.parts`. `:hover` goes inside `@media (hover: hover)`. Focus is
visible with `:focus-visible`. Sizes are in `rem`, and movement uses `--nd-fast` and `--nd-ease`.

**API.** Choices come as `options`, an array, so that the type of the value is known. The component accepts all props of its element, and puts the class of the caller after its own.
A value that the user changes has `value`, `defaultValue` and `onValueChange` (`onCheckedChange` for an
on/off control). A control without a visible text needs a `label` prop. Explain a prop only if its name
and type do not.

**Text.** Use simple English and short sentences. A text that a component has of its own is in `words.tsx`, so
that an application can translate it. `Table` and `Stat` also work in server components, so they take their
texts as props.

## Pages

Each component has a page in `site/docs/components` and examples in `site/examples`. See
[Docs as code](site/docs/docs-as-code.md). `pnpm run site` builds the packages, the program and the site. After that,
`pnpm --dir site dev` shows the site, and loads a page again when you save a file.

## Commits

Each commit has a signature and one line, for example `feat: add the menu`. The title of the pull
request becomes the commit on `main`.
