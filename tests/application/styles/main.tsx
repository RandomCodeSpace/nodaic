// Only a look and the rules of the page. The plugin brings the styles of each component with its code.
import '@nodaic/ui/paper.css';
import '@nodaic/ui/css/page.css';
import { Button, ListIcon } from '@nodaic/ui';
import { createRoot } from 'react-dom/client';

createRoot(document.body).render(
  <Button onClick={() => void import('./later').then(({ show }) => show())}>
    <ListIcon /> Show the steps
  </Button>,
);
