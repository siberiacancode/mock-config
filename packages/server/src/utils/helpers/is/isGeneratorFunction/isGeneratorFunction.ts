export const isGeneratorFunction = <Value>(
  value: Value
): value is Extract<Value, (...args: never[]) => Generator> =>
  typeof value === 'function' && value.constructor?.name === 'GeneratorFunction';
