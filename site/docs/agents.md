---
title: Coding agents
description: Give your agent the documentation of Nodaic, for exactly your version and without a network.
order: 10
---

An agent that writes code often guesses the name of a component or a property. The program `nodaic` knows the
complete design system: this documentation, all components with their properties, all icons and all tokens. It
answers the questions of the agent with [MCP](https://modelcontextprotocol.io), and it checks the code that the agent
wrote. It works offline: it uses only the standard input and output of your computer.

## Connect an agent

[Install the program](docs-as-code.md#install-the-program), and give your agent the command `nodaic mcp`. Most agents have
a file for this, for example:

```json
{
  "mcpServers": {
    "nodaic": { "command": "npx", "args": ["nodaic", "mcp"] }
  }
}
```

## Know what the agent can do

| Tool | Answer |
| --- | --- |
| `find` | The pages for a task, for example "choose a date range" |
| `read` | One page or one component as text: the source of the examples, and all properties with types and defaults |
| `list` | All components, icons, tokens or packages. Each token has its value for both looks, light and dark |
| `check_code` | What is wrong in React code: names and properties that do not exist, values that are not possible, missing properties, classes that try to change the design, and colors that do not come from a token |
| `check_diagram` | The line and the reason, if a [Mermaid text](mermaid.md) is wrong |
| `check` | The faults of your own documentation site |

All tools only read. No tool changes a file.

## Use it for your own site

Start the agent in a folder with `mkdocs.yml`. Then `find` and `read` also give the pages of your site, as they are
now, and `check` finds wrong links, missing files and wrong diagrams. See [Docs as code](docs-as-code.md).
