// This file runs before the stylesheet loads.
const html = document.documentElement;
html.dataset.js = 'true';
try {
  const look = localStorage.getItem('nd-look');
  const scheme = localStorage.getItem('nd-scheme');
  if (look === 'paper' || look === 'transit') html.dataset.ndLook = look;
  if (scheme === 'dark' || scheme === 'light' || scheme === 'system') html.dataset.ndScheme = scheme;
} catch {
  // The browser can block storage.
}
