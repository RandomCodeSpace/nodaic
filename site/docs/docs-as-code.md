---
title: Docs as code
description: Build a site from the Markdown in your repository. Your MkDocs project works without a change.
order: 5
---

The program `nodaic` makes a static site from the files in your repository. It reads `mkdocs.yml` and the Markdown
of MkDocs, and gives the pages the design of Nodaic. This documentation uses it.

```mermaid
flowchart LR
  accTitle: Build the documentation
  A[Markdown] -->|read| B[Build]
  C[Examples] --> B
  B --> D[Static site]
```

It is one file, and it needs no Python and no Node. A site with 15,000 pages takes less than 5 seconds.

## Install the program

> [!NOTE]
> The program is not on npm yet. Until then, clone [the repository](https://github.com/RandomCodeSpace/nodaic) and
> run `pnpm install` and `pnpm run site`. You also need [Go](https://go.dev). The program is then in `cli/nodaic`.

```sh
npm install -D @nodaic/cli
npx nodaic build
```

There are programs for macOS, Linux and Windows, each for arm64 and x64.

## Set up a site

If you have a project for MkDocs, you are ready. If not, make a file `mkdocs.yml` and a first page in
`docs/index.md`.

```yaml
site_name: Acme
site_url: https://example.org/guide/
repo_url: https://github.com/acme/app
edit_uri: blob/main/docs/
```

Then run a command in this folder.

| Command | Result |
| --- | --- |
| `nodaic dev` | Shows the site, and loads a page again when you save a file |
| `nodaic check` | Finds wrong links, missing files and wrong diagrams |
| `nodaic build` | Writes the site to `site` |
| `nodaic preview` | Shows the site that is written |

`-strict` stops the build at a fault. Use it in your pipeline.

## Add a page

Create a Markdown file in `docs`. If `mkdocs.yml` has no `nav`, a folder makes a navigation group, and a small `order`
puts a page near the start.

```md
---
title: Forms
description: Put labels and hints next to your controls.
order: 6
---

## Label a field

Give each field a visible label.
```

Link to other Markdown files with relative paths.

## Use what you know from MkDocs

Set the names in `markdown_extensions`, as for MkDocs. Each part gets the design of Nodaic.

=== "Notes"

    !!! tip "Start small"
        One page with a good example helps more than ten empty ones.

    ??? note "Open this one"
        A closed note hides what only some readers need.

=== "Code"

    ``` { .yaml .annotate title="mkdocs.yml" hl_lines="3" linenums="1" }
    site_name: Acme
    markdown_extensions:
      - pymdownx.superfences # (1)!
    ```

    1.  Tabs and notes can have code in them.

=== "Text"

    Press ++ctrl+k++ to search. ==Mark== a word, or correct it: {~~teh~>the~~}.

    [=60% "24 of 40 pages"]

| Part of MkDocs | Here |
| --- | --- |
| `nav`, `exclude_docs`, `use_directory_urls`, `INHERIT` and `!ENV` | The same |
| `extra_css`, `extra_javascript`, templates and hooks | No effect. The design is always the one of Nodaic |
| Plugins in Python | No effect. The search is always there |
| Settings with no effect | The program names each one |

## Draw a diagram

Write a fenced `mermaid` block. The build draws it, so the page needs no script for it, and a wrong diagram gives a
message with its line. See [Mermaid](mermaid.md).

## Add a live example

Save a React component in a folder and export it as the default. Give the folder, and the folder of your sources, in
`mkdocs.yml`.

```yaml
extra:
  nodaic:
    look: transit
    examples: examples
    components: src
    styles:
      '@acme/charts': '@acme/charts/styles.css'
```

Put a link to the file on a line of its own. For a property table, link to the source file and add the name of the
type.

```md
[Four kinds of buttons](../examples/button/variants.tsx)

[ButtonProps](../src/button.tsx#ButtonProps)
```

See the [Button page](components/actions/button.md) for both results. A page loads a style file from `styles` only if
one of its examples imports the package. For examples, the folder needs an installed `react` and `react-dom`.

## Set the look

| Setting in `extra.nodaic` | Values | Default |
| --- | --- | --- |
| `look` | `paper`, `transit` | `paper` |
| `scheme` | `light`, `dark`, `system` | From `theme.palette`, or `system` |
| `images` | Servers for pictures, for example `img.shields.io` | None |

## Put the site online

Set the public address in `site_url`. All addresses in the site are relative, so it works in each folder of a server.
Use `404.html` for missing pages. The site needs no server code, and each page has a
[strict content policy](policy.md).

A page cannot start a script. The program takes scripts, frames, forms and `style` out of raw HTML, and tells you the
line.

## Ask an agent

`nodaic mcp` gives your documentation to a coding agent, offline. See [Coding agents](agents.md).
