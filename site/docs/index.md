---
title: Get started
description: Build a React interface with Nodaic. Start with a button and the Paper look.
order: 1
---

## Install the workspace

Use React 18.3 or 19 with Nodaic. To try the components before the first npm release, install
[pnpm](https://pnpm.io) and run these commands.

```sh
git clone https://github.com/RandomCodeSpace/nodaic.git
cd nodaic
pnpm install
pnpm dev
```

Open the local address that Vite prints. The example uses the local package
`@nodaic/ui`.

## Add a button

Open `examples/pipeline/src/app.tsx`. Replace its contents with this example.
The client already loads the styles for both looks.

```tsx
import { Button } from '@nodaic/ui';
import { useState } from 'react';

export function App() {
  const [count, setCount] = useState(0);
  return (
    <Button variant="primary" onClick={() => setCount(count + 1)}>
      Add one ({count})
    </Button>
  );
}
```

Save the file. Each time you press the button, the number increases by one.

## Load the styles

In a new workspace app, add `"@nodaic/ui": "workspace:*"` to its dependencies.
Import the base styles first. Then import a look and its fonts in the client entry file.

```ts
import '@nodaic/ui/styles.css';
import '@nodaic/ui/paper.css';
import '@nodaic/ui/paper-fonts.css';
```

See [Looks and schemes](looks.md) to switch to Transit.
