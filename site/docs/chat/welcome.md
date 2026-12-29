---
title: Welcome
description: What a conversation shows before its first message, with ideas to start.
order: 903
---

[A welcome with three ideas](../../examples/welcome/basic.tsx)

Use `Welcome` as the only content of an empty [Conversation](conversation.md). `Prompts` gives ideas for a
first message. It needs a `title` or an `aria-label`. For short choices after an answer, use [Buttons](../components/actions/button.md).

## Put an idea into the composer

`onSelect` gives the `value` of the idea. Keep the draft in your application to show it in the
[Composer](composer.md).

[An idea that fills the field](../../examples/welcome/draft.tsx)

## Use your own picture

Set `mark`. Without it, the path of the look shows.

[A welcome with an avatar](../../examples/welcome/mark.tsx)

## Set the level of the title

The title is a level 2 heading. Set `level` so that it fits the outline of your page. The title of
`Prompts` is the name of its list, not a heading.

## Properties

`Welcome` and `Prompts` also accept the attributes of a `div`.

[WelcomeProps](../../../packages/chat/src/components/welcome.tsx#WelcomeProps)

[PromptsProps](../../../packages/chat/src/components/prompts.tsx#PromptsProps)

[PromptOption](../../../packages/chat/src/components/prompts.tsx#PromptOption)
