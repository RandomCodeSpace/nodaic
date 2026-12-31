---
title: Chat
description: The parts of a conversation with an assistant or an agent.
order: 900
---

The chat components are in the package `@nodaic/chat`. Load its styles one time, after the
[styles of `@nodaic/ui`](../start.md).

```ts
import '@nodaic/chat/styles.css';
```

[A small conversation that answers](../../examples/chat/overview.tsx)

The components show a conversation. They do not call a model: your application sends the text and gives the
answer back, word by word or complete. This example makes its own answer.

## Put the parts together

| Part | Component |
| --- | --- |
| The list of messages | [Conversation and Message](conversation.md) |
| The text of an answer | [Markdown](markdown.md) |
| Where the user writes | [Composer](composer.md) |
| What shows before the first message | [Welcome](welcome.md) |
| Earlier conversations | [Conversation list](conversation-list.md) |
| The steps of an agent | [Step list](step-list.md), or [Thoughts](thoughts.md) for a few steps |
| The time and the changes of a turn | [Turn line](turn-line.md) |
| What happened to the conversation | [Notice](notice.md) |
| Where an answer comes from | [Sources](sources.md) |

Give the `Conversation` and the `Composer` a parent with a set height, in a column. Then the list scrolls and
the composer stays at the bottom.

## Translate the texts

`ChatTranslation` translates all texts of these components. See [Languages](../languages.md).

```tsx
import { ChatTranslation } from '@nodaic/chat';

<ChatTranslation words={{ send: 'Senden', stop: 'Anhalten' }}>
  <App />
</ChatTranslation>;
```
