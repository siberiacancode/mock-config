export const collectFields = <Value>(entries: Iterable<[string, Value]>) => {
  const fields: Record<string, Value | Value[]> = {};

  for (const [key, value] of entries) {
    const current = fields[key];

    if (current === undefined) {
      fields[key] = value;
    } else if (Array.isArray(current)) {
      current.push(value);
    } else {
      fields[key] = [current, value];
    }
  }

  return fields;
};
