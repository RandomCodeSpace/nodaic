---
title: Charts
description: Show numbers as lines, bars and 19 more kinds. A chart gets the look, the scheme and the font of your page.
order: 9
---

A chart shows numbers. `Chart` is for the simple case: some numbers for each category. `FreeChart` draws an option
of [ECharts](https://echarts.apache.org), for example from an assistant, and gives it the design of your page.

[A chart with bars and a line](../examples/charts/first.tsx)

## Choose a kind

| You want to show | Use |
| --- | --- |
| How a number changes with time | `Chart` with `kind="line"` |
| The size of some things side by side | `Chart` with `kind="bar"` |
| A number and its limit or its goal | `Chart` with `kind="bar"`, and the limit as the second series |
| The parts of each bar | `FreeChart`, `bar` with `stack` |
| Many names with one number each | `FreeChart`, `bar` with the names on the vertical axis |
| The parts of one total, 5 or less | `FreeChart`, `pie` |
| Parts that have parts | `FreeChart`, `treemap`, or `sunburst` for few parts |
| If two numbers depend on each other | `FreeChart`, `scatter` |
| How numbers spread | `FreeChart`, `boxplot` |
| Prices of each day | `FreeChart`, `candlestick` |
| A number for each pair, for example day and hour | `FreeChart`, `heatmap` |
| A number for each day of a year | `FreeChart`, `heatmap` on a `calendar` |
| How much goes from one step to the next | `FreeChart`, `sankey` |
| How many stay after each step | `FreeChart`, `funnel` |
| Calls between equal partners | `FreeChart`, `chord` |
| Some qualities of two or three things | `FreeChart`, `radar` |
| Many numbers of many things | `FreeChart`, `parallel` |
| One number in its range | `FreeChart`, `gauge`, or better a [`Meter`](components/feedback/progress.md) |
| What is connected | `FreeChart`, `graph`. For steps, use a [diagram](mermaid.md) or a [`Graph`](graph.md) |

If one number is all, use [`Stat`](components/data/stat.md). If a person must read each number, use a
[table](table/data-table.md).

## Show a first chart

The charts are in the package of the graph. They draw with ECharts, which you install too. An application without
charts does not need it.

```sh
npm install @nodaic/ui @nodaic/graph echarts@6
```

```ts
import '@nodaic/ui/styles.css';
import '@nodaic/ui/paper.css';
import '@nodaic/graph/styles.css';
```

Give `Chart` a `title`, the titles of the two axes, the `categories` and 1 to 4 `series`. A value of `null` is a gap.
The vertical axis starts at zero, or below the smallest number, and ends at a round number. It has 4 to 6 parts, or 2 to 3
in a low chart, with the step that leaves the least empty space.

- `line` draws each series as a line. Up to 24 values have a small point each if there is space. A value between two gaps
  always has its point.
- `bar` draws the first series as bars and the others as lines.

A series gets a color of the data by its place, and this color has no meaning. If a series has one, say it with `tone`, for
example `{ name: 'Failed', values, tone: 'danger' }`. Then no other series gets a color that looks like it.

A press on a category calls `onSelectedChange` with its place. Your application keeps the place in `selected`, and the
chart marks it. The arrow keys do the same, and a screen reader says the numbers of each category.

The names of the series are beside the title, and the sign of each one is the same as in the drawing: a line for a line,
and a square for bars. The name of the vertical axis is above its numbers, so it is easy to read. Keep it short.

## Show an option of ECharts

`FreeChart` takes an option as JSON. It can come from a person, a server or an assistant.

[Some kinds of charts](../examples/charts/free.tsx)

The option gives the data and the arrangement. The design comes from your look:

- **Colors.** A color often has a meaning, so a chart does not remove it. Red becomes the red of the look, green its
  green, and grey its grey. The same color always becomes the same new color. A series without a color gets the next
  color of the data: `--nd-data-1` to `--nd-data-8`, and the first four have clearly different hues. If a series is alone,
  its name gives the color, so it is the same in each chart.
- **Colors of a map.** A map from numbers to colors gets one hue, from light to dark. If its colors have different
  hues, for example from red to green, they stay as colors of the look.
- **The scale of an axis** is the one of a simple chart, and two axes of one drawing have the same lines. An own `min`,
  `max`, `interval` or `splitNumber` stays.
- **Fonts, edges, shadows and movement** do nothing.
- **Code** cannot come in. A function, HTML, a picture and a link do nothing. A name with HTML in it is text.

Some options have a mistake. Then the chart says the reason in its place, and `onFault` gives it to you. The page
does not stop.

> A chart does not limit the size of an option. If you do not know who wrote it, look at its size first.

## Zoom

[A chart with its zoom in a popover](../examples/charts/zoom.tsx)

Hold Ctrl or Command and scroll to zoom. The plain wheel scrolls the page. Drag to move the visible part.

| Kind | What becomes larger |
| --- | --- |
| A chart with axes, and `themeRiver` | The axis below the pointer |
| `graph`, `tree`, `sankey`, `treemap` | The complete drawing. An own `roam: false` in the option stops it |
| All others, for example `pie`, `sunburst` and `gauge` | Nothing. They always show complete |

In a `treemap` with more than one level, a press on a part makes this part large. The row below the treemap goes back.

`ChartControls` gives buttons, and a line with two ends for each axis. They also work from the keyboard. Make a view
with `useChartView`, and give it to the chart and to its controls. The controls can be in a different place.

The zoom and the legend stay if the look or the scheme changes.

## Show the numbers as a table

[A chart that can be a table](../examples/charts/table.tsx)

`chartTable` gives the columns and the rows of a chart, for [`DataTable`](table/data-table.md) or for `Table`. A screen
reader says only the name of a chart, so give each important chart this way too. The result is `null` if no table can
show the chart, for example one with two different types of series. Then describe the chart in a text.

The table shows each number with all of its digits. A column with a name such as `Year` or `User ID` has no sign for
thousands. For a different form, give a function: `chartTable(chart, words, (value, { header }) => …)`. If it gives no
text, the number keeps its normal form.

## Know the size

The drawing has about two thirds of the height of a simple chart. Its place is 276 pixels high, and 320 pixels if the
chart is narrow, because the names need more lines there. The place of a free chart is 320 pixels high. If many categories are one below the other, the chart becomes higher, so that you see each name. The page
knows the height from the start, so nothing moves when the drawing comes. For a different height, set
`min-block-size` for `.nd-chart-area` in your CSS.

If a chart is not on the canvas of the page, for example in a card, set `--nd-graph-ground` to the color behind it.

A chart draws when it comes near the view, and gives its memory back when it is far away. The first line chart loads
about 170 kB, compressed. Each other kind loads its own code.

## Translate the texts

Put `ChartTranslation` around your charts, or give `words` to one chart. Set `numbers` to the language of the
numbers, for example `de`.

```tsx
import { ChartTranslation } from '@nodaic/graph/charts';

<ChartTranslation words={{ empty: 'Keine Daten', numbers: 'de' }}>{children}</ChartTranslation>;
```

## Properties

[ChartProps](../../packages/graph/src/charts/chart.tsx#ChartProps)

[FreeChartProps](../../packages/graph/src/charts/chart.tsx#FreeChartProps)

[ChartControlsProps](../../packages/graph/src/charts/controls.tsx#ChartControlsProps)
