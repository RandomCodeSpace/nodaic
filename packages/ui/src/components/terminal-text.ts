// The output of a command as a person sees it in a terminal, without the codes for its colors and its cursor.

/* oxlint-disable eslint/no-control-regex -- a code of a terminal starts with a control character */
/** A color, a link, a move of the cursor, and also the start of a code whose end did not come yet. */
const codes = /\u001B(?:\[[0-?]*[ -/]*[@-~]?|[\]PX^_][^\u0007\u001B]*(?:\u0007|\u001B\\)?|[ -/]*[0-~]?)/g;
/** The cursor goes to the start of the line. It is the same as `\r`. */
const toStart = /\u001B\[[01]?G/g;
/** An output without one of these has nothing to take away: the start of a code, the bell and two moves of the cursor. */
const signs = ['\u001B', '\r', '\b', '\u0007'];
/** All that a program wiped from the line. */
const wiped = /^.*(?:\u001B\[2K|\r\u001B\[0?K)/s;

/** Each backspace takes the letter before it away. At the end of a line, it only moves the cursor. */
function withoutTaken(line: string): string {
  if (!line.includes('\b')) return line;
  let end = line.length;
  while (line[end - 1] === '\b') end -= 1;
  const letters: string[] = [];
  for (const letter of line.slice(0, end))
    if (letter === '\b') letters.pop();
    else letters.push(letter);
  return letters.join('');
}

/** A program writes a line again and again, for example for a bar that grows. A terminal shows only the last one. */
const lastState = (line: string): string =>
  line
    .replace(toStart, '\r')
    .replace(wiped, '')
    .replace(codes, '')
    .replaceAll('\u0007', '')
    .split('\r')
    .map(withoutTaken)
    .findLast((state) => state !== '') ?? '';

/** Most outputs have no codes, and they stay the same text. */
export const terminalText = (output: string): string =>
  signs.some((sign) => output.includes(sign)) ? output.split('\n').map(lastState).join('\n') : output;
