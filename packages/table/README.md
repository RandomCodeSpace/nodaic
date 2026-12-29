# @nodaic/table

A data table for 50,000 rows, with sort, filters, selection, details and CSV export.

`AnswerTable` from `@nodaic/table/answer` is a small table for a long text, for example for the answer of an assistant. It
looks the same as a plain table, and sorts, filters and groups its rows. Its styles are in `@nodaic/table/answer.css`.

```sh
npm install @nodaic/ui@nightly @nodaic/table@nightly
```

Load the styles after the styles of `@nodaic/ui`.

```ts
import '@nodaic/ui/styles.css';
import '@nodaic/ui/paper.css';
import '@nodaic/table/styles.css';
```

React 18.3 and 19. Chrome 111, Safari 16.4, Firefox 128, and newer.

[Documentation](https://randomcodespace.github.io/nodaic/table/data-table/) · [Source](https://github.com/RandomCodeSpace/nodaic)
