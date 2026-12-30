# @nodaic/graph

Diagrams from Mermaid text, and a live node graph with 10,000 nodes: as cards in Paper, and as a metro map in Transit.
`MermaidPicture` and `GraphPicture` draw them in server HTML. `MermaidBlock` shows the diagram of an assistant: it can be
long, large or wrong, and the page always answers.

`Chart` and `FreeChart` from `@nodaic/graph/charts` show numbers. They draw with [ECharts](https://echarts.apache.org),
which you install too: `npm install echarts@6`. An application without charts does not need it.

```sh
npm install @nodaic/ui@nightly @nodaic/graph@nightly
```

Load the styles after the styles of `@nodaic/ui`.

```ts
import '@nodaic/ui/styles.css';
import '@nodaic/ui/paper.css';
import '@nodaic/graph/styles.css';
```

React 18.3 and 19. Chrome 111, Safari 16.4, Firefox 128, and newer.

[Documentation](https://randomcodespace.github.io/nodaic/mermaid/) · [Source](https://github.com/RandomCodeSpace/nodaic)
