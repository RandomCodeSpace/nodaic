import '@nodaic/ui/paper.css';
import { Button, Tag } from '@nodaic/ui';
import { lazy, Suspense, useState, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';

const parts = {
  Settings: lazy(() => import('./settings.tsx')),
  Usage: lazy(() => import('./usage.tsx')),
  Files: lazy(() => import('./files.tsx')),
};

const names = ['Settings', 'Usage', 'Files'] as const;

/** The buttons take the place of the idle time, so that the test knows when each part loads. */
function App(): ReactElement {
  const [shown, setShown] = useState<(keyof typeof parts)[]>([]);
  return (
    <>
      <Tag>First</Tag>
      {names.map((name) => (
        <Button key={name} onClick={() => setShown((before) => [...before, name])}>
          Load {name}
        </Button>
      ))}
      <Suspense>
        {shown.map((name) => {
          const Part = parts[name];
          return <Part key={name} />;
        })}
      </Suspense>
    </>
  );
}

const root = document.querySelector('#root');
if (root) createRoot(root).render(<App />);
