import {
  Button,
  CloseIcon,
  CodeBlock,
  IconButton,
  Spacer,
  Stack,
  Text,
  ToggleButton,
  Workspace,
} from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './workspace.css';

export default function Log(): ReactElement {
  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(false);
  const [expanded, setExpanded] = useState(false);
  return (
    <Workspace
      className="example-workspace"
      panel={{
        id: 'example-log',
        label: 'Log',
        open,
        onOpenChange: setOpen,
        onClosed: () => setExpanded(false),
        wide,
        onWideChange: setWide,
        expanded,
        header: (
          <Stack direction="row" align="center" gap="xs" padding="xs">
            <ToggleButton size="small" pressed={wide} onPressedChange={setWide}>
              Wide
            </ToggleButton>
            <ToggleButton size="small" pressed={expanded} onPressedChange={setExpanded}>
              Full width
            </ToggleButton>
            <Spacer />
            <IconButton label="Close" onClick={() => setOpen(false)}>
              <CloseIcon />
            </IconButton>
          </Stack>
        ),
        content: (
          <Stack padding="m">
            <CodeBlock title="Log" code={'pnpm install\npnpm build\nBuild finished in 41 s.'} />
          </Stack>
        ),
      }}
    >
      <Stack padding="m" gap="s" align="start">
        <Text>All 24 steps passed.</Text>
        <Button onClick={() => setOpen(true)}>Open the log</Button>
      </Stack>
    </Workspace>
  );
}
