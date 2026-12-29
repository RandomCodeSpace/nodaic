import {
  Button,
  CopyIcon,
  Dot,
  FileIcon,
  Menu,
  MenuItem,
  MenuSeparator,
  Stack,
  UploadIcon,
} from '@nodaic/ui';
import type { ReactElement } from 'react';

const offline = 'You are offline.';

export default function ReportMenu(): ReactElement {
  return (
    <Stack align="start">
      <Menu trigger={<Button>Report</Button>}>
        <MenuItem icon={<CopyIcon />} hint="Ctrl C" detail="With all tables and pictures">
          Copy
        </MenuItem>
        <MenuItem icon={<FileIcon />} hint="2 MB">
          Open the PDF
        </MenuItem>
        <MenuItem tone="attention" end={<Dot tone="attention" />} hint={3}>
          Answer the questions
        </MenuItem>
        <MenuSeparator />
        <MenuItem icon={<UploadIcon />} disabled reason={offline}>
          Publish
        </MenuItem>
        <MenuItem icon={<UploadIcon />} disabled reason={offline}>
          Publish for the team
        </MenuItem>
      </Menu>
    </Stack>
  );
}
