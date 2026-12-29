# Node graph: own engine or React Flow

This branch is a record. It does not go to `main`.

**Question.** Must the graph of Nodaic run on an engine of its own, or on `@xyflow/react` 13.1.0 below a Nodaic API?

**Decision.** React Flow, with a thin layer of our own that gives it only the nodes near the viewport. The own engine is faster, but not by enough that a user gets a clear benefit.

## Variants

| Name | What it is |
|---|---|
| `own-svg`, `own-canvas` | Own engine, with the edges in one SVG or on one canvas |
| `rf-all`, `rf-visible` | React Flow as its documentation recommends, `onlyRenderVisibleElements` off and on |
| `rf-window` | React Flow with our layer: it selects the nodes, and draws the small-zoom view and the minimap on a canvas |

All variants show the same scene with the same React components. `bench.verify()` compares the position of each visible node with the scene. No run had a node at a wrong place. The canvas view for small zoom is not pixel-equal: it keeps lines at least half a pixel wide.

## Results

Chromium 161, headed, integrated GPU, 120 Hz, 1280 x 720, pixel ratio 1. Median of 5 rounds, curve edges. Spread and more values: [results/main.md](results/main.md).

| Nodes | Measure | own-svg | own-canvas | rf-all | rf-visible | rf-window |
|---|---|---|---|---|---|---|
| 50 | first paint, ms | 24 | 29 | 46 | 45 | 45 |
| 500 | first paint, ms | 27 | 28 | 150 | 53 | 57 |
| 2,000 | first paint, ms | 28 | 28 | 456 | 86 | 62 |
| 2,000 | dropped frames, pan / zoom / drag, % | 0.3 / 0.8 / 0 | 1.1 / 3.1 / 0 | 5.8 / 41 / 47 | 0 / 36 / 0 | 0 / 3.9 / 0 |
| 10,000 | first paint, ms | 34 | 34 | 2,485 | 399 | 71 |
| 10,000 | first paint, complete graph, ms | 40 | 37 | 2,640 | 2,906 | 50 |
| 10,000 | dropped frames, pan / zoom / drag, % | 0.3 / 0.8 / 0 | 1.4 / 0.6 / 0 | 81 / 84 / 91 | 48 / 66 / 43 | 0 / 4.4 / 0 |
| 10,000 | JS heap, MB | 5.6 | 5.3 | 301 | 39 | 8.2 |
| 10,000 | DOM elements | 945 | 550 | 157,221 | 10,535 | 1,509 |

Bundle, minified and brotli, React external: own engine 4.9 kB (a prototype without all features), React Flow 69.5 kB, React Flow with our layer 71.6 kB.

SVG and canvas edges are equal for a user. SVG is better, because each edge stays an element for the pointer and the screen reader.

## What the tests with real input and server HTML showed

- The plain wheel scrolls the page in the three browsers with `zoomOnScroll={false}` and `preventScrolling={false}`.
- Server HTML of React Flow under the strict policy: 123 violations for 50 nodes, and all visible nodes at a wrong place after hydration. The static SVG with `foreignObject` has none.
- `fitView` ignores nodes that were never on the screen when `onlyRenderVisibleElements` is on.
- React Flow ignores a pinch that starts on a node that can move.
- The own engine fails on focus outside the view and on tap to connect. React Flow does both.
- One long frame of about 85 ms when `rf-window` goes from the canvas view back to nodes (own engine: 33 ms).

Lines of code: the own prototype has about 540. All required features need 2,500 to 4,000 by estimate. This is a judgment from the size of the related modules of React Flow, not a measurement.

## Not measured, or measured too little

The last series stopped early, because the decision was made.

- **Only one round, so no spread:** Firefox and WebKit ([results/other.md](results/other.md)), the thick lines ([results/metro.md](results/metro.md)), and React Flow without its minimap or with controlled nodes ([results/ablation.md](results/ablation.md)). In that round, `rf-window` dropped 19 to 42% of the zoom frames in Firefox, and `own-svg` 15 to 34%. In WebKit, `rf-window` dropped 11 to 14% of the pan frames, and `own-svg` 1 to 2%.
- **Not measured:** `will-change` during a gesture, and the frames that reached the screen in a full series (one trial with 2,000 nodes agreed with the frame counter of the page).
- **Written, but not tested:** in `src/rf-window.tsx`, the pinch on a node, and the option `group` that adds nodes in groups after the canvas view.
- **Not covered:** nodes with unknown size, a real screen reader, a real touch screen, Safari on a Mac (WebKit is the Playwright build for Windows), other pixel ratios, and slow computers.

## Run it again

```sh
pnpm install
pnpm exec playwright install
pnpm exec vite build
node smoke.mjs chromium 500 metro   # screenshots in shots/
node run.mjs chromium 2000 0        # one round, about 70 seconds
node report.mjs main
sh series.sh all                    # everything, one run at a time
```

`interact.mjs`, `ssr.mjs` (needs `vite build --ssr src/server.tsx --outDir dist-ssr`), `size.mjs` and `present.mjs` are the other tests.
