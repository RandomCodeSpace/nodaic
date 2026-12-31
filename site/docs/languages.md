---
title: Languages
description: Show the texts of the components in the language of the user.
order: 3
---

Most texts come from your application. Some small texts are in the components, for example "Close" or
"No commands found.". They are in English.

## Translate the texts

Put `Translation` around your application. Give it the texts in `words`. A text that you leave out stays in
English.

[A form in German](../examples/languages/german.tsx)

The type `Words` has all names. TypeScript shows them while you write, and a wrong name is an error.

```tsx
import { Translation, type Words } from '@nodaic/ui';

const german: Partial<Words> = {
  close: 'Schließen',
  page: (number) => `Seite ${number}`,
};
```

`locale` is the language of dates and numbers, for example in a [Relative time](components/data/relative-time.md) or in
the counts of [CodeFiles](components/data/code-files.md). It is `en` if you do not set it.

The other packages have a part of their own, for example `ChatTranslation` in `@nodaic/chat`.

## Translate a server component

`Table` and `Stat` also work in a server component, and a server component cannot read `Translation`. Give
them their texts as properties: `empty` for a [Table](components/data/table.md), and `directionLabel` for a
[Stat](components/data/stat.md).

## Write from right to left

Set the direction on the root element. All components follow it.

```html
<html lang="ar" dir="rtl">
```
