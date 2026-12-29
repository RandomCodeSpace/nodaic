---
title: Docs as code
description: Write Markdown in the repository. Build a static site with search, diagrams and working React examples.
order: 5
---

## Start the site

Run `pnpm --dir site dev` from the repository root. Edit a file in `site/docs`
and save it. The browser reloads the page.

```mermaid
flowchart LR
  accTitle: Build the documentation
  A[Markdown] -->|read| B[Build]
  C[Examples] --> B
  B --> D[Static site]
```

## Add a page

Create a Markdown file in `site/docs`. A folder makes a navigation group.
Use a small order number to put a page near the start. The title is the first
heading. Start the sections with two number signs.

```md
---
title: Forms
description: Put labels and hints next to your controls.
order: 6
---

## Label a field

Give each field a visible label.
```

Link to other Markdown files with relative paths. Use GitHub alerts for notes.
Use a fenced `mermaid` block for a flowchart. The build reads the diagram and
draws it with [GraphPicture](graph.md#show-a-picture). Raw HTML is not allowed.

## Add a live example

Save a React component in `site/examples`. Export it as the default.
Put a link to the file on a line with a blank line on each side.
For a property table, link to the source file and add the name of the props type.

```md
[Four kinds of buttons](../examples/button/variants.tsx)

[Read ButtonProps](../../packages/ui/src/components/button.tsx#ButtonProps)
```

See the [Button page](components/actions/button.md) for both results.

## Add the styles of another package

An example can use a package that has its own style file. Give the name of the package and the file in
`site/docs.config.ts`.

```ts
styles: { '@nodaic/chat': '@nodaic/chat/styles.css' },
```

The build writes one CSS file for each entry. A page loads it only if one of its examples imports the
package.

## Check and build

Run `pnpm --dir site check` to check the pages and links. Use `pnpm types` to
check the examples. Set the public address in `site/docs.config.ts`. Include the
base path, for example `https://example.org/guide/`. Run `pnpm --dir site build`.
Serve the files from `site/dist` under that path. Use `404.html` for missing pages.
