import { Step } from '@nodaic/chat';
import { createRoot } from 'react-dom/client';

export function show(): void {
  createRoot(document.body.appendChild(document.createElement('div'))).render(<Step title="Read" />);
}
