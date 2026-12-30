import { Button, CodeView, Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './height.css';

/** 50,000 lines */
const lines = Array.from({ length: 50_000 }, (_, at) =>
  at % 6 === 5 ? '' : `const value${String(at + 1)} = read('part ${String((at * 7) % 1000)}');`,
);

/** A small highlighter. In a long file, the view asks only for the lines near the screen. */
const color = (line: number): string =>
  (lines[line - 1] ?? '')
    .replaceAll(/'[^']*'/g, (text) => `<span class="hljs-string">${text}</span>`)
    .replace('const', '<span class="hljs-keyword">const</span>');

const places = [120, 35_000, 49_999];

export default function Large(): ReactElement {
  const [goal, setGoal] = useState({ line: 1, jump: 0 });
  return (
    <Stack>
      <Stack direction="row">
        {places.map((line) => (
          <Button key={line} size="small" onClick={() => setGoal({ line, jump: goal.jump + 1 })}>
            {`Line ${line.toLocaleString('en')}`}
          </Button>
        ))}
      </Stack>
      <CodeView
        label="src/values.ts"
        className="code-view-example"
        code={lines}
        html={color}
        line={goal.jump > 0 ? goal.line : undefined}
        jump={goal.jump}
      />
    </Stack>
  );
}
