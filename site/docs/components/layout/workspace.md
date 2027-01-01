---
title: Workspace
description: The frame of an application with a sidebar and panels that the user can make larger or smaller.
order: 310
---

[A list with a panel for details](../../../examples/workspace/basic.tsx)

Use one workspace for an application where people work for a long time. It fills the window, and each part scrolls by
itself. For a site or a small application, use a [Shell](shell.md). It has fixed widths and needs no state. To divide a
part of a page, use a [Splitter](splitter.md).

## Open a panel

Your application controls `open` in `panel`. Give each panel its own `id`. If the `id` changes while the panel is open,
the new content takes the place of the old one. The width stays the same, and nothing slides. Each `id` keeps its own
place of reading.

The focus stays where it is when a panel opens beside the content. When the panel closes, the focus goes back to the
element that opened it. If this element can go away, name a different one with `focusFallback`.

Keep the content until `onClosed`. It runs when the panel is out of view.

## Give the panel more room

`wide` makes the panel wider for some time. `onWideChange` runs when the user moves the line, or when the panel closes.
`expanded` covers the content. The content below keeps its width and its place of reading.

[A log that can cover the content](../../../examples/workspace/wide.tsx)

The head of the panel has a soft edge only while content is behind it. With `header`, you give this head. Put a button in it that closes the panel, because a finger has no
Escape key. If the header has tabs, set `tab` to the id of the open tab. The `id` of the panel is the one for
`aria-controls`.

With `header: false`, there is no line above the content. Use it if the content brings its own head. Then the button that
closes the panel must be in the content.

## Add a sidebar

`rail` is what stays when the sidebar is closed. A `RailButton` opens and closes the sidebar. In the content, it is
visible only if nothing of the sidebar is.

The button shows a menu icon. Put a picture into it to show the mark of your product, and give it a `label`. With
`size="large"`, the picture is larger. A `Count` or a `ContextMenu` can be around it.

[A mark with a number and a menu](../../../examples/workspace/mark.tsx)

[A sidebar with a rail](../../../examples/workspace/sidebar.tsx)

The second argument of `onOpenChange` has the `reason`. `window` means that the window has not enough room, or has it again. Do
not store this as a choice of the user.

In a window below 1400 px, a sidebar with a `rail` becomes this rail when the panel opens beside the content. It comes back when
the panel closes. The user can open it again beside the panel, and then this choice counts. The panel of a workspace in the
content does the same, but not in a document that you hide.

[A sidebar that gives way to the panel](../../../examples/workspace/room.tsx)

## Add a panel below the content

[An output](../../../examples/workspace/bottom.tsx)

## Keep some documents open

Put one workspace for each document into the content of an outer one, which has only the sidebar. The inner one fills its
place, so give this place a height. The sidebar of the outer one counts for the sizes of the inner one.

[Two documents with a panel each](../../../examples/workspace/documents.tsx)

`expanded` of an inner panel covers the complete outer workspace, also its sidebar. With `expanded: 'content'`, it covers only
the inner one, and the sidebar stays in use. In a narrow window, where the panel lies above the page, both are the same.

[A panel in full width beside the sidebar](../../../examples/workspace/full.tsx)

A `RailButton` and `usePanelStand()`
belong to the nearest workspace that has a sidebar or a panel.

You can hide a document and keep it in the page, with `hidden` or `inert`. Its panel stays open, but it uses no key, no
focus and no Back button until you show it again. Its places of reading also stay.

## Show a picture in the place of the content

Put the content into a [ViewerPlace](viewer-place.md). Then a picture or a diagram opens there, and the sidebar stays in use.

## Use a z-index in the content

The panel and the sidebar are always above the content, also above a part with a high `z-index`. A `z-index` cannot come out
of the outer workspace. Menus, tooltips and dialogs of Nodaic are above all of it.

## Use a fixed element in the content

An element with `position: fixed` in the content, the sidebar or a panel keeps its place in that part, and not in the
window. The browser can then draw a change in one part without the layout of the others. For an element that belongs to
the window, use a portal to `body`, and put a [CornerNotice](../feedback/corner-notice.md) outside the workspace. An
outer workspace does not hold the elements of an inner one, but the inner one does.

In Chromium, a part with a [Select](../forms/select.md) in it does not have this gain.

## Put a column beside the content

A column that is always there, without a line to drag and without a button, is a [Pane](pane.md) in the content.

## Know the sizes

The sizes are in pixels.

| Part | Smallest | Normal | Largest |
| --- | --- | --- | --- |
| Sidebar | 240 | 320 | 560, or the window without 480 |
| Panel | 320 | 52% | What leaves 380 for the content |
| Bottom panel | 120 | 40% | What leaves 160 for the content |

With `storageKey`, the browser keeps the sizes that the user chose, in pixels. With `storageKey="mail"`, their names are
`mail:sidebar`, `mail:panel` and `mail:bottom`. These names do not change. 0 is the normal size. A narrow window shows a smaller size, but it does not
change what is stored. The server writes the normal sizes. The sizes of the user come when the page starts.

`defaultSize` in `sidebar`, `panel` or `bottom` is the first size, for a user who did not choose one yet. Use it if your
application already knows a size. After Enter or a double press on the line, the normal size stays.

`size` and `onSizeChange` in `sidebar` give the width to your application. Then the browser stores nothing for the sidebar. Use
it if a page without this sidebar needs the same width, and put a [Resize handle](resize-handle.md) there. `onSizeChange` alone
only says the new width, and the browser still stores it.

If the content is slow to draw, set `resize="line"`. Then a drag moves only the line, and the size changes at the end.

## Use a narrow window

| Width of the window | What changes |
| --- | --- |
| Below 1400 | While the panel is open, a sidebar with a `rail` is this rail |
| Below 1280 | The panel is a window above the page |
| Below 960 | The sidebar is closed at the start, and the panel fills the window |
| Below 760 | The sidebar lies over the content |
| Below 481 | The sidebar is a window above the page, and there is no rail |

If the open sidebar is wider than 512, the panel needs a wider window to be beside the content. The content of the panel stays
the same when the window changes, so nothing starts again.

Escape, a press outside and the Back button of the browser close a panel or a sidebar that is a window above the page.
If both are open, Back closes the newest one first. If your application uses the Back button itself, set
`closeOnBack: false`.

In the panel or in the content, `usePanelStand()` says `beside` or `sheet`. `usePanelRoom()` says if `wide` makes the panel
wider. It is false for a sheet, and for a panel that already has its largest width. Hide the button for `wide` then.

## Use a phone

The workspace keeps its content away from the clock and the round corners of a phone, and its surfaces go to the edge. The
page needs this line for it:

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
```

If the keyboard of the phone opens, the workspace and its windows take the part of the page that the user sees. The page
goes back to its top when the keyboard closes. This is for a workspace that fills the window.

## Use the keyboard

Each line is a stop for the Tab key.

| Key | What it does |
| --- | --- |
| Arrow keys | Move the line by 16. With Shift, by 64 |
| Home, End | The smallest and the largest size |
| Enter | The normal size, as a double press |
| Escape | Stops a drag. If the person is in the panel, it closes the panel, but not from a field with a text |

A person is in the panel if the focus is in it, or if the focus is nowhere and their last press or focus was in it. After a
press in the content, Escape leaves a panel beside it open. A panel above the content always closes.

The content can get the focus from a script, for example from a button "Skip to the content". It shows no ring then.

## Properties

The content is the `main` element, so use one outer workspace on a page. The content of an inner one is a `div`. A
workspace also accepts the attributes of a `div`.

[WorkspaceProps](../../../../packages/ui/src/components/workspace.tsx#WorkspaceProps)

[WorkspacePanel](../../../../packages/ui/src/components/workspace.tsx#WorkspacePanel)

[WorkspaceSidebar](../../../../packages/ui/src/components/workspace.tsx#WorkspaceSidebar)

[WorkspaceBottom](../../../../packages/ui/src/components/workspace.tsx#WorkspaceBottom)

[WorkspaceChange](../../../../packages/ui/src/components/workspace.tsx#WorkspaceChange)

[RailButtonProps](../../../../packages/ui/src/components/shell.tsx#RailButtonProps)
