---
title: Docs as code
description: Write Markdown in the repository. Build a static site with search, diagrams and working React examples.
order: 5
---

`@nodaic/docs` makes a site from the files in your repository. This documentation uses it.

```mermaid
flowchart LR
  accTitle: Build the documentation
  A[Markdown] -->|read| B[Build]
  C[Examples] --> B
  B --> D[Static site]
```

## Set up a site

Make a folder with a `package.json`, a file `docs.config.ts` and a first page in `docs/index.md`. The tool needs
Node 22.18 or newer.

```ts
import type { DocsConfig } from '@nodaic/docs';

export default {
  name: 'Acme',
  url: 'https://example.org/guide/',
  source: 'https://github.com/acme/app/blob/main/docs',
  components: 'src',
} satisfies DocsConfig;
```

[Read DocsConfig](../../packages/docs/src/config.ts#DocsConfig)

Then run a command in this folder.

| Command | Result |
| --- | --- |
| `nodaic-docs dev` | Shows the site, and loads a page again when you save a file |
| `nodaic-docs check` | Finds wrong links, missing files and Markdown that is not permitted |
| `nodaic-docs build` | Writes the site to `dist` |
| `nodaic-docs preview` | Shows the files in `dist` |

## Add a page

Create a Markdown file in `docs`. A folder makes a navigation group.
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
draws it with [GraphPicture](graph.md#show-a-picture).

## Add a live example

Save a React component in `examples`. Export it as the default.
Put a link to the file on a line with a blank line on each side.
For a property table, link to the source file and add the name of the props type.

```md
[Four kinds of buttons](../examples/button/variants.tsx)

[Read ButtonProps](../src/button.tsx#ButtonProps)
```

See the [Button page](components/actions/button.md) for both results.

## Add the styles of another package

An example can use a package that has its own style file. Give the name of the package and the file in
`docs.config.ts`.

```ts
styles: { '@nodaic/chat': '@nodaic/chat/styles.css' },
```

The build writes one CSS file for each entry. A page loads it only if one of its examples imports the
package.

## Put the site online

Set the public address in `docs.config.ts`, with its base path. Serve the files from `dist` under that path.
Use `404.html` for missing pages. The site needs no server code, and each page has a
[strict content policy](policy.md).

## Know the limits

Raw HTML and MDX are not permitted, so a page cannot start a script. The build stops with the file and the line
if a page is too large.

| Part | Limit |
| --- | --- |
| A Markdown file | 256 KiB |
| A line | 16,384 characters |
| A table | 10,000 cells |
| Lists and quotes in each other | 64 levels |
