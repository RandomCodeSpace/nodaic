import { beforeAll } from 'vitest';

/**
 * Each test file is a new frame. Firefox gives it the focus later, and a Tab key before that goes to a different place.
 */
beforeAll(async () => {
  // The page of a test has no bar, so it is as wide as the window that the test asks for. A part in it has its bar.
  const sheet = new CSSStyleSheet();
  // A phone lays its bars over the page, so there they take no room.
  sheet.replaceSync(
    'html { scrollbar-width: none !important } @media (pointer: coarse) { * { scrollbar-width: none !important } }',
  );
  document.adoptedStyleSheets.push(sheet);
  const end = performance.now() + 5000;
  window.focus();
  while (!document.hasFocus() && performance.now() < end) {
    await new Promise((done) => setTimeout(done, 10));
    window.focus();
  }
});
