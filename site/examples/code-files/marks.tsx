import { Button, CodeFiles, Stack, type CodeFilesControl, type CodeMark } from '@nodaic/ui';
import { useRef, type ReactElement } from 'react';
import './height.css';

const path = 'move-logs.sh';
const code = `set -eu
logs=/var/log/shop
old="$logs/old"
mkdir -p "$old"

# Move the logs of the last month.
for name in "$logs"/*.log; do
  gzip -c "$name" > "$old/$(basename "$name").gz"
  rm "$name"
done

chmod -R 0640 "$old"
echo "Ready"`;
const marks: CodeMark[] = [
  { path, side: 'new', line: 9, tone: 'danger', label: 'Deletes files' },
  { path, side: 'new', line: 12, tone: 'attention', label: 'Changes the permissions of files' },
];

export default function Marks(): ReactElement {
  const control = useRef<CodeFilesControl>(null);
  return (
    <Stack>
      <Stack direction="row">
        {marks.map(({ line, label }) => (
          <Button key={line} size="small" onClick={() => control.current?.goTo(path, line)}>
            {`${label ?? ''}: line ${String(line)}`}
          </Button>
        ))}
      </Stack>
      <CodeFiles
        label="The script"
        className="code-files-example"
        heads={false}
        files={[{ path, code }]}
        marks={marks}
        control={control}
      />
    </Stack>
  );
}
