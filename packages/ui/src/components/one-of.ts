/** The value, or the normal one. An application in JavaScript can give a value that does not exist. */
export function oneOf<Value>(value: Value, all: readonly Value[], normal: Value): Value {
  return all.includes(value) ? value : normal;
}
