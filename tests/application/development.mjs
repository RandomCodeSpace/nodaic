// The server for the development of an application with `nodaicStyles()`. A browser cannot read a module in the old form
// (CommonJS), and the page then stays empty. So no module that the page loads can have this form.
import { nodaicStyles } from '@nodaic/ui/vite';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  logLevel: 'warn',
  plugins: [nodaicStyles()],
  server: { middlewareMode: true, hmr: false, ws: false },
});
try {
  const { client } = server.environments;
  const seen = new Set();
  const old = [];
  const read = async (url) => {
    if (seen.has(url)) return;
    seen.add(url);
    const result = await client.transformRequest(url);
    if (
      /\bmodule\.exports\b|\bexports\.\w+\s*=/.test(result?.code ?? '') &&
      !/^\s*(?:import|export)\b/m.test(result.code)
    )
      old.push(url);
    const module = await client.moduleGraph.getModuleByUrl(url);
    for (const next of module?.importedModules ?? []) await read(next.url);
  };
  await read('/src/main.tsx');
  if (seen.size < 100) throw new Error(`The page has only ${String(seen.size)} modules.`);
  if (old.length > 0) throw new Error(`A browser cannot read these: ${old.join(', ')}`);
  console.log(`The development server gives ${String(seen.size)} modules.`);
} finally {
  await server.close();
}
