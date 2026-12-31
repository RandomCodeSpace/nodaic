# Work on Nodaic

You need [pnpm](https://pnpm.io), which downloads the correct Node version, and [Go](https://go.dev) for the documentation.

```sh
pnpm install
pnpm dev        # the example application, with fast reload
pnpm check      # format, lint, types and the tests without a browser
pnpm test:browser   # the components in Chromium, Firefox and WebKit
pnpm test:e2e   # the built pages, with the strict content policy and axe
pnpm budgets    # writes what each component costs now, see bench/README.md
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
| `bench` | What each component costs: the budgets, and the measures of time. See [its page](bench/README.md) |
| `examples/pipeline` | An application that uses all of it. The browser tests run on it |

## Only the layout is open

An application can change only the layout of a component: its place, its size, its margin and the order in a row.
All the rest stays well designed. Four parts make this true, and tests go over all components.

- **CSS.** The build adds `!important` to each design property (`scripts/closed-css.ts`), and
  `packages/ui/src/styles/guard.css` gives the other elements their normal value. Thus each element that a component
  makes needs a class: `nd-` and what it is, or `nd-part` if it has no rule. At the end stands the class `nd`, which all
  elements have: one rule for it protects them from the styles of a page. `cx` adds it itself. For very many equal elements, write a rule
  with `all: revert` in `@layer nodaic.guard` in the file of the component. A control takes its font from the tokens,
  and not from the text around it.
- **Attributes.** Take them from `NativeProps`, which has no `style` and no color.
- **Types.** A set of values is a union. The types in `closed-types.ts` close wrong combinations: `Valued`, `Openable`
  and others. `Name` and `Title` do not accept an empty text. The value of a choice has the type of its `options`.
- **JavaScript.** A value that does not exist gives the normal look. Give the normal value in the CSS of the class, or
  use `oneOf`.

## Each selector has a key

A browser finds a rule by the class, the attribute or the element name in the last part of its selector. A last part
such as `*`, `:first-child` or `:not(.a)` has none, so the browser tries the rule on each element of the application.

- Give the element a class. For the text of an application in a box, use the class `nd-flow`, or name the elements.
- `:is(.a, .b):hover` is correct. The build (`scripts/keyed-css.ts`) writes one selector for each part. The parts must
  have the same specificity.
- A test finds a selector without a key. Its list of exceptions has a reason for each one.

Each component also has a CSS file of its own in `dist/css`. The build finds what it needs from the classes and the
imports in the sources (`packages/ui/scripts/css-parts.ts`). The order of these files must have no effect.

## Add a component

1. Write it in `packages/ui/src/components`, with its CSS file in `styles/index.css` and its line in `index.ts`.
2. Add an example to `packages/ui/tests/parts.tsx`, or to `inside` if it needs a different component around it. The
   tests then draw it with each of its values, with a wrong value, with no text, with a word of 200 letters, with 50
   entries, from right to left, and with CSS that attacks it. Mark an element that the application gives with
   `data-own-content`.
3. Add a correct use and a wrong use of each new rule to `packages/ui/tests/values.types.tsx`.
4. Run `pnpm budgets`: it writes the budget of the component. If a list uses it, or if it is closed at first, give it a
   usual form in `bench/forms.tsx`.
5. Write its page, see [Pages](#pages).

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
select, a progress bar, a disclosure and the navigation drawer of `Shell` are native elements here. A combobox, a toast
and a toolbar use [Base UI](https://base-ui.com). A menu and a tooltip are code of Nodaic, because a long list can have
one in each row: `menu-control.ts` and `tooltip-control.ts` listen one time for the complete page.

**Windows and popovers.** Use `Window` for a window above the page, and `Floating` for a panel beside something. Both
use one engine, `layers.ts`: it knows the newest part, and gives it `Escape`, a press outside and Back. The rest of the page
gets `aria-hidden` while a window is open, and `behind.ts` keeps the focus and the presses away from it. Do not use `inert` for
much content: the browser gives each element in it a new style. A script asks `isOff()` if a part is out of use. A closed part has no element and no listener. An element of the browser
(`<dialog>` or `popover`) is above all other parts, so a list or a message could not stand above it.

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
properties, all inside `@layer nodaic.parts`. Write `@media (prefers-reduced-motion: reduce)` outside of a rule: the
build adds the same for `data-nd-motion`. A script asks `lessMotion()`. An endless mark ends with
`infinite var(--nd-marks, running)`, so that it stops in an `inert` part, and has a rule with `steps()` for
`[data-nd-motion='steps']`. `:hover` goes inside `@media (hover: hover)`. Focus is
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

## Releases

Each change of a package in `main` publishes a test version to npm, for example `0.2.0-nightly.12`.
`npm install @nodaic/ui@nightly` gives the newest one. A normal `npm install` never gives a test version.

A signed tag publishes a version for everybody. After it, raise the number in `VERSION` of `release.yml`.

```sh
git tag -s v0.2.0 -m v0.2.0 && git push origin v0.2.0
```

Only the workflow `release.yml` can publish to npm. It has no token: npm trusts exactly this workflow of this repository.
Only an administrator can create such a tag. If the workflow stops, start it again: it continues after the last package.
