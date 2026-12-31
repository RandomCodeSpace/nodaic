# What a component costs

An application gives data and gets a fast page. So each component has a budget, and a test fails if the component costs more.

## Budgets

`budgets.json` has one line for each component. A number that is not there is 0. The numbers are the same on each
computer.

| Number | Meaning |
| --- | --- |
| `elements` | Elements for one more of 20 |
| `pieces` | Elements with a clip, an opacity, a movement or a layer of their own. The browser goes through all of them in each picture |
| `listeners` | Event listeners for one more. The listeners that React has on its root do not count |
| `shared` | Listeners that only the first one adds, for all of them |
| `observers` | New `ResizeObserver`, `IntersectionObserver` and `MutationObserver` objects for one more |
| `observed` | Elements that these observers, or shared ones, watch for one more |
| `reads` | Forced reads for one more: a script asks for a size or a style after a change, so the browser must do its layout at once. One read for all of them is 0 |
| `openReads` | Forced reads of one opening and one closing of the part above the page |
| `backReads` | Forced reads when the part shows again in an `Activity` that hid it |
| `backWrites` | Changes of an element, an attribute or a text at that time |

The CSS of each package has a line too, as the build makes it:

| Number | Meaning |
| --- | --- |
| `rules`, `selectors` | All of them, without the steps of a movement |
| `has` | Rules with `:has()` |
| `general` | Selectors that end without a class, for example with `p` or `[data-tone]`. The browser tries them on more elements |

At rest, no component can run a timer, use an animation frame or draw again. Only the clock of the page can, for the
spinner and the times.

If a test fails:

- **A number is higher.** Make the component cheaper. If the cost has a good reason, write the new number.
- **A number is lower.** Write the new number, so that nobody loses the gain.

```sh
pnpm budgets    # writes the file again
```

`forms.tsx` has the usual form of each component. The two tests are `packages/ui/tests/budgets*`. The one in the browser
is a part of the Chromium job of CI, and the one for the CSS is a part of `pnpm test`.

## Time

The time depends on the computer, so it is not in CI. Nothing else must run on the computer.

```sh
node bench/run.mjs cost                      # the components that most applications use
node bench/run.mjs cost only=Row,Message     # only these
node bench/run.mjs cost part=1/6             # one of 6 parts of all components
node bench/run.mjs scroll                    # a long conversation
node bench/run.mjs grow                      # an answer that grows, against plain HTML
node bench/run.mjs marks                     # the marks of running work
```

The command builds the page from the sources. It uses Chromium as on a remote desktop: without a graphics card, with
1280 x 600 pixels. There are three rounds, and the middle value counts. The result is a table and a file in `bench/out`.
The parts of `cost` go into the same file.

To compare, copy the file, and give it to the next run:

```sh
cp bench/out/cost.json /tmp/before.json
node bench/run.mjs cost /tmp/before.json
```

| Value | Meaning |
| --- | --- |
| `script`, `style`, `layout` | Time for one more, from 200. A component with more than 50 elements has fewer copies |
| `draw` | Processor time of all processes of the browser for one more, from 200. It includes the pictures |
| `change` | The same for a new text or attribute in one of 200. The other 199 stay the same for React |
| `kB` | Memory of JavaScript for one more |
| `steal` | The part of the time that a virtual machine did not get. A round above 8 % runs again, at most four times. If that does not help, the line is not valid |

If a component asks for its size at the start, its style and layout are a part of `script`, and the two other values are 0.

Chromium counts processor time in steps of 10 ms. Thus a difference below 50 µs in `draw`, or below 1 ms in `change`, means
nothing.
