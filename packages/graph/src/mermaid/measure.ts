// The width of each letter from the space to `~`, as a number of 1/100 of the size, divided by 3. It is the
// wider one of Figtree and Overpass, so a text fits in both looks. A browser could measure the text, but then
// the server and the browser would draw different diagrams.
const normal =
  '9aenktn8ccim8e8hmellllkilk99mmmixnnpnljqqajnjtqqmqnlkoowlmmdhdmh8ikjkjdkj99i9tjkkkegdjiriiidadm';
const strong =
  '9bfolto9ddjm9e9imflkmlljllaammmiyoopolkppajojtqrmrnllooxnnmeiemh9jkjkjdkkaajaukkkkehekjskjjebem';

/** The width of a text in one line, in pixels. */
export function measureText(text: string, size: number, bold = false): number {
  const widths = bold ? strong : normal;
  let sum = 0;
  for (const letter of text) {
    const code = letter.codePointAt(0) ?? 0;
    const known = widths[code - 32];
    // Signs of China, Japan and Korea and small pictures are as wide as they are high.
    sum += known ? parseInt(known, 36) * 3 : code >= 0x1100 ? 100 : 62;
  }
  return (sum * size) / 100;
}
