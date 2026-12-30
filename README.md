<h1>
  <img src="site/docs/icon.svg" width="40" height="40" alt="" align="top">
  Nodaic
</h1>

A React design system with two looks. **Paper** is quiet: warm paper, soft shadows and one blue.
**Transit** is a metro map: black, strong signal colors, and thick lines that carry the meaning. Each look
has a light and a dark scheme.

> [!NOTE]
> Nodaic is new. Before version 1.0, a version such as 0.2 can change names. The
> [releases](https://github.com/RandomCodeSpace/nodaic/releases) say what changed.

## Use it

```sh
npm install @nodaic/ui
```

```tsx
import '@nodaic/ui/styles.css';
import '@nodaic/ui/paper.css';
import '@nodaic/ui/paper-fonts.css';
import { Button, Field, TextInput } from '@nodaic/ui';

export function Rename() {
  return (
    <form>
      <Field label="Name" hint="Other people see this name.">
        <TextInput name="name" required />
      </Field>
      <Button type="submit" variant="primary">
        Save
      </Button>
    </form>
  );
}
```

For Transit, load `transit.css` and `transit-fonts.css`, and write `<html data-nd-look="transit">`. Nodaic
follows the scheme of the system. Set `data-nd-scheme` to `light` or `dark` to select one.

More packages have larger parts. Load `styles.css` of each one that you use, after the styles of `ui`.

| Package | Content |
| --- | --- |
| `@nodaic/graph` | `Mermaid`: a diagram from a short text, of all 33 kinds. `MermaidBlock`: the same for an answer of an assistant, with a flowchart that a person can move. `Graph`: steps that a person moves and connects, with 10,000 nodes. Both look as cards in Paper, and as a metro map in Transit. `Chart` and `FreeChart`: numbers as lines, bars and 19 more kinds |
| `@nodaic/table` | `DataTable`: 50,000 rows with sort, filters, selection, details and CSV export. `AnswerTable`: a table in a text that sorts, filters and groups |
| `@nodaic/chat` | A conversation with an assistant: messages, a composer, suggestions, thoughts and sources |
| `@nodaic/dates` | `Calendar`, `DatePicker`, `DateRangePicker` and `TimeInput`. A date is an ISO text such as `2026-12-29` |
| `@nodaic/cli` | The program `nodaic`: a static site from your MkDocs project, and answers for coding agents |

## What you get

- **Always well designed.** An application changes only the layout of a component: its place, its size and its margin.
  Other CSS does nothing, also with `!important`, and a wrong combination of properties does not compile. The tests
  attack each component with foreign CSS and with wrong values.
- **Small.** You load only the components that you import. A tag is 0.1 kB of JavaScript, a tree is 3 kB,
  and the basic form controls together are 2 kB (brotli). A menu is 7 kB. A combobox is about 50 kB, because
  [Base UI](https://base-ui.com) does its focus, its keys and its position.
- **Works with a strict content policy.** No inline styles, no inline scripts and no style elements, also
  in HTML from a server. `style-src 'self'` is sufficient.
- **Native where possible.** Form controls are elements of the browser, so forms, phones and screen readers
  use them without more code. They work before the JavaScript starts.
- **Can be read by everyone.** Each text has a contrast of 4.5:1 or more in each look and scheme. The tests
  measure it, and they check each component with axe in Chromium, Firefox and WebKit.

Nodaic works with React 18.3 and 19, in Chrome and Edge 111, Safari 16.4, Firefox 128, and newer. The tests
run with both versions of React.

## More

- [Work on Nodaic](CONTRIBUTING.md)
- [Report a security problem](SECURITY.md)
- [MIT license](LICENSE). The fonts [Figtree](https://github.com/erikdkennedy/figtree) and
  [Overpass](https://github.com/RedHatOfficial/Overpass) have the SIL Open Font License.
