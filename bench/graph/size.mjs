// Bundle size of each engine: minified + brotli, React external, without the shared node content.
import { brotliCompressSync } from 'node:zlib';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
const entry = {
  own: `export { OwnGraph } from '/src/own.tsx'`,
  'react-flow': `export { RfGraph } from '/src/rf.tsx'`,
  'react-flow window': `export { RfWindowGraph } from '/src/rf-window.tsx'`,
  'react-flow, only the library': `export { ReactFlow, Handle, ReactFlowProvider, useReactFlow } from '@xyflow/react'; import '@xyflow/react/dist/base.css'`,
};
for (const [name, code] of Object.entries(entry)) {
  const out = await build({
    configFile: false, logLevel: 'silent', define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [react(), { name: 'entry', enforce: 'pre', load: (id) => (id.endsWith('size-entry.js') ? code : null) }],
    build: { write: false, minify: true, target: 'es2024', lib: { entry: 'src/size-entry.js', formats: ['es'], fileName: 'x' }, rolldownOptions: { external: /^(react|react-dom)(\/.*)?$/, output: { minify: true } } },
  });
  const files = out.flatMap((o) => o.output);
  const size = (f) => { const s = Buffer.from(files.filter(f).map((x) => x.code ?? x.source).join('')); return `${(s.length / 1000).toFixed(1)} kB, brotli ${(brotliCompressSync(s).length / 1000).toFixed(1)} kB`; };
  console.log(`${name}: js ${size((x) => x.type === 'chunk')}; css ${size((x) => x.fileName.endsWith('.css'))}`);
}
