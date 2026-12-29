// This runs in the Go program: `cli/internal/script`.
import { MermaidPicture } from '@nodaic/graph/mermaid';
import { renderToStaticMarkup } from 'react-dom/server.edge';

Object.assign(globalThis, {
  mermaid: (text: string) => renderToStaticMarkup(<MermaidPicture text={text} />),
});
