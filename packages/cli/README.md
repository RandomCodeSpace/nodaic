# Nodaic

Build a documentation site from Markdown and a `mkdocs.yml` file. You can also
give a coding agent access to the Nodaic documentation offline.

```sh
npm install -D @nodaic/cli@nightly
```

Run these commands in the folder with `mkdocs.yml`.

```sh
npx nodaic dev      # Show changes as you work
npx nodaic check    # Check links and examples
npx nodaic build    # Write the site
npx nodaic preview  # Show the built site
npx nodaic mcp      # Start the offline MCP server on standard input and output
```

[Documentation](https://randomcodespace.github.io/nodaic/)
