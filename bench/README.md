# Measure as on a remote desktop

No graphics card, 1280 x 600, 30 pictures each second, and the processor time of all processes of the browser.

```sh
pnpm --filter "./packages/*" build
pnpm exec vite build --config bench/vite.config.mjs
pnpm exec node bench/cost.mjs     # one component of each kind
pnpm exec node bench/scroll.mjs   # a long conversation
pnpm exec node bench/grow.mjs     # an answer that grows, against plain HTML
pnpm exec node bench/marks.mjs    # the marks of running work
```
