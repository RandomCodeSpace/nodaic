import { Button, CodeFiles, Stack, type CodeFilesControl } from '@nodaic/ui';
import { useRef, type ReactElement } from 'react';
import './height.css';

const code = Array.from({ length: 50_000 }, (_, at) =>
  at % 6 === 5 ? '' : `const value${String(at + 1)} = read('part ${String((at * 7) % 1000)}');`,
);
const files = [{ path: 'src/values.ts', code }];

/** A small highlighter. The view asks only for the lines that a person sees. */
const color = ({ text }: { text: string }): string =>
  text
    .replaceAll(/'[^']*'/g, (part) => `<span class="hljs-string">${part}</span>`)
    .replace('const', '<span class="hljs-keyword">const</span>');

export default function File(): ReactElement {
  const control = useRef<CodeFilesControl>(null);
  return (
    <Stack>
      <Stack direction="row">
        {[120, 35_000, 49_999].map((line) => (
          <Button key={line} size="small" onClick={() => control.current?.goTo('src/values.ts', line)}>
            {`Line ${line.toLocaleString('en')}`}
          </Button>
        ))}
      </Stack>
      <CodeFiles
        label="The file"
        className="code-files-example"
        files={files}
        colors={color}
        control={control}
      />
    </Stack>
  );
}
