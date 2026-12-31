// The output of a command as a person sees it in a terminal, without the codes for its colors and its cursor.

/* oxlint-disable eslint/no-control-regex -- a code of a terminal starts with a control character */
/** A color, a link, a move of the cursor, and also the start of a code whose end did not come yet. */
const codes = /\u001B(?:\[[0-?]*[ -/]*[@-~]?|[\]PX^_][^\u0007\u001B]*(?:\u0007|\u001B\\)?|[ -/]*[0-~]?)/g;
/** The cursor goes to the start of the line. It is the same as `\r`. */
const toStart = /\u001B\[[01]?G/g;
/** All that a program wiped from the line. */
const wiped = /^.*(?:\u001B\[2K|\r\u001B\[0?K)/s;

/** A program writes a line again and again, for example for a bar that grows. A terminal shows only the last one. */
const lastState = (line: string): string =>
  line
    .replace(toStart, '\r')
    .replace(wiped, '')
    .replace(codes, '')
    .split('\r')
    .findLast((state) => state !== '') ?? '';

/** Most outputs have no codes, and they stay the same text. */
export const terminalText = (output: string): string =>
  output.includes('\u001B') || output.includes('\r') ? output.split('\n').map(lastState).join('\n') : output;
