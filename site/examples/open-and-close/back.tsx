import { Button, Drawer, Menu, MenuItem, Stack, Text } from '@nodaic/ui';
import { useEffect, useId, useState, type ReactElement } from 'react';

/** The part that the present entry of the history belongs to. */
function owner(): unknown {
  const state: unknown = history.state;
  return state instanceof Object && 'popup' in state ? state.popup : undefined;
}

/** While a part is open, the history has one more entry. The Back button removes it, and closes the part. */
function useBack() {
  const id = useId();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const back = (): void => {
      if (owner() !== id) setOpen(false);
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, [id]);
  const onOpenChange = (next: boolean): void => {
    setOpen(next);
    if (next) history.pushState({ ...history.state, popup: id }, '');
    // The part closes in a different way, so its entry must go too.
    else if (owner() === id) history.back();
  };
  return { open, onOpenChange };
}

export default function Phone(): ReactElement {
  return (
    <Stack direction="row" gap="s">
      <Menu {...useBack()} trigger={<Button>Actions</Button>}>
        <MenuItem>Run again</MenuItem>
        <MenuItem>Open the log</MenuItem>
      </Menu>
      <Drawer {...useBack()} trigger={<Button>Details</Button>} title="Run 1482">
        <Text>Go back in your browser to close it.</Text>
      </Drawer>
    </Stack>
  );
}
