# Markdown as MkDocs reads it

`New` makes a reader for the `markdown_extensions` of a site, and `Read` reads one file. The parser is
[goldmark](https://github.com/yuin/goldmark) with the block and text rules of Python-Markdown and PyMdown.

## Extensions

Always on: tables, fenced code, `toc`, front matter, and the alerts of GitHub (`> [!NOTE]`).

If `mkdocs.yml` has them: `abbr`, `admonition`, `attr_list`, `def_list`, `extra`, `footnotes`, `md_in_html`, `nl2br`,
`sane_lists`, `smarty`, `callouts` (`> NOTE: Text`), and from PyMdown `arithmatex`, `betterem`, `blocks.*`, `caret`,
`critic`, `details`, `emoji`, `extra`, `highlight`, `inlinehilite`, `keys`, `magiclink`, `mark`, `progressbar`,
`saneheaders`, `smartsymbols`, `snippets`, `superfences`, `tabbed`, `tasklist` and `tilde`. `Unknown` gives the names of
all others.

With `Options.Annotate`, or with the class `annotate` on a fence, `# (1)!` in a comment of the code is a link to the
list after the code. The number is in `data-number`, so a copied text does not have it.

## Tests

`testdata/pages` has pages with the structure that the real programs give. To make the structure again after a change:

```sh
uv run --with markdown==3.11.5 --with pymdown-extensions==14.1 --with mkdocs==1.6.1 \
  --with mkdocs-material==9.8.3 --with markdown-callouts==0.4.0 --with html5lib==1.1 \
  cli/internal/markdown/testdata/expect.py
```

`MARKDOWN_PAGES` names another folder with pages, for example from a real site.

## Differences that stay

| Difference | Reason |
| --- | --- |
| Scripts, styles, frames, forms, SVG and unknown elements go away, also `style`, `on…` and `javascript:` | The content policy of the site. Each one gives an issue |
| Comments are not in the page | They are for the author |
| Notes, disclosures, tables, tabs and buttons have the markup of Nodaic | The look |
| The first column of a table is a row header, and only the alignment to the right stays | `Table` of Nodaic |
| An emoji is its Unicode sign | No pictures from other servers |
| Mermaid is always a diagram | A site needs no `custom_fences` |
| Text directly after a fence is a paragraph | Python-Markdown leaves it without an element |
| Critic marks in code stay text, and marks over blocks work only on their own lines | Python changes the code of the page |
| A front matter with a fault is not shown | The author gets an issue. MkDocs shows it as text |
| A snippet that does not exist gives an issue. An address is not loaded | A build works offline |
| `### Text` in the title of a note or a disclosure is text, and in the title of a block it loses its marks | A heading is not possible there |
| A disclosure without a title has the title "Details" | The name that a browser shows |
| A block without an end, or with a wrong option, gives an issue | PyMdown says nothing |
| A progress bar has no classes for its value | The look |

Not here: `wikilinks`, `fancylists`, `b64`, `mdx_include`, annotations outside of code, `link_text` of captions, short
links of `magiclink` to issues and users, and steps for `linenums`.

## Parts that need a style

| Selector | Part |
| --- | --- |
| `.docs-annotation` | The link in the code. It is empty, so show it with `content: attr(data-number)` |
| `.docs-caption` | The number of a figure |
| `.docs-progress` | The text and its `.nd-progress`. Both are a `span`, so the bar needs `display: block` |
| `img[data-scheme]` | A picture for one color scheme: `light` or `dark` |
