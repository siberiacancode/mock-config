import { z } from 'zod';

import { isPrimitive } from '@/utils/helpers';

import { validationOptions } from './shared';

const MAX_INPUT_LENGTH = 120;

export interface MockValidationError extends Error {
  issue: Pick<z.core.$ZodIssue, 'code' | 'path'> & { received?: string };
}

// ✅ important: The CLI and the bundled config load separate copies of the library.
export const isMockValidationError = (error: unknown): error is MockValidationError =>
  error instanceof Error && error.name === 'MockValidationError' && 'issue' in error;

const getValidationIssue = (issues: z.core.$ZodIssue[]): z.core.$ZodIssue => {
  let result = issues[0];

  for (let issue of issues) {
    if (issue.code === 'unrecognized_keys') {
      issue = { ...issue, path: [...issue.path, issue.keys[0]] };
    } else if (issue.code === 'invalid_union' && issue.errors.length) {
      const nested = getValidationIssue(issue.errors.flat());
      if (nested.path.length) issue = { ...nested, path: [...issue.path, ...nested.path] };
    }

    if (
      issue.path.length > result.path.length ||
      (issue.path.length === result.path.length && issue.code === 'unrecognized_keys')
    ) {
      result = issue;
    }
  }

  return result;
};

const formatInput = (input: unknown) => {
  if (typeof input === 'string') return JSON.stringify(input);
  if (typeof input === 'bigint') return `${input}n`;
  if (isPrimitive(input)) return String(input);

  const type = z.util.parsedType(input);
  if (type !== 'object' && type !== 'array') return type;

  try {
    const json = JSON.stringify(input, z.util.jsonStringifyReplacer) ?? type;
    return json.length > MAX_INPUT_LENGTH ? `${json.slice(0, MAX_INPUT_LENGTH - 1)}…` : json;
  } catch {
    return type;
  }
};

const createValidationError = (
  name: string,
  args: unknown[],
  issues: z.core.$ZodIssue[]
): MockValidationError => {
  const issue = getValidationIssue(issues);
  let { path, message } = issue;
  let received: string | undefined;

  if (path[0] === args.length || (!path.length && issue.code === 'too_small')) {
    path = [args.length];
    message = 'Missing argument';
  } else if (!path.length && issue.code === 'too_big') {
    const index = Number(issue.maximum);
    path = [index];
    message = 'Unexpected argument';
    received = formatInput(args[index]);
  } else if (issue.code === 'unrecognized_keys') {
    const property = Object.getOwnPropertyDescriptor(issue.input, issue.keys[0]);
    if (property && 'value' in property) received = formatInput(property.value);
  } else {
    received = formatInput(issue.input);
  }

  const [argument, ...fields] = path;
  let location = name === 'mock' || !fields.length ? `argument ${Number(argument) + 1}` : '';
  for (const field of fields) {
    if (typeof field === 'number') location += `[${field}]`;
    else location += location ? `.${String(field)}` : String(field);
  }

  const label = `${name}() • ${location}`;
  if (received !== undefined) message += `\n  Received: ${received}`;
  return Object.assign(new Error(`${label}\n\n  ${message}`), {
    name: 'MockValidationError',
    issue: { path, code: issue.code, received }
  });
};

export const withValidation = <Factory extends (...args: any[]) => unknown>(
  name: string,
  schema: z.ZodType,
  factory: Factory
) => {
  function validated(...args: Parameters<Factory>) {
    const result = schema.safeParse(args, validationOptions);
    if (result.success) return factory(...args);

    const error = createValidationError(name, args, result.error.issues);
    if ('captureStackTrace' in Error && typeof Error.captureStackTrace === 'function') {
      Error.captureStackTrace(error, validated);
    }
    throw error;
  }

  return validated as Factory;
};
