/**
 * Writes plain data as text in exactly one way: keys sorted, ASCII only.
 *
 * It also refuses anything the determinism rules do not allow in the game state: fractions,
 * missing values, special objects, and lists of rows that are not sorted by id.
 */
export function canonical(value: unknown, path = 'world'): string {
  switch (typeof value) {
    case 'number':
      if (!Number.isSafeInteger(value))
        throw new TypeError(`${path} is not a whole number: ${value}`);
      return String(value);
    case 'boolean':
      return String(value);
    case 'string':
      return asciiString(value);
    case 'object':
      if (value === null) return 'null';
      if (Array.isArray(value)) return canonicalArray(value, path);
      if (Object.getPrototypeOf(value) === Object.prototype) {
        return canonicalObject(value as Record<string, unknown>, path);
      }
  }
  throw new TypeError(`${path} is not plain data`);
}

function canonicalObject(value: Record<string, unknown>, path: string): string {
  const fields = Object.keys(value)
    .sort()
    .map((key) => `${asciiString(key)}:${canonical(value[key], `${path}.${key}`)}`);
  return `{${fields.join(',')}}`;
}

function canonicalArray(value: unknown[], path: string): string {
  // Array.from also visits gaps, so a list with holes is refused.
  const items = Array.from(value, (item, index) => {
    if (index > 0 && !inOrder(value[index - 1], item)) {
      throw new TypeError(`${path} is not sorted by id at position ${index}`);
    }
    return canonical(item, `${path}[${index}]`);
  });
  return `[${items.join(',')}]`;
}

/** Whether two neighbours in a list may stand in this order. Only rows with an id have one. */
export function inOrder(before: unknown, after: unknown): boolean {
  const [first, second] = [rowId(before), rowId(after)];
  return first === undefined || second === undefined || first < second;
}

function rowId(item: unknown): number | string | undefined {
  if (typeof item !== 'object' || item === null || !('id' in item)) return undefined;
  return typeof item.id === 'number' || typeof item.id === 'string' ? item.id : undefined;
}

function asciiString(text: string): string {
  return JSON.stringify(text).replace(
    /[\u007f-\uffff]/g,
    (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );
}
