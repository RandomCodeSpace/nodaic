import { registerHooks } from 'node:module';

// Vite applies the aliases to imports. Base UI also loads React with require()
// in use-sync-external-store. That call goes directly to Node.
registerHooks({
  resolve(name, context, next) {
    if (name === 'react') return next('react-18', { ...context, parentURL: import.meta.url });
    return next(name, context);
  },
});
