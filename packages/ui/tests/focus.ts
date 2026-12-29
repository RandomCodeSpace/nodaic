/**
 * Each test file is a new frame. Firefox gives it the focus later, and a Tab key before that goes to a different place.
 */
const end = performance.now() + 5000;
window.focus();
while (!document.hasFocus() && performance.now() < end) {
  // oxlint-disable-next-line no-await-in-loop -- it waits for the browser
  await new Promise((done) => setTimeout(done, 10));
  window.focus();
}
