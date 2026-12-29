---
title: Coding agents
description: Give your agent the documentation of Nodaic, for exactly your version and without a network.
order: 8
---

An agent that writes code often guesses the name of a component or a property. The program `nodaic` has this
documentation in it, and answers the questions of the agent with [MCP](https://modelcontextprotocol.io). It works
offline: it uses only the standard input and output of your computer.

## Connect an agent

Give your agent the command `nodaic mcp`. Most agents have a file for this, for example:

```json
{
  "mcpServers": {
    "nodaic": { "command": "nodaic", "args": ["mcp"] }
  }
}
```

## Know what the agent can do

| Tool | Answer |
| --- | --- |
| `find` | The pages for a task, for example "choose a date range" |
| `read` | One page as text, with the source of its examples and all properties |
| `check_diagram` | The line and the reason, if a [Mermaid text](mermaid.md) is wrong |
| `check` | The faults of your own documentation site |

All tools only read. No tool changes a file.

## Use it for your own site

Start the agent in a folder with `mkdocs.yml`. Then `find` and `read` also give the pages of your site, as they are
now, and `check` finds wrong links, missing files and wrong diagrams. See [Docs as code](docs-as-code.md).
