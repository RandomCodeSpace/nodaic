---
title: Conversation list
description: Earlier conversations in groups by date.
order: 904
---

[Conversations of a month](../../examples/conversation-list/basic.tsx)

Use it in the rail of a [Shell](../components/layout/shell.md), so that the user can go back to a
conversation. For the pages of an application, use [Nav](../components/navigation/nav.md).

Set `onSelect` to open a conversation. Only if each item has an `href`, you can leave it out.

## Offer actions for one conversation

Set `actions` and `onAction`. Each item then has a menu.

[Rename and delete](../../examples/conversation-list/actions.tsx)

## Show that an answer waits

Set `state` on an item. The `label` says the state in words.

[States of conversations](../../examples/conversation-list/states.tsx)

## Make your own groups

Set `group` to a function that gives the title of the group. Keep the items of a group together. Without it,
the groups are dates. On a page from a server, also set `now`, so that server and browser make the same
groups.

[Groups by project](../../examples/conversation-list/groups.tsx)

## Name the list

The list is a navigation with the name "Conversations". Set `label` if a page has more than one. Give an item
with its own address an `href`.

## Properties

The list also accepts the attributes of a `nav`.

[ConversationListProps](../../../packages/chat/src/components/conversation-list.tsx#ConversationListProps)

[ConversationItem](../../../packages/chat/src/components/conversation-list.tsx#ConversationItem)

[ConversationAction](../../../packages/chat/src/components/conversation-list.tsx#ConversationAction)
